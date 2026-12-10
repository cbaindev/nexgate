using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Nexgate.Data.Spaces;
using Nexgate.Service.Spaces.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Service.Spaces;

/// <summary>Sitios de Tenancy para el puerto de la persistencia de Spaces (pasa por RLS).</summary>
internal sealed class SiteReferences(ISiteDirectory sites) : ISiteReferences
{
    public Task<bool> SiteExistsAsync(Guid siteId, CancellationToken cancellationToken) => sites.ExistsAsync(siteId, cancellationToken);
}

/// <summary>Espacios y puntos de acceso para otros módulos (pasa por RLS).</summary>
internal sealed class SpaceDirectory(ISpaceStore spaces, IAccessPointStore points, AccessPathQuery paths, ISpaceCategoryStore categories)
    : ISpaceDirectory
{
    public async Task<SpaceDto?> GetSpaceAsync(Guid spaceId, CancellationToken cancellationToken) =>
        await spaces.FindAsync(spaceId, cancellationToken) is { } space ? SpacesMapping.ToDto(space, await WeightsAsync(cancellationToken)) : null;

    public async Task<IReadOnlyList<SpaceDto>> GetSpacesAsync(IReadOnlyCollection<Guid> spaceIds, CancellationToken cancellationToken)
    {
        if (spaceIds.Count == 0)
        {
            return [];
        }

        var weights = await WeightsAsync(cancellationToken);
        return (await spaces.FindManyAsync(spaceIds, cancellationToken)).Select(s => SpacesMapping.ToDto(s, weights)).ToList();
    }

    public async Task<AccessPointDto?> GetAccessPointAsync(Guid accessPointId, CancellationToken cancellationToken) =>
        await points.FindAsync(accessPointId, cancellationToken) is { } point ? SpacesMapping.ToDto(point, await WeightsAsync(cancellationToken)) : null;

    // Solo lee: para otros módulos no se crean las categorías por omisión.
    private async Task<IReadOnlyDictionary<Guid, int>> WeightsAsync(CancellationToken cancellationToken) =>
        (await categories.ListAsync(cancellationToken)).ToDictionary(c => c.Id, c => c.Weight);

    public async Task<IReadOnlyList<Guid>> GetSiteSpaceIdsAsync(Guid siteId, CancellationToken cancellationToken) =>
        (await spaces.ListBySiteAsync(siteId, cancellationToken)).Select(s => s.Id).ToList();

    public Task<IReadOnlyList<AccessPathEntryDto>?> GetAccessPathAsync(Guid spaceId, CancellationToken cancellationToken) =>
        paths.GetAsync(spaceId, cancellationToken);

    public async Task<IReadOnlyList<Guid>?> GetSubtreeIdsAsync(Guid spaceId, CancellationToken cancellationToken)
    {
        if (await spaces.FindAsync(spaceId, cancellationToken) is not { } root)
        {
            return null;
        }

        // El path de cada espacio tiene a sus ancestros: los descendientes son los que tienen a la raíz en su camino.
        return (await spaces.ListBySiteAsync(root.SiteId, cancellationToken))
            .Where(s => s.PathIds.Contains(spaceId))
            .Select(s => s.Id)
            .ToList();
    }
}

/// <summary>Módulo Spaces: árbol de espacios y puntos de acceso (D-06). Requiere el módulo Tenancy registrado.</summary>
public static class SpacesServiceCollectionExtensions
{
    public static IServiceCollection AddSpacesService(this IServiceCollection services)
    {
        services.AddSpacesData();
        services.AddScoped<ISiteReferences, SiteReferences>();
        services.AddScoped<AccessPathQuery>();
        services.AddScoped<TreeCategories>();
        services.AddScoped<ISpaceCategoryService, SpaceCategoryService>();
        services.AddScoped<ISpaceService, SpaceService>();
        services.AddScoped<IAccessPointService, AccessPointService>();
        services.AddScoped<ISpaceDirectory, SpaceDirectory>();
        services.AddScoped<ISiteLifecycle, RootSpaceLifecycle>();
        services.AddScoped<ISiteUsage, SpacesSiteUsage>();
        services.TryAddSingleton(TimeProvider.System);
        return services;
    }
}
