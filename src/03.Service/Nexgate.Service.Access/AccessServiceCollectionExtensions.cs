using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Nexgate.Data.Access;
using Nexgate.Domain.Access;
using Nexgate.Service.Access.Contracts;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.Spaces.Contracts;
using Nexgate.Service.People.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Service.Access;

/// <summary>Un espacio destino de un otorgamiento no se elimina.</summary>
/// <summary>Lo que Access tiene en una propiedad, para no eliminar una que no está vacía (D-38).</summary>
internal sealed class AccessSiteUsage(IScheduleStore schedules, ICredentialStore credentials, IGrantStore grants) : ISiteUsage
{
    public async Task<IReadOnlyList<string>> GetUsageAsync(Guid siteId, CancellationToken cancellationToken)
    {
        var found = new List<string>();
        if ((await schedules.ListBySiteAsync(siteId, cancellationToken)).Count > 0)
        {
            found.Add("horarios");
        }

        if ((await credentials.ListBySiteAsync(siteId, null, cancellationToken)).Count > 0)
        {
            found.Add("credenciales");
        }

        if ((await grants.ListBySiteAsync(siteId, null, cancellationToken)).Count > 0)
        {
            found.Add("permisos");
        }

        return found;
    }
}

/// <summary>
/// Borrado de espacios con contenido (D-52): los otorgamientos a los espacios y puntos que se borran, de cualquier origen.
/// </summary>
internal sealed class GrantSpaceDeletion(IGrantStore grants) : ISpaceDeletionParticipant
{
    public async Task<IReadOnlyDictionary<string, int>> CountAsync(SpaceDeletionSet set, CancellationToken cancellationToken) =>
        new Dictionary<string, int>
        {
            [SpaceDeletionCounts.Grants] = (await grants.ListTargetingAsync(set.SpaceIds, set.AccessPointIds, cancellationToken)).Count
        };

    public async Task DeleteAsync(SpaceDeletionSet set, CancellationToken cancellationToken)
    {
        foreach (var grant in await grants.ListTargetingAsync(set.SpaceIds, set.AccessPointIds, cancellationToken))
        {
            grants.Remove(grant);
        }

        await grants.SaveChangesAsync(cancellationToken);
    }
}

internal sealed class GrantSpaceUsage(IGrantStore grants) : ISpaceUsage
{
    public Task<bool> IsUsedAsync(Guid spaceId, CancellationToken cancellationToken) =>
        grants.TargetInUseAsync(GrantTargetType.Space, spaceId, cancellationToken);
}

/// <summary>Un punto de acceso destino de un otorgamiento no se elimina.</summary>
internal sealed class GrantAccessPointUsage(IGrantStore grants) : IAccessPointUsage
{
    public Task<bool> IsUsedAsync(Guid accessPointId, CancellationToken cancellationToken) =>
        grants.TargetInUseAsync(GrantTargetType.AccessPoint, accessPointId, cancellationToken);
}

/// <summary>Un sujeto con credenciales u otorgamientos no se elimina.</summary>
internal sealed class AccessSubjectUsage(ICredentialStore credentials, IGrantStore grants) : ISubjectUsage
{
    public async Task<bool> IsUsedAsync(Guid subjectId, CancellationToken cancellationToken) =>
        await credentials.SubjectHasAnyAsync(subjectId, cancellationToken) || await grants.SubjectHasAnyAsync(subjectId, cancellationToken);
}

/// <summary>
/// Módulo Access: horarios, credenciales, otorgamientos, política compilada y decisión de acceso (D-13). Requiere los
/// módulos Tenancy, Spaces y Occupancy registrados.
/// </summary>
public static class AccessServiceCollectionExtensions
{
    public static IServiceCollection AddAccessService(this IServiceCollection services)
    {
        services.AddAccessData();
        services.AddOptions<AccessOptions>().BindConfiguration(AccessOptions.SectionName).ValidateOnStart();
        services.AddSingleton<IValidateOptions<AccessOptions>, AccessOptionsValidator>();
        services.AddSingleton<CredentialKey>();
        services.TryAddSingleton(TimeProvider.System);

        services.AddScoped<IScheduleService, ScheduleService>();
        services.AddScoped<ICredentialService, CredentialService>();
        services.AddScoped<IGrantService, GrantService>();
        services.AddScoped<IAccessPolicyService, AccessPolicyService>();
        services.AddSingleton<ISiteCredentialKeys, SiteCredentialKeys>();
        services.AddScoped<ICredentialLookup, CredentialLookup>();
        services.AddScoped<IGrantUses, GrantUses>();
        services.AddScoped<ISpaceUsage, GrantSpaceUsage>();
        services.AddScoped<ISpaceDeletionParticipant, GrantSpaceDeletion>();
        services.AddScoped<IAccessPointUsage, GrantAccessPointUsage>();
        services.AddScoped<ISubjectUsage, AccessSubjectUsage>();
        services.AddScoped<ISiteUsage, AccessSiteUsage>();
        services.AddScoped<ISubjectDocumentListener, DocumentCredentials>();
        services.AddScoped<IGroupAccessListener, OccupancyGrants>();
        services.AddScoped<IReservationAccessListener, ReservationGrants>();
        return services;
    }
}
