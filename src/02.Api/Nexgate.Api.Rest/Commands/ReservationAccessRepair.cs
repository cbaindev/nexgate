using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Api.Rest.Commands;

/// <summary>
/// Reparación del acceso por reserva en el comando <c>migrate</c> (add-common-space-reservations): recorre las
/// organizaciones y, con cada una como activa (RLS forzada), vuelve a publicar lo que da cada reserva aprobada que no
/// terminó. Es idempotente y solo registra cantidades.
/// </summary>
public sealed class ReservationAccessRepair(IServiceProvider services, ILogger<ReservationAccessRepair> logger)
{
    public async Task<int> RunAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Guid> organizations;
        await using (var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, null))
        {
            organizations = await scope.ServiceProvider.GetRequiredService<IOrganizationService>()
                .ListIdsForMaintenanceAsync(cancellationToken);
        }

        var reservations = 0;
        foreach (var organizationId in organizations)
        {
            await using var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, organizationId);
            reservations += await scope.ServiceProvider.GetRequiredService<IReservationService>().RepublishAccessAsync(cancellationToken);
        }

        logger.LogInformation("Acceso por reserva: {Organizations} organizaciones, {Reservations} reservas al día", organizations.Count, reservations);
        return reservations;
    }
}
