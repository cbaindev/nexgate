using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Api.Rest.Commands;

/// <summary>
/// Reparación de los permisos de ocupación en el comando <c>migrate</c> (add-occupancy-model): recorre las organizaciones
/// y, con cada una como activa (RLS forzada), vuelve a avisar lo que da cada grupo. Es idempotente y solo registra
/// cantidades.
/// </summary>
public sealed class GroupAccessRepair(IServiceProvider services, ILogger<GroupAccessRepair> logger)
{
    public async Task<int> RunAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Guid> organizations;
        await using (var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, null))
        {
            organizations = await scope.ServiceProvider.GetRequiredService<IOrganizationService>()
                .ListIdsForMaintenanceAsync(cancellationToken);
        }

        var groups = 0;
        foreach (var organizationId in organizations)
        {
            await using var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, organizationId);
            groups += await scope.ServiceProvider.GetRequiredService<IUnitService>().RepublishAccessAsync(cancellationToken);
        }

        logger.LogInformation("Permisos de ocupaciones: {Organizations} organizaciones, {Groups} ocupaciones al día", organizations.Count, groups);
        return groups;
    }
}
