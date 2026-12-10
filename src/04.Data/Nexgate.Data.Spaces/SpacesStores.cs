using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Common.BuildingBlocks.Persistence;
using Nexgate.Domain.Spaces;
using Npgsql;

namespace Nexgate.Data.Spaces;

internal sealed class SpaceStore(SpacesDbContext db) : ISpaceStore
{
    public async Task<IReadOnlyList<Space>> ListBySiteAsync(Guid siteId, CancellationToken cancellationToken) =>
        await db.Spaces.AsNoTracking().Where(s => s.SiteId == siteId).ToListAsync(cancellationToken);

    public Task<Space?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        db.Spaces.SingleOrDefaultAsync(s => s.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Space>> FindManyAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        var list = ids.ToList();
        return await db.Spaces.AsNoTracking().Where(s => list.Contains(s.Id)).ToListAsync(cancellationToken);
    }

    public Task<Space?> FindRootAsync(Guid siteId, CancellationToken cancellationToken) =>
        db.Spaces.SingleOrDefaultAsync(s => s.SiteId == siteId && s.ParentId == null, cancellationToken);

    public Task<bool> AnyAccessPointAsync(Guid siteId, CancellationToken cancellationToken) =>
        db.AccessPoints.AnyAsync(p => p.SiteId == siteId, cancellationToken);

    public Task<bool> SiblingNameInUseAsync(Guid parentId, string name, Guid? exceptSpaceId, CancellationToken cancellationToken)
    {
        var normalized = name.ToLower();
        return db.Spaces.AnyAsync(
            s => s.ParentId == parentId && s.Name.ToLower() == normalized && s.Id != exceptSpaceId, cancellationToken);
    }

    public async Task<bool> HasDependentsAsync(Guid spaceId, CancellationToken cancellationToken) =>
        await db.Spaces.AnyAsync(s => s.ParentId == spaceId, cancellationToken)
        || await db.AccessPoints.AnyAsync(p => p.ToSpaceId == spaceId || p.FromSpaceId == spaceId, cancellationToken);

    public async Task<IReadOnlyList<Space>> SubtreeAsync(Space space, CancellationToken cancellationToken)
    {
        // Las propiedades tienen pocos espacios: se filtra por camino en memoria, sin funciones de ltree en la consulta.
        var label = space.Id.ToString("N");
        return (await db.Spaces.Where(s => s.SiteId == space.SiteId).ToListAsync(cancellationToken))
            .Where(s => s.Path.Split('.').Contains(label))
            .ToList();
    }

    public async Task<IReadOnlyList<AccessPoint>> AccessPointsTouchingAsync(IReadOnlyCollection<Guid> spaceIds,
        CancellationToken cancellationToken)
    {
        var ids = spaceIds.ToList();
        return await db.AccessPoints.Where(p => ids.Contains(p.ToSpaceId) || (p.FromSpaceId != null && ids.Contains(p.FromSpaceId.Value)))
            .ToListAsync(cancellationToken);
    }

    public void RemoveAccessPoint(AccessPoint accessPoint) => db.AccessPoints.Remove(accessPoint);

    public void Add(Space space) => db.Spaces.Add(space);

    public void Remove(Space space) => db.Spaces.Remove(space);

    public async Task<SpaceSaveOutcome> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return SpaceSaveOutcome.Saved;
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException postgres && Outcome(postgres) is { } outcome)
        {
            db.ChangeTracker.Clear();
            return outcome;
        }
    }

    private static SpaceSaveOutcome? Outcome(PostgresException e) => (e.SqlState, e.ConstraintName) switch
    {
        (PostgresErrorCodes.UniqueViolation, SpacesDbContext.RootIndex) => SpaceSaveOutcome.RootExists,
        (PostgresErrorCodes.UniqueViolation, SpacesDbContext.SiblingNameIndex) => SpaceSaveOutcome.NameConflict,
        (PostgresErrorCodes.ForeignKeyViolation, _) => SpaceSaveOutcome.HasDependents,
        _ => null
    };
}

internal sealed class AccessPointStore(SpacesDbContext db) : IAccessPointStore
{
    public async Task<IReadOnlyList<AccessPoint>> ListBySiteAsync(Guid siteId, CancellationToken cancellationToken) =>
        await db.AccessPoints.AsNoTracking().Where(p => p.SiteId == siteId).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<AccessPoint>> ListByTargetsAsync(IReadOnlyCollection<Guid> spaceIds, CancellationToken cancellationToken)
    {
        var ids = spaceIds.ToList();
        return await db.AccessPoints.AsNoTracking().Where(p => ids.Contains(p.ToSpaceId)).ToListAsync(cancellationToken);
    }

    public Task<AccessPoint?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        db.AccessPoints.SingleOrDefaultAsync(p => p.Id == id, cancellationToken);

    public Task<bool> NameInUseAsync(Guid siteId, string name, Guid? exceptAccessPointId, CancellationToken cancellationToken)
    {
        var normalized = name.ToLower();
        return db.AccessPoints.AnyAsync(
            p => p.SiteId == siteId && p.Name.ToLower() == normalized && p.Id != exceptAccessPointId, cancellationToken);
    }

    public void Add(AccessPoint accessPoint) => db.AccessPoints.Add(accessPoint);

    public void Remove(AccessPoint accessPoint) => db.AccessPoints.Remove(accessPoint);

    public async Task<AccessPointSaveOutcome> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return AccessPointSaveOutcome.Saved;
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException
                                          {
                                              SqlState: PostgresErrorCodes.UniqueViolation,
                                              ConstraintName: SpacesDbContext.AccessPointNameIndex
                                          })
        {
            db.ChangeTracker.Clear();
            return AccessPointSaveOutcome.NameConflict;
        }
    }
}

internal sealed class SpaceCategoryStore(SpacesDbContext db) : ISpaceCategoryStore
{
    public async Task<IReadOnlyList<SpaceCategory>> ListAsync(CancellationToken cancellationToken) =>
        await db.SpaceCategories.AsNoTracking().ToListAsync(cancellationToken);

    public Task<SpaceCategory?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        db.SpaceCategories.SingleOrDefaultAsync(c => c.Id == id, cancellationToken);

    public Task<bool> NameInUseAsync(string name, Guid? exceptCategoryId, CancellationToken cancellationToken)
    {
        var normalized = name.ToLower();
        return db.SpaceCategories.AnyAsync(c => c.Name.ToLower() == normalized && c.Id != exceptCategoryId, cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, int>> UsageCountsAsync(CancellationToken cancellationToken)
    {
        var spaces = await db.Spaces.Where(s => s.CategoryId != null)
            .GroupBy(s => s.CategoryId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(cancellationToken);
        var points = await db.AccessPoints
            .GroupBy(p => p.CategoryId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(cancellationToken);
        return spaces.Concat(points).GroupBy(x => x.Key).ToDictionary(g => g.Key, g => g.Sum(x => x.Count));
    }

    public void Add(SpaceCategory category) => db.SpaceCategories.Add(category);

    public void Remove(SpaceCategory category) => db.SpaceCategories.Remove(category);

    public async Task<SpaceCategorySaveOutcome> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return SpaceCategorySaveOutcome.Saved;
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException postgres && Outcome(postgres) is { } outcome)
        {
            db.ChangeTracker.Clear();
            return outcome;
        }
    }

    private static SpaceCategorySaveOutcome? Outcome(PostgresException e) => (e.SqlState, e.ConstraintName) switch
    {
        (PostgresErrorCodes.UniqueViolation, SpacesDbContext.CategoryNameIndex) => SpaceCategorySaveOutcome.NameConflict,
        (PostgresErrorCodes.UniqueViolation, SpacesDbContext.CategoryDefaultKeyIndex) => SpaceCategorySaveOutcome.DefaultKeyConflict,
        (PostgresErrorCodes.ForeignKeyViolation, _) => SpaceCategorySaveOutcome.InUse,
        _ => null
    };
}

public static class SpacesDataServiceCollectionExtensions
{
    /// <summary>Persistencia de Spaces (schema <c>spaces</c>). La registra <c>AddSpacesService</c>.</summary>
    public static IServiceCollection AddSpacesData(this IServiceCollection services)
    {
        services.AddModuleDbContext<SpacesDbContext>(SpacesDbContext.Schema);
        services.AddScoped<ISpaceStore, SpaceStore>();
        services.AddScoped<IAccessPointStore, AccessPointStore>();
        services.AddScoped<ISpaceCategoryStore, SpaceCategoryStore>();
        return services;
    }
}
