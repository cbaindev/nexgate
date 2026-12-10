using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Nexgate.Data.Occupancy;
using Nexgate.Domain.Occupancy;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.People.Contracts;
using Nexgate.Service.Spaces.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Service.Occupancy;

internal sealed class SiteReferences(ISiteDirectory sites) : ISiteReferences
{
    public Task<bool> SiteExistsAsync(Guid siteId, CancellationToken cancellationToken) => sites.ExistsAsync(siteId, cancellationToken);

    public Task<string?> GetTimeZoneAsync(Guid siteId, CancellationToken cancellationToken) => sites.GetTimeZoneAsync(siteId, cancellationToken);
}

internal sealed class SubjectService(
    ISubjectStore store, ISiteReferences sites, IEnumerable<ISubjectUsage> usages, IPersonRegistry people, TimeProvider clock,
    IUnitStore units)
    : ISubjectService
{
    /// <summary>Texto que se muestra para un sujeto sin alias ni persona (anterior al padrón).</summary>
    public const string NoRecordName = "Sujeto sin ficha";

    public async Task<OccupancyResult<IReadOnlyList<SubjectDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken)
    {
        if (!await sites.SiteExistsAsync(siteId, cancellationToken))
        {
            return OccupancyResult<IReadOnlyList<SubjectDto>>.NotFound();
        }

        var subjects = await store.ListBySiteAsync(siteId, cancellationToken);
        var summaries = await people.SummariesAsync(subjects.Select(s => s.Id).ToList(), cancellationToken);
        var list = subjects
            .Select(s => ToDto(s, summaries.GetValueOrDefault(s.Id)))
            .OrderBy(s => s.Person is null)
            .ThenBy(s => SortKey(s.Person?.LastNames ?? s.Alias), StringComparer.Ordinal)
            .ThenBy(s => SortKey(s.Person?.FirstNames), StringComparer.Ordinal)
            .ThenBy(s => s.Id)
            .ToList();
        return OccupancyResult<IReadOnlyList<SubjectDto>>.Ok(list);
    }

    public async Task<OccupancyResult<SubjectDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } subject
            ? OccupancyResult<SubjectDto>.Ok(await WithPersonAsync(subject, cancellationToken))
            : OccupancyResult<SubjectDto>.NotFound();

    public async Task<OccupancyResult<SubjectDto>> CreateAsync(Guid siteId, SubjectInput input, Guid createdBy, CancellationToken cancellationToken)
    {
        if (!await sites.SiteExistsAsync(siteId, cancellationToken))
        {
            return OccupancyResult<SubjectDto>.NotFound();
        }

        // Todos los campos inválidos juntos: los del alias y los de la ficha.
        var errors = new Dictionary<string, string>();
        Subject? subject = null;
        try
        {
            subject = Subject.Create(siteId, input.Alias, createdBy, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            errors[e.Field] = e.Message;
        }

        var record = input.Person is { } person ? ToRecord(person) : null;
        if (record is null)
        {
            errors[nameof(SubjectInput.Person)] = "La ficha de la persona es obligatoria.";
        }
        else if (people.Validate(record).Error is { Fields: { } fields })
        {
            foreach (var (field, message) in fields)
            {
                errors[$"{nameof(SubjectInput.Person)}.{field}"] = message;
            }
        }

        if (errors.Count > 0 || subject is null || record is null)
        {
            return OccupancyResult<SubjectDto>.Fail(new OccupancyError(OccupancyErrorKind.Validation) { Fields = errors });
        }

        // La persona y el vínculo se guardan primero; si el sujeto no se puede guardar, se deshace el vínculo.
        var saved = await people.SaveForSubjectAsync(subject.Id, siteId, record, cancellationToken);
        if (saved.Error is { } error)
        {
            return OccupancyResult<SubjectDto>.Fail(FromPeople(error));
        }

        store.Add(subject);
        try
        {
            await store.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            await people.UnlinkAsync(subject.Id, CancellationToken.None);
            throw;
        }

        return OccupancyResult<SubjectDto>.Ok(ToDto(subject, saved.Value));
    }

    public async Task<OccupancyResult<SubjectDto>> UpdateAsync(Guid id, string? alias, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } subject)
        {
            return OccupancyResult<SubjectDto>.NotFound();
        }

        try
        {
            subject.Rename(alias, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return OccupancyResult<SubjectDto>.Fail(new OccupancyError(OccupancyErrorKind.Validation, e.Field, e.Message));
        }

        await store.SaveChangesAsync(cancellationToken);
        return OccupancyResult<SubjectDto>.Ok(await WithPersonAsync(subject, cancellationToken));
    }

    public async Task<OccupancyResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } subject)
        {
            return OccupancyResult<Guid>.NotFound();
        }

        // Un integrante de un grupo se quita del grupo antes (add-occupancy-model).
        if (await units.SubjectIsMemberAsync(id, cancellationToken))
        {
            return OccupancyResult<Guid>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null,
                "La persona integra una ocupación: quitala de la ocupación antes de eliminarla.", OccupancyErrorCodes.SubjectInUse));
        }

        foreach (var usage in usages)
        {
            if (await usage.IsUsedAsync(id, cancellationToken))
            {
                return OccupancyResult<Guid>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null,
                    "El sujeto tiene credenciales u otorgamientos.", OccupancyErrorCodes.SubjectInUse));
            }
        }

        store.Remove(subject);
        await store.SaveChangesAsync(cancellationToken);
        // La persona queda en el padrón: solo se borra el vínculo.
        await people.UnlinkAsync(id, cancellationToken);
        return OccupancyResult<Guid>.Ok(id);
    }

    /// <summary>
    /// Clave de orden alfabético en español sin depender de ICU (la API corre con globalización invariante): minúsculas,
    /// sin tildes ni diéresis, y la ñ después de la n.
    /// </summary>
    internal static string SortKey(string? value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return string.Empty;
        }

        var builder = new System.Text.StringBuilder(value.Length);
        foreach (var c in value.ToLowerInvariant())
        {
            builder.Append(c switch
            {
                'á' or 'à' or 'â' or 'ä' or 'ã' => "a",
                'é' or 'è' or 'ê' or 'ë' => "e",
                'í' or 'ì' or 'î' or 'ï' => "i",
                'ó' or 'ò' or 'ô' or 'ö' or 'õ' => "o",
                'ú' or 'ù' or 'û' or 'ü' => "u",
                'ç' => "c",
                'ñ' => "n{",
                _ => c.ToString()
            });
        }

        return builder.ToString();
    }

    private async Task<SubjectDto> WithPersonAsync(Subject subject, CancellationToken cancellationToken) =>
        ToDto(subject, (await people.SummariesAsync([subject.Id], cancellationToken)).GetValueOrDefault(subject.Id));

    private static SubjectDto ToDto(Subject subject, PersonSummaryDto? summary)
    {
        var person = summary is null
            ? null
            : new SubjectPersonDto(summary.LastNames, summary.FirstNames, summary.DocumentType, summary.IssuingCountry, summary.DocumentNumber);
        var custom = string.IsNullOrEmpty(subject.Alias) ? null : subject.Alias;
        var display = custom ?? (person is null ? NoRecordName : DefaultAlias(person));
        return new SubjectDto(subject.Id, subject.SiteId, SubjectKinds.ToName(subject.Kind), display, custom, person, person is not null);
    }

    /// <summary>"Apellidos, Nombres", recortado al largo de un alias.</summary>
    private static string DefaultAlias(SubjectPersonDto person)
    {
        var name = $"{person.LastNames}, {person.FirstNames}";
        return name.Length <= SubjectLimits.AliasMaxLength ? name : name[..SubjectLimits.AliasMaxLength];
    }

    private static PersonRecordDto ToRecord(SubjectPersonInput p) => new(
        p.DocumentType, p.IssuingCountry, p.DocumentNumber, p.LastNames, p.FirstNames, p.BirthDate, p.Sex, p.Nationality, p.Phone,
        p.Email,
        p.Address is { } a ? new AddressDto(a.Street, a.Number, a.Floor, a.Apartment, a.City, a.Province, a.PostalCode, a.Country) : null);

    private static OccupancyError FromPeople(PeopleError error) => error.Kind switch
    {
        PeopleErrorKind.Validation => new OccupancyError(OccupancyErrorKind.Validation)
        {
            Fields = error.Fields?.ToDictionary(f => $"{nameof(SubjectInput.Person)}.{f.Key}", f => f.Value)
        },
        PeopleErrorKind.Conflict => new OccupancyError(OccupancyErrorKind.Conflict, null, error.Message,
            error.Code == PeopleErrorCodes.PersonAlreadyInSite ? OccupancyErrorCodes.PersonAlreadyInSite : error.Code),
        _ => new OccupancyError(OccupancyErrorKind.NotFound)
    };
}

internal sealed class SubjectDirectory(ISubjectStore store) : ISubjectDirectory
{
    public async Task<SubjectReference?> GetSubjectAsync(Guid subjectId, CancellationToken cancellationToken) =>
        await store.FindAsync(subjectId, cancellationToken) is { } subject ? new SubjectReference(subject.Id, subject.SiteId) : null;
}

/// <summary>Lo que Occupancy tiene en una propiedad, para no eliminar una que no está vacía (D-38).</summary>
internal sealed class OccupancySiteUsage(ISubjectStore subjects, IUnitStore units) : ISiteUsage
{
    public async Task<IReadOnlyList<string>> GetUsageAsync(Guid siteId, CancellationToken cancellationToken)
    {
        var found = new List<string>();
        if ((await subjects.ListBySiteAsync(siteId, cancellationToken)).Count > 0)
        {
            found.Add("personas");
        }

        if (await units.SiteHasUnitsAsync(siteId, cancellationToken))
        {
            found.Add("ocupaciones");
        }

        return found;
    }
}

/// <summary>Módulo Occupancy: los sujetos y los grupos de cada propiedad. Requiere Tenancy, Spaces y People.</summary>

public static class OccupancyServiceCollectionExtensions
{
    public static IServiceCollection AddOccupancyService(this IServiceCollection services)
    {
        services.AddOccupancyData();
        services.AddScoped<ISiteReferences, SiteReferences>();
        services.AddScoped<ISubjectService, SubjectService>();
        services.AddScoped<ISubjectDirectory, SubjectDirectory>();
        services.AddScoped<ISiteUsage, OccupancySiteUsage>();
        services.AddScoped<IUnitService, UnitService>();
        services.AddScoped<ReservationAccessPublisher>();
        services.AddScoped<IReservationService, ReservationService>();
        services.AddScoped<IUnitDirectory, UnitDirectory>();
        services.AddScoped<ISpaceUsage, OccupiedSpaceUsage>();
        services.AddScoped<ISpaceDeletionParticipant, OccupancySpaceDeletion>();
        services.TryAddSingleton(TimeProvider.System);
        return services;
    }
}
