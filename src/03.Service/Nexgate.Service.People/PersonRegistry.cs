using Nexgate.Common.BuildingBlocks.Audit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Data.People;
using Nexgate.Domain.People;
using Nexgate.Service.People.Contracts;

namespace Nexgate.Service.People;

/// <summary>
/// Padrón global (D-36). Nunca registra en logs datos de la ficha: los errores de validación llevan solo el nombre del
/// campo y la auditoría solo los nombres de los campos cambiados.
/// </summary>
internal sealed class PersonRegistry(
    IPeopleStore store,
    PersonCipher cipher,
    RequestContext context,
    IChangeJournal journal,
    IEnumerable<ISubjectDocumentListener> listeners,
    TimeProvider clock) : IPersonRegistry
{
    public PeopleResult<bool> Validate(PersonRecordDto record) =>
        PersonRecords.Normalize(record, Today, out var errors) is null ? Invalid<bool>(errors) : PeopleResult<bool>.Ok(true);

    public async Task<PeopleResult<PersonSummaryDto>> SaveForSubjectAsync(
        Guid subjectId, Guid siteId, PersonRecordDto record, CancellationToken cancellationToken)
    {
        if (PersonRecords.Normalize(record, Today, out var errors) is not { } normalized)
        {
            return Invalid<PersonSummaryDto>(errors);
        }

        var now = clock.GetUtcNow();
        var keyHash = cipher.KeyHash(normalized.Document);
        var holder = await store.FindByKeyHashAsync(keyHash, cancellationToken);

        if (await store.FindLinkAsync(subjectId, cancellationToken) is { } link)
        {
            // Corrección de la persona ya vinculada: si el documento pasa a ser el de otra persona, no cambia nada.
            if (holder is not null && holder.Id != link.PersonId)
            {
                return Conflict("El documento corresponde a otra persona del padrón.", PeopleErrorCodes.DocumentInUse);
            }

            var person = await store.FindAsync(link.PersonId, cancellationToken)
                ?? throw new InvalidOperationException("Vínculo sin persona.");
            var previous = cipher.Decrypt(person.Id, person.Record);
            person.Store(normalized.Document, keyHash, cipher.Encrypt(person.Id, normalized), PersonCipher.CurrentKeyVersion, now);
            Audit(person.Id, AuditOperations.Correct, previous.ChangedFields(normalized), now);
            await store.SaveChangesAsync(cancellationToken);

            // El documento puede haber cambiado: todos los sujetos de esta persona en la organización activa.
            if (previous.Document != normalized.Document)
            {
                foreach (var personLink in await store.LinksOfPersonAsync(person.Id, cancellationToken))
                {
                    await NotifySetAsync(personLink.SubjectId, personLink.SiteId, normalized.Document, cancellationToken);
                }
            }

            return PeopleResult<PersonSummaryDto>.Ok(normalized.ToSummary());
        }

        // Sujeto sin persona (alta o ficha incompleta): la persona existente se reutiliza y su ficha se actualiza.
        Person target;
        if (holder is not null)
        {
            if (await store.HasLinkInSiteAsync(siteId, holder.Id, cancellationToken))
            {
                return Conflict("Esta persona ya tiene un sujeto en la propiedad.", PeopleErrorCodes.PersonAlreadyInSite);
            }

            var previous = cipher.Decrypt(holder.Id, holder.Record);
            holder.Store(normalized.Document, keyHash, cipher.Encrypt(holder.Id, normalized), PersonCipher.CurrentKeyVersion, now);
            Audit(holder.Id, AuditOperations.Correct, previous.ChangedFields(normalized), now);
            target = holder;
        }
        else
        {
            target = Person.Create(now);
            target.Store(normalized.Document, keyHash, cipher.Encrypt(target.Id, normalized), PersonCipher.CurrentKeyVersion, now);
            store.Add(target);
            Audit(target.Id, AuditOperations.Create, null, now);
        }

        var newLink = SubjectLink.Create(subjectId, target.Id, siteId, now);
        store.Add(newLink);
        try
        {
            await store.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Carrera con otra alta del mismo documento o de la misma persona en el sitio: el índice único decide.
            return Conflict("Esta persona ya tiene un sujeto en la propiedad o se registró al mismo tiempo. Probá de nuevo.",
                PeopleErrorCodes.PersonAlreadyInSite);
        }

        try
        {
            await NotifySetAsync(subjectId, siteId, normalized.Document, cancellationToken);
        }
        catch
        {
            // Sin el documento en los demás módulos, el vínculo no queda (no hay transacción compartida).
            store.Remove(newLink);
            await store.SaveChangesAsync(CancellationToken.None);
            throw;
        }

        return PeopleResult<PersonSummaryDto>.Ok(normalized.ToSummary());
    }

    public async Task<PersonRecordDto?> ReadAsync(Guid subjectId, CancellationToken cancellationToken)
    {
        if (await store.FindLinkAsync(subjectId, cancellationToken) is not { } link
            || await store.FindAsync(link.PersonId, cancellationToken) is not { } person)
        {
            return null;
        }

        var record = cipher.Decrypt(person.Id, person.Record);
        Audit(person.Id, AuditOperations.Read, null, clock.GetUtcNow());
        await store.SaveChangesAsync(cancellationToken);
        return record.ToDto();
    }

    public async Task<PeopleResult<PersonRecordDto>> LookupAsync(DocumentKeyDto key, CancellationToken cancellationToken)
    {
        if (PersonRecords.NormalizeKey(key, out var errors) is not { } normalized)
        {
            return Invalid<PersonRecordDto>(errors);
        }

        if (await store.FindByKeyHashAsync(cipher.KeyHash(normalized), cancellationToken) is not { } person)
        {
            return PeopleResult<PersonRecordDto>.NotFound();
        }

        var record = cipher.Decrypt(person.Id, person.Record);
        Audit(person.Id, AuditOperations.Lookup, null, clock.GetUtcNow());
        await store.SaveChangesAsync(cancellationToken);
        return PeopleResult<PersonRecordDto>.Ok(record.ToDto());
    }

    public async Task<IReadOnlyDictionary<Guid, PersonSummaryDto>> SummariesAsync(
        IReadOnlyCollection<Guid> subjectIds, CancellationToken cancellationToken) =>
        (await store.LinksWithPeopleAsync(subjectIds, cancellationToken))
        .ToDictionary(r => r.Link.SubjectId, r => cipher.Decrypt(r.Person.Id, r.Person.Record).ToSummary());

    public async Task UnlinkAsync(Guid subjectId, CancellationToken cancellationToken)
    {
        if (await store.FindLinkAsync(subjectId, cancellationToken) is { } link)
        {
            store.Remove(link);
            await store.SaveChangesAsync(cancellationToken);
            foreach (var listener in listeners)
            {
                await listener.DocumentRemovedAsync(subjectId, cancellationToken);
            }
        }
    }

    public async Task<IReadOnlyList<SubjectDocument>> DocumentsAsync(CancellationToken cancellationToken) =>
        (await store.AllLinksWithPeopleAsync(cancellationToken))
        .Select(r => (r.Link, Document: cipher.Decrypt(r.Person.Id, r.Person.Record).Document))
        .Select(r => new SubjectDocument(r.Link.SubjectId, r.Link.SiteId, r.Document.DocumentType, r.Document.IssuingCountry, r.Document.Number))
        .ToList();

    private async Task NotifySetAsync(Guid subjectId, Guid siteId, DocumentKey document, CancellationToken cancellationToken)
    {
        var value = new SubjectDocument(subjectId, siteId, document.DocumentType, document.IssuingCountry, document.Number);
        foreach (var listener in listeners)
        {
            await listener.DocumentSetAsync(value, cancellationToken);
        }
    }

    private DateOnly Today => DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);

    private void Audit(Guid personId, string operation, IReadOnlyList<string>? fields, DateTimeOffset now)
    {
        store.Add(PersonAudit.Create(personId, context.UserId, context.OrganizationId, operation, fields, now));

        // Registro de operaciones (D-53): de la ficha solo los nombres de los campos, nunca los valores.
        if (operation == AuditOperations.Create)
        {
            journal.Add([new ChangeRecord("person", personId.ToString(), ChangeKinds.Create, null, null, [])]);
        }
        else if (operation == AuditOperations.Correct && fields is { Count: > 0 })
        {
            journal.Add([new ChangeRecord("person", personId.ToString(), ChangeKinds.Update, null, null,
                [.. fields.Select(f => new FieldChange(f.Length == 0 ? f : char.ToLowerInvariant(f[0]) + f[1..], null, null, true))])]);
        }
    }

    private static PeopleResult<T> Invalid<T>(IReadOnlyDictionary<string, string> errors) =>
        PeopleResult<T>.Fail(new PeopleError(PeopleErrorKind.Validation, errors));

    private static PeopleResult<PersonSummaryDto> Conflict(string message, string code) =>
        PeopleResult<PersonSummaryDto>.Fail(new PeopleError(PeopleErrorKind.Conflict, null, message, code));
}

/// <summary>Módulo People: el padrón global de personas. Lo usa Occupancy por <see cref="IPersonRegistry"/>.</summary>
public static class PeopleServiceCollectionExtensions
{
    public static IServiceCollection AddPeopleService(this IServiceCollection services)
    {
        services.AddPeopleData();
        services.AddOptions<PeopleOptions>().BindConfiguration(PeopleOptions.SectionName).ValidateOnStart();
        services.AddSingleton<IValidateOptions<PeopleOptions>, PeopleOptionsValidator>();
        services.AddSingleton<PersonCipher>();
        services.AddScoped<IPersonRegistry, PersonRegistry>();
        services.TryAddSingleton(TimeProvider.System);
        return services;
    }
}
