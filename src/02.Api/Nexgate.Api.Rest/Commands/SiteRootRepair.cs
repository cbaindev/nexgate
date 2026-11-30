using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Api.Rest.Commands;

/// <summary>
/// Reparación de raíces del comando <c>migrate</c> (add-property-root-space, D-38): recorre las organizaciones y, con cada
/// una como activa (RLS forzada), deja cada propiedad con su raíz y con el nombre de la propiedad. Es idempotente y solo
/// registra cantidades, nunca nombres.
/// </summary>
public sealed class SiteRootRepair(IServiceProvider services, ILogger<SiteRootRepair> logger)
{
    public async Task<int> RunAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Guid> organizations;
        await using (var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, null))
        {
            organizations = await scope.ServiceProvider.GetRequiredService<IOrganizationService>()
                .ListIdsForMaintenanceAsync(cancellationToken);
        }

        var sites = 0;
        var repaired = 0;
        foreach (var organizationId in organizations)
        {
            await using var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, organizationId);
            var lifecycles = scope.ServiceProvider.GetServices<ISiteLifecycle>().ToList();
            foreach (var site in await scope.ServiceProvider.GetRequiredService<ISiteService>().ListAsync(null, cancellationToken))
            {
                sites++;
                foreach (var lifecycle in lifecycles)
                {
                    if (await lifecycle.SiteRepairedAsync(site, cancellationToken))
                    {
                        repaired++;
                    }
                }
            }
        }

        logger.LogInformation("Raíces de propiedades: {Organizations} organizaciones, {Sites} propiedades, {Repaired} reparadas",
            organizations.Count, sites, repaired);
        return repaired;
    }
}
