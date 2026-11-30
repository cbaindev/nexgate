using System.Text.Json;
using NodaTime;
using Nexgate.Data.Tenancy;
using Nexgate.Domain.Tenancy;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Service.Tenancy;

internal static class TimeZones
{
    /// <summary>Identificador IANA válido según la base tzdb incluida (no depende del sistema operativo).</summary>
    public static bool IsValid(string? id) =>
        !string.IsNullOrWhiteSpace(id) && DateTimeZoneProviders.Tzdb.GetZoneOrNull(id) is not null;
}

internal sealed class OrganizationService(IOrganizationStore store, TimeProvider clock) : IOrganizationService
{
    public async Task<TenancyResult<OrganizationDto>> CreateAsync(string name, CancellationToken cancellationToken)
    {
        Organization organization;
        try
        {
            organization = Organization.Create(name, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return TenancyResult<OrganizationDto>.Fail(TenancyErrorKind.Validation, e.Field, e.Message);
        }

        await store.AddAsPlatformOperationAsync(organization, cancellationToken);
        return TenancyResult<OrganizationDto>.Ok(ToDto(organization));
    }

    public async Task<TenancyResult<OrganizationDto>> GetActiveAsync(CancellationToken cancellationToken) =>
        await store.FindActiveAsync(cancellationToken) is { } organization
            ? TenancyResult<OrganizationDto>.Ok(ToDto(organization))
            : TenancyResult<OrganizationDto>.Fail(TenancyErrorKind.NotFound);

    public Task<IReadOnlyList<Guid>> ListIdsForMaintenanceAsync(CancellationToken cancellationToken) =>
        store.ListIdsForMaintenanceAsync(cancellationToken);

    public static OrganizationDto ToDto(Organization organization) =>
        new(organization.Id, organization.Name, organization.Status.ToString().ToLowerInvariant());
}

/// <summary>
/// Propiedades de la organización activa. Los ganchos <see cref="ISiteLifecycle"/> mantienen lo que otros módulos atan a
/// la propiedad (su raíz, D-38) y <see cref="ISiteUsage"/> dice si está vacía. No hay transacción compartida entre módulos:
/// si un gancho falla, se compensa lo ya hecho (design de add-property-root-space, decisión 2).
/// </summary>
internal sealed class SiteService(
    ISiteStore store,
    IEnumerable<ISiteLifecycle> lifecycles,
    IEnumerable<ISiteUsage> usages,
    TimeProvider clock) : ISiteService
{
    public async Task<IReadOnlyList<SiteDto>> ListAsync(IReadOnlyCollection<Guid>? onlySites, CancellationToken cancellationToken) =>
        (await store.ListAsync(onlySites, cancellationToken)).Select(ToDto).ToList();

    public async Task<TenancyResult<SiteDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } site
            ? TenancyResult<SiteDto>.Ok(ToDto(site))
            : TenancyResult<SiteDto>.Fail(TenancyErrorKind.NotFound);

    public async Task<TenancyResult<SiteDto>> CreateAsync(Guid activeOrganizationId, SiteInput input, CancellationToken cancellationToken)
    {
        if (!SiteTypes.TryParse(input.Type, out var type))
        {
            return TenancyResult<SiteDto>.Fail(TenancyErrorKind.Validation, nameof(SiteInput.Type), "Tipo de propiedad inválido.");
        }

        if (!TimeZones.IsValid(input.TimeZone))
        {
            return TenancyResult<SiteDto>.Fail(TenancyErrorKind.Validation, nameof(SiteInput.TimeZone), "Zona horaria IANA inválida.");
        }

        Site site;
        try
        {
            site = Site.Create(activeOrganizationId, input.Name, type, input.TimeZone, input.Configuration, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return TenancyResult<SiteDto>.Fail(TenancyErrorKind.Validation, e.Field, e.Message);
        }

        if (await store.NameInUseAsync(site.Name, null, cancellationToken))
        {
            return NameConflict();
        }

        store.Add(site);
        if (!await store.SaveChangesAsync(cancellationToken))
        {
            return NameConflict();
        }

        var created = ToDto(site);
        try
        {
            foreach (var lifecycle in lifecycles)
            {
                await lifecycle.SiteCreatedAsync(created, cancellationToken);
            }
        }
        catch
        {
            // Sin la raíz, la propiedad no queda creada.
            store.Remove(site);
            await store.SaveChangesAsync(CancellationToken.None);
            throw;
        }

        return TenancyResult<SiteDto>.Ok(created);
    }

    public async Task<TenancyResult<SiteDto>> UpdateAsync(Guid id, SiteUpdate update, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } site)
        {
            return TenancyResult<SiteDto>.Fail(TenancyErrorKind.NotFound);
        }

        if (!TimeZones.IsValid(update.TimeZone))
        {
            return TenancyResult<SiteDto>.Fail(TenancyErrorKind.Validation, nameof(SiteUpdate.TimeZone), "Zona horaria IANA inválida.");
        }

        var before = ToDto(site);
        try
        {
            site.Update(update.Name, update.TimeZone, update.Configuration, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return TenancyResult<SiteDto>.Fail(TenancyErrorKind.Validation, e.Field, e.Message);
        }

        if (await store.NameInUseAsync(site.Name, site.Id, cancellationToken))
        {
            return NameConflict();
        }

        var after = ToDto(site);
        var renamed = after.Name != before.Name;
        if (renamed)
        {
            await NotifyRenamedAsync(after, cancellationToken);
        }

        if (await store.SaveChangesAsync(cancellationToken))
        {
            return TenancyResult<SiteDto>.Ok(after);
        }

        if (renamed)
        {
            // El nombre se tomó en paralelo: la raíz vuelve al nombre que la propiedad conserva.
            await NotifyRenamedAsync(before, CancellationToken.None);
        }

        return NameConflict();
    }

    public async Task<TenancyResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } site)
        {
            return TenancyResult<Guid>.Fail(TenancyErrorKind.NotFound);
        }

        var found = new List<string>();
        foreach (var usage in usages)
        {
            found.AddRange(await usage.GetUsageAsync(id, cancellationToken));
        }

        if (found.Count > 0)
        {
            return TenancyResult<Guid>.Fail(TenancyErrorKind.Conflict, null, NotEmptyMessage(found), TenancyErrorCodes.SiteNotEmpty);
        }

        foreach (var lifecycle in lifecycles)
        {
            await lifecycle.SiteDeletingAsync(id, cancellationToken);
        }

        store.Remove(site);
        await store.SaveChangesAsync(cancellationToken);
        return TenancyResult<Guid>.Ok(id);
    }

    /// <summary>"La propiedad tiene espacios, personas y dispositivos."</summary>
    internal static string NotEmptyMessage(IReadOnlyList<string> found)
    {
        var distinct = found.Distinct().ToList();
        var list = distinct.Count == 1
            ? distinct[0]
            : string.Join(", ", distinct.Take(distinct.Count - 1)) + " y " + distinct[^1];
        return $"La propiedad tiene {list}. Para eliminarla tiene que estar vacía.";
    }

    private async Task NotifyRenamedAsync(SiteDto site, CancellationToken cancellationToken)
    {
        foreach (var lifecycle in lifecycles)
        {
            await lifecycle.SiteRenamedAsync(site, cancellationToken);
        }
    }

    public static SiteDto ToDto(Site site)
    {
        using var configuration = JsonDocument.Parse(site.Configuration);
        return new SiteDto(site.Id, site.OrganizationId, site.Name, SiteTypes.ToName(site.Type), site.TimeZone,
            configuration.RootElement.Clone(), site.CreatedAt, site.UpdatedAt);
    }

    private static TenancyResult<SiteDto> NameConflict() =>
        TenancyResult<SiteDto>.Fail(TenancyErrorKind.Conflict, nameof(SiteInput.Name), "Ya existe una propiedad con ese nombre en la organización.");
}

internal sealed class TimeZoneCatalog : ITimeZoneCatalog
{
    public bool IsValid(string? id) => TimeZones.IsValid(id);
}
