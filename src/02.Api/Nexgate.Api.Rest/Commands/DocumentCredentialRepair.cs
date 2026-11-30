using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.People.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Api.Rest.Commands;

/// <summary>
/// Reparación del método de ingreso "documento" en el comando <c>migrate</c> (add-entry-methods, D-40): recorre las
/// organizaciones y, con cada una como activa (RLS forzada), deja a cada sujeto vinculado con la credencial de su
/// documento actual. Es idempotente y solo registra cantidades, nunca documentos.
/// </summary>
public sealed class DocumentCredentialRepair(IServiceProvider services, ILogger<DocumentCredentialRepair> logger)
{
    public async Task<int> RunAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Guid> organizations;
        await using (var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, null))
        {
            organizations = await scope.ServiceProvider.GetRequiredService<IOrganizationService>()
                .ListIdsForMaintenanceAsync(cancellationToken);
        }

        var documents = 0;
        foreach (var organizationId in organizations)
        {
            await using var scope = services.GetRequiredService<IContextScopeFactory>().Create(null, organizationId);
            var listeners = scope.ServiceProvider.GetServices<ISubjectDocumentListener>().ToList();
            foreach (var document in await scope.ServiceProvider.GetRequiredService<IPersonRegistry>().DocumentsAsync(cancellationToken))
            {
                documents++;
                foreach (var listener in listeners)
                {
                    await listener.DocumentSetAsync(document, cancellationToken);
                }
            }
        }

        logger.LogInformation("Documentos de sujetos: {Organizations} organizaciones, {Documents} documentos al día",
            organizations.Count, documents);
        return documents;
    }
}
