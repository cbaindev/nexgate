using Nexgate.Common.BuildingBlocks.Persistence;
using Nexgate.Data.Spaces;
using Nexgate.Domain.Spaces;
using Nexgate.Service.Spaces.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Service.Spaces;

internal static class SpacesMapping
{
    /// <summary><paramref name="weights"/>: peso de cada categoría de la organización (D-50).</summary>
    public static SpaceDto ToDto(Space space, IReadOnlyDictionary<Guid, int> weights) =>
        new(space.Id, space.SiteId, space.ParentId, SpaceNames.ToName(space.Type), space.Name, space.IsCommon, space.Depth,
            space.PathIds.Take(space.Depth).ToList(), space.ReservationRequired, space.ReservationScope, space.ReservationUnit,
            space.ReservationMax, space.ReservationOpensAt, space.ReservationClosesAt, space.WeightIn(weights),
            space.CategoryId, space.SortPosition);

    public static AccessPointDto ToDto(AccessPoint point, IReadOnlyDictionary<Guid, int> weights) =>
        new(point.Id, point.SiteId, point.Name, SpaceNames.ToName(point.Type), point.ToSpaceId, point.FromSpaceId,
            SpaceNames.ToName(point.FailMode), point.WeightIn(weights), point.CategoryId, point.SortPosition);

    /// <summary>Orden de los puntos de acceso: peso de su categoría, posición (sin posición al final) y nombre (D-50).</summary>
    public static IEnumerable<AccessPoint> InOrder(IEnumerable<AccessPoint> points, IReadOnlyDictionary<Guid, int> weights) =>
        points.OrderBy(p => p.WeightIn(weights))
            .ThenBy(p => p.SortPosition ?? TreeOrder.NoPosition)
            .ThenBy(p => p.Name, StringComparer.InvariantCultureIgnoreCase)
            .ThenBy(p => p.Id);

    public static SpacesError Validation(string field, string message) => new(SpacesErrorKind.Validation, field, message);

    public static SpacesError Validation(DomainValidationException e) => new(SpacesErrorKind.Validation, e.Field, e.Message);

    public static SpacesError Conflict(string code, string message) => new(SpacesErrorKind.Conflict, null, message, code);

    public static readonly SpacesError NameConflict =
        Conflict(SpacesErrorCodes.SpaceNameConflict, "Ya existe un espacio con ese nombre bajo el mismo padre.");

    public static readonly SpacesError RootManaged =
        Conflict(SpacesErrorCodes.SpaceRootManaged, "La raíz se elimina solo junto con su propiedad.");

    public static readonly SpacesError NotAdministrator = new(SpacesErrorKind.Forbidden, null,
        "Solo un administrador de la organización o de la propiedad elimina un espacio con su contenido.");

    public static readonly SpacesError HasDependents =
        Conflict(SpacesErrorCodes.SpaceHasDependents, "El espacio tiene espacios hijos o puntos de acceso relacionados.");

    public static readonly SpacesError AccessPointNameConflict =
        Conflict(SpacesErrorCodes.AccessPointNameConflict, "Ya existe un punto de acceso con ese nombre en la propiedad.");
}

/// <summary>Camino a un destino: los puntos que dan acceso al destino o a sus ancestros, desde la raíz (D-13).</summary>
internal sealed class AccessPathQuery(ISpaceStore spaces, IAccessPointStore points)
{
    public async Task<IReadOnlyList<AccessPathEntryDto>?> GetAsync(Guid spaceId, CancellationToken cancellationToken)
    {
        if (await spaces.FindAsync(spaceId, cancellationToken) is not { } destination)
        {
            return null;
        }

        // El path del destino ya tiene sus ancestros: no hace falta recorrer el árbol.
        var depthById = destination.PathIds.Select((id, depth) => (id, depth)).ToDictionary(x => x.id, x => x.depth);
        var onPath = await points.ListByTargetsAsync(depthById.Keys, cancellationToken);
        return onPath
            .Select(p => (Point: p, Depth: depthById[p.ToSpaceId]))
            .OrderBy(x => x.Depth)
            .ThenBy(x => x.Point.Name, StringComparer.InvariantCultureIgnoreCase)
            .ThenBy(x => x.Point.Id)
            .Select(x => new AccessPathEntryDto(x.Point.Id, x.Point.SiteId, x.Point.Name, SpaceNames.ToName(x.Point.Type),
                x.Point.ToSpaceId, x.Point.FromSpaceId, SpaceNames.ToName(x.Point.FailMode), x.Depth))
            .ToList();
    }
}

internal sealed class SpaceService(
    ISpaceStore store,
    TreeCategories categories,
    ISiteReferences sites,
    AccessPathQuery paths,
    IEnumerable<ISpaceUsage> usages,
    IEnumerable<ISpaceDeletionParticipant> participants,
    ISpaceDeletionAuthority authority,
    ISharedTransaction transaction,
    TimeProvider clock) : ISpaceService
{
    public async Task<SpacesResult<IReadOnlyList<SpaceDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken)
    {
        if (!await sites.SiteExistsAsync(siteId, cancellationToken))
        {
            return SpacesResult<IReadOnlyList<SpaceDto>>.NotFound();
        }

        var weights = await categories.WeightsAsync(cancellationToken);
        var spaces = await store.ListBySiteAsync(siteId, cancellationToken);
        return SpacesResult<IReadOnlyList<SpaceDto>>.Ok(
            Space.InTreeOrder(spaces, weights).Select(s => SpacesMapping.ToDto(s, weights)).ToList());
    }

    public async Task<SpacesResult<SpaceDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } space
            ? SpacesResult<SpaceDto>.Ok(SpacesMapping.ToDto(space, await categories.WeightsAsync(cancellationToken)))
            : SpacesResult<SpaceDto>.NotFound();

    public async Task<SpacesResult<SpaceDto>> CreateAsync(Guid siteId, SpaceInput input, CancellationToken cancellationToken)
    {
        if (!await sites.SiteExistsAsync(siteId, cancellationToken))
        {
            return SpacesResult<SpaceDto>.NotFound();
        }

        if (!SpaceNames.TryParseSpaceType(input.Type, out var type))
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(nameof(SpaceInput.Type), "Tipo de espacio inválido."));
        }

        if (input.ParentId is not { } parentId)
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(nameof(SpaceInput.ParentId),
                "El padre es obligatorio: la raíz se crea con la propiedad."));
        }

        var parent = await store.FindAsync(parentId, cancellationToken);
        if (parent is null || parent.SiteId != siteId)
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(nameof(SpaceInput.ParentId), "El padre no existe en la propiedad."));
        }

        var defaultKey = type == SpaceType.Site ? null : SpaceCategoryDefaults.KeyOf(type);
        var (categoryId, categoryError) = await categories.ResolveAsync(input.CategoryId, defaultKey, cancellationToken);
        if (categoryError is not null)
        {
            return SpacesResult<SpaceDto>.Fail(categoryError);
        }

        Space space;
        try
        {
            space = Space.Create(siteId, parent, type, input.Name, input.IsCommon, clock.GetUtcNow(), categoryId ?? Guid.Empty,
                input.Position);
        }
        catch (DomainValidationException e)
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(e));
        }

        if (await store.SiblingNameInUseAsync(parent.Id, space.Name, null, cancellationToken))
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.NameConflict);
        }

        store.Add(space);
        return await SaveAsync(space, cancellationToken);
    }

    public async Task<SpacesResult<SpaceDto>> UpdateAsync(Guid id, SpaceUpdate update, CancellationToken cancellationToken)
    {
        // Las categorías se resuelven antes de leer el espacio: crear las por omisión no debe tocar lo que se modifica.
        await categories.AllAsync(cancellationToken);
        if (await store.FindAsync(id, cancellationToken) is not { } space)
        {
            return SpacesResult<SpaceDto>.NotFound();
        }

        if (!SpaceNames.TryParseSpaceType(update.Type, out var type))
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(nameof(SpaceUpdate.Type), "Tipo de espacio inválido."));
        }

        if (!space.IsRoot && update.CategoryId is not null
            && (await categories.ResolveAsync(update.CategoryId, null, cancellationToken)).Error is { } categoryError)
        {
            return SpacesResult<SpaceDto>.Fail(categoryError);
        }

        try
        {
            space.Update(update.Name, type, update.IsCommon, clock.GetUtcNow(), update.CategoryId, update.Position);
        }
        catch (DomainValidationException e)
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(e));
        }

        if (space.ParentId is { } parentId && await store.SiblingNameInUseAsync(parentId, space.Name, space.Id, cancellationToken))
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.NameConflict);
        }

        return await SaveAsync(space, cancellationToken);
    }

    public async Task<SpacesResult<SpaceDto>> SetReservationAsync(Guid id, SpaceReservationUpdate update, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } space)
        {
            return SpacesResult<SpaceDto>.NotFound();
        }

        try
        {
            space.SetReservation(update.Required, update.Scope, update.Unit, update.Max, update.OpensAt, update.ClosesAt, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(e));
        }

        return await SaveAsync(space, cancellationToken);
    }

    public async Task<SpacesResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } space)
        {
            return SpacesResult<Guid>.NotFound();
        }

        if (space.IsRoot)
        {
            return SpacesResult<Guid>.Fail(SpacesMapping.RootManaged);
        }

        if (await store.HasDependentsAsync(id, cancellationToken) || await UsedByOtherModulesAsync(id, cancellationToken))
        {
            return SpacesResult<Guid>.Fail(SpacesMapping.HasDependents);
        }

        store.Remove(space);
        return await store.SaveChangesAsync(cancellationToken) switch
        {
            SpaceSaveOutcome.Saved => SpacesResult<Guid>.Ok(id),
            _ => SpacesResult<Guid>.Fail(SpacesMapping.HasDependents)
        };
    }

    public async Task<SpacesResult<SpaceDeletionPreviewDto>> PreviewDeletionAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await DeletableAsync(id, cancellationToken) is { Error: { } error })
        {
            return SpacesResult<SpaceDeletionPreviewDto>.Fail(error);
        }

        var space = (await store.FindAsync(id, cancellationToken))!;
        var plan = await PlanAsync(space, cancellationToken);
        return SpacesResult<SpaceDeletionPreviewDto>.Ok(await CountAsync(plan.Set, cancellationToken));
    }

    public async Task<SpacesResult<SpaceDeletionPreviewDto>> DeleteWithContentsAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await DeletableAsync(id, cancellationToken) is { Error: { } error })
        {
            return SpacesResult<SpaceDeletionPreviewDto>.Fail(error);
        }

        // Todo se vuelve a calcular dentro de la transacción (design, decisión 5); si un paso falla, no se borra nada.
        var deleted = await transaction.RunAsync(async () =>
        {
            var space = (await store.FindAsync(id, cancellationToken))!;
            var plan = await PlanAsync(space, cancellationToken);
            var counts = await CountAsync(plan.Set, cancellationToken);
            foreach (var participant in participants)
            {
                await participant.DeleteAsync(plan.Set, cancellationToken);
            }

            var now = clock.GetUtcNow();
            foreach (var point in plan.Points)
            {
                if (plan.Set.AccessPointIds.Contains(point.Id))
                {
                    store.RemoveAccessPoint(point);
                }
                else
                {
                    point.EnterFrom(plan.Parent, now);
                }
            }

            foreach (var removed in plan.Spaces)
            {
                store.Remove(removed);
            }

            if (await store.SaveChangesAsync(cancellationToken) is not SpaceSaveOutcome.Saved)
            {
                throw new InvalidOperationException("No se pudo eliminar el espacio con su contenido.");
            }

            return counts;
        }, cancellationToken);
        return SpacesResult<SpaceDeletionPreviewDto>.Ok(deleted);
    }

    /// <summary>El espacio existe, no es la raíz y quien llama tiene el rol administrador de la organización o de la propiedad.</summary>
    private async Task<SpacesResult<Guid>> DeletableAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } space)
        {
            return SpacesResult<Guid>.NotFound();
        }

        if (space.IsRoot)
        {
            return SpacesResult<Guid>.Fail(SpacesMapping.RootManaged);
        }

        return await authority.MayDeleteWithContentsAsync(space.SiteId, cancellationToken)
            ? SpacesResult<Guid>.Ok(id)
            : SpacesResult<Guid>.Fail(SpacesMapping.NotAdministrator);
    }

    /// <summary>
    /// Qué se borra: el espacio con sus descendientes y los puntos que dan a ellos o que salen de la zona hacia el padre;
    /// los demás puntos que se entraban desde la zona pasan a entrarse desde el padre (design, decisión 4).
    /// </summary>
    private async Task<DeletionPlan> PlanAsync(Space space, CancellationToken cancellationToken)
    {
        var spaces = await store.SubtreeAsync(space, cancellationToken);
        var spaceIds = spaces.Select(s => s.Id).ToHashSet();
        var parent = (await store.FindAsync(space.ParentId!.Value, cancellationToken))!;
        var points = await store.AccessPointsTouchingAsync(spaceIds, cancellationToken);
        var deletedPoints = points.Where(p => spaceIds.Contains(p.ToSpaceId) || p.ToSpaceId == parent.Id).Select(p => p.Id).ToList();
        var set = new SpaceDeletionSet(space.SiteId, space.Id, parent.Id, spaceIds.ToList(), deletedPoints);
        return new DeletionPlan(set, parent, spaces, points);
    }

    private async Task<SpaceDeletionPreviewDto> CountAsync(SpaceDeletionSet set, CancellationToken cancellationToken)
    {
        var counts = new Dictionary<string, int>();
        foreach (var participant in participants)
        {
            foreach (var (key, value) in await participant.CountAsync(set, cancellationToken))
            {
                counts[key] = counts.GetValueOrDefault(key) + value;
            }
        }

        int Count(string key) => counts.GetValueOrDefault(key);
        return new SpaceDeletionPreviewDto(set.SpaceIds.Count, set.AccessPointIds.Count, Count(SpaceDeletionCounts.Grants),
            Count(SpaceDeletionCounts.Authorizations), Count(SpaceDeletionCounts.AffectedOccupancies),
            Count(SpaceDeletionCounts.RemovedOccupancies), Count(SpaceDeletionCounts.Reservations),
            Count(SpaceDeletionCounts.RoleAssignments), Count(SpaceDeletionCounts.Invitations), Count(SpaceDeletionCounts.Devices));
    }

    private sealed record DeletionPlan(SpaceDeletionSet Set, Space Parent, IReadOnlyList<Space> Spaces, IReadOnlyList<AccessPoint> Points);

    public async Task<SpacesResult<IReadOnlyList<AccessPathEntryDto>>> GetAccessPathAsync(Guid spaceId, CancellationToken cancellationToken) =>
        await paths.GetAsync(spaceId, cancellationToken) is { } path
            ? SpacesResult<IReadOnlyList<AccessPathEntryDto>>.Ok(path)
            : SpacesResult<IReadOnlyList<AccessPathEntryDto>>.NotFound();

    private async Task<bool> UsedByOtherModulesAsync(Guid spaceId, CancellationToken cancellationToken)
    {
        foreach (var usage in usages)
        {
            if (await usage.IsUsedAsync(spaceId, cancellationToken))
            {
                return true;
            }
        }

        return false;
    }

    private async Task<SpacesResult<SpaceDto>> SaveAsync(Space space, CancellationToken cancellationToken) =>
        await store.SaveChangesAsync(cancellationToken) switch
        {
            SpaceSaveOutcome.Saved => SpacesResult<SpaceDto>.Ok(SpacesMapping.ToDto(space, await categories.WeightsAsync(cancellationToken))),
            SpaceSaveOutcome.NameConflict => SpacesResult<SpaceDto>.Fail(SpacesMapping.NameConflict),
            // El padre se eliminó en paralelo: igual que un padre inexistente.
            _ => SpacesResult<SpaceDto>.Fail(SpacesMapping.Validation(nameof(SpaceInput.ParentId), "El padre no existe en la propiedad."))
        };
}

/// <summary>
/// La raíz del árbol nace, se renombra y se elimina con su propiedad (D-38). Tenancy llama a este gancho; desde espacios
/// la raíz no se crea, no se renombra ni se elimina.
/// </summary>
internal sealed class RootSpaceLifecycle(ISpaceStore store, TreeCategories categories, TimeProvider clock) : ISiteLifecycle
{
    public async Task SiteCreatedAsync(SiteDto site, CancellationToken cancellationToken)
    {
        // La organización tiene sus categorías del árbol desde su primera propiedad (D-50).
        await categories.AllAsync(cancellationToken);
        store.Add(Space.CreateRoot(site.Id, site.Name, clock.GetUtcNow()));
        await SaveOrThrowAsync(cancellationToken);
    }

    public async Task SiteRenamedAsync(SiteDto site, CancellationToken cancellationToken)
    {
        if (await store.FindRootAsync(site.Id, cancellationToken) is { } root && root.Name != site.Name)
        {
            root.RenameRoot(site.Name, clock.GetUtcNow());
            await SaveOrThrowAsync(cancellationToken);
        }
    }

    public async Task<bool> SiteRepairedAsync(SiteDto site, CancellationToken cancellationToken)
    {
        if (await store.FindRootAsync(site.Id, cancellationToken) is not { } root)
        {
            await SiteCreatedAsync(site, cancellationToken);
            return true;
        }

        if (root.Name == site.Name)
        {
            return false;
        }

        root.RenameRoot(site.Name, clock.GetUtcNow());
        await SaveOrThrowAsync(cancellationToken);
        return true;
    }

    public async Task SiteDeletingAsync(Guid siteId, CancellationToken cancellationToken)
    {
        if (await store.FindRootAsync(siteId, cancellationToken) is { } root)
        {
            store.Remove(root);
            await SaveOrThrowAsync(cancellationToken);
        }
    }

    private async Task SaveOrThrowAsync(CancellationToken cancellationToken)
    {
        if (await store.SaveChangesAsync(cancellationToken) is not SpaceSaveOutcome.Saved and var outcome)
        {
            throw new InvalidOperationException($"No se pudo actualizar la raíz de la propiedad: {outcome}.");
        }
    }
}

/// <summary>Lo que Spaces tiene en una propiedad aparte de su raíz: espacios y puertas.</summary>
internal sealed class SpacesSiteUsage(ISpaceStore spaces) : ISiteUsage
{
    public async Task<IReadOnlyList<string>> GetUsageAsync(Guid siteId, CancellationToken cancellationToken)
    {
        var found = new List<string>();
        if ((await spaces.ListBySiteAsync(siteId, cancellationToken)).Any(s => !s.IsRoot))
        {
            found.Add("espacios");
        }

        if (await spaces.AnyAccessPointAsync(siteId, cancellationToken))
        {
            found.Add("puertas");
        }

        return found;
    }
}

internal sealed class AccessPointService(
    IAccessPointStore store,
    ISpaceStore spaces,
    TreeCategories categories,
    ISiteReferences sites,
    IEnumerable<IAccessPointUsage> usages,
    TimeProvider clock) : IAccessPointService
{
    public async Task<SpacesResult<IReadOnlyList<AccessPointDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken)
    {
        if (!await sites.SiteExistsAsync(siteId, cancellationToken))
        {
            return SpacesResult<IReadOnlyList<AccessPointDto>>.NotFound();
        }

        var weights = await categories.WeightsAsync(cancellationToken);
        var points = await store.ListBySiteAsync(siteId, cancellationToken);
        return SpacesResult<IReadOnlyList<AccessPointDto>>.Ok(
            SpacesMapping.InOrder(points, weights).Select(p => SpacesMapping.ToDto(p, weights)).ToList());
    }

    public async Task<SpacesResult<AccessPointDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } point
            ? SpacesResult<AccessPointDto>.Ok(SpacesMapping.ToDto(point, await categories.WeightsAsync(cancellationToken)))
            : SpacesResult<AccessPointDto>.NotFound();

    public async Task<SpacesResult<AccessPointDto>> CreateAsync(Guid siteId, AccessPointInput input, CancellationToken cancellationToken)
    {
        if (!await sites.SiteExistsAsync(siteId, cancellationToken))
        {
            return SpacesResult<AccessPointDto>.NotFound();
        }

        var parsed = await ParseAsync(siteId, input, cancellationToken);
        if (parsed.Error is { } error)
        {
            return SpacesResult<AccessPointDto>.Fail(error);
        }

        var (categoryId, categoryError) = await categories.ResolveAsync(input.CategoryId, SpaceCategoryDefaults.KeyOf(parsed.Type),
            cancellationToken);
        if (categoryError is not null)
        {
            return SpacesResult<AccessPointDto>.Fail(categoryError);
        }

        AccessPoint point;
        try
        {
            point = AccessPoint.Create(siteId, input.Name, parsed.Type, parsed.To!, parsed.From, parsed.FailMode, clock.GetUtcNow(),
                categoryId!.Value, input.Position);
        }
        catch (DomainValidationException e)
        {
            return SpacesResult<AccessPointDto>.Fail(SpacesMapping.Validation(e));
        }

        if (await store.NameInUseAsync(siteId, point.Name, null, cancellationToken))
        {
            return SpacesResult<AccessPointDto>.Fail(SpacesMapping.AccessPointNameConflict);
        }

        store.Add(point);
        return await SaveAsync(point, cancellationToken);
    }

    public async Task<SpacesResult<AccessPointDto>> UpdateAsync(Guid id, AccessPointInput input, CancellationToken cancellationToken)
    {
        // Las categorías se resuelven antes de leer el punto: crear las por omisión no debe tocar lo que se modifica.
        await categories.AllAsync(cancellationToken);
        if (await store.FindAsync(id, cancellationToken) is not { } point)
        {
            return SpacesResult<AccessPointDto>.NotFound();
        }

        var parsed = await ParseAsync(point.SiteId, input, cancellationToken);
        if (parsed.Error is { } error)
        {
            return SpacesResult<AccessPointDto>.Fail(error);
        }

        if (input.CategoryId is not null
            && (await categories.ResolveAsync(input.CategoryId, null, cancellationToken)).Error is { } categoryError)
        {
            return SpacesResult<AccessPointDto>.Fail(categoryError);
        }

        try
        {
            point.Update(input.Name, parsed.Type, parsed.To!, parsed.From, parsed.FailMode, clock.GetUtcNow(), input.CategoryId,
                input.Position);
        }
        catch (DomainValidationException e)
        {
            return SpacesResult<AccessPointDto>.Fail(SpacesMapping.Validation(e));
        }

        if (await store.NameInUseAsync(point.SiteId, point.Name, point.Id, cancellationToken))
        {
            return SpacesResult<AccessPointDto>.Fail(SpacesMapping.AccessPointNameConflict);
        }

        return await SaveAsync(point, cancellationToken);
    }

    public async Task<SpacesResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } point)
        {
            return SpacesResult<Guid>.NotFound();
        }

        foreach (var usage in usages)
        {
            if (await usage.IsUsedAsync(id, cancellationToken))
            {
                return SpacesResult<Guid>.Fail(SpacesMapping.Conflict(SpacesErrorCodes.AccessPointInUse,
                    "El punto de acceso es destino de un otorgamiento."));
            }
        }

        store.Remove(point);
        await store.SaveChangesAsync(cancellationToken);
        return SpacesResult<Guid>.Ok(id);
    }

    private sealed record Parsed(AccessPointType Type, FailMode FailMode, Space? To, Space? From, SpacesError? Error);

    private async Task<Parsed> ParseAsync(Guid siteId, AccessPointInput input, CancellationToken cancellationToken)
    {
        if (!SpaceNames.TryParseAccessPointType(input.Type, out var type))
        {
            return Failed(nameof(AccessPointInput.Type), "Tipo de punto de acceso inválido.");
        }

        if (!SpaceNames.TryParseFailMode(input.FailMode, out var failMode))
        {
            return Failed(nameof(AccessPointInput.FailMode), "Modo de fallo inválido: fail_safe o fail_secure.");
        }

        var ids = new[] { input.ToSpaceId }.Concat(input.FromSpaceId is { } f ? [f] : Array.Empty<Guid>()).Distinct().ToList();
        var found = (await spaces.FindManyAsync(ids, cancellationToken)).Where(s => s.SiteId == siteId).ToDictionary(s => s.Id);
        if (!found.TryGetValue(input.ToSpaceId, out var to))
        {
            return Failed(nameof(AccessPointInput.ToSpaceId), "El espacio no existe en la propiedad.");
        }

        Space? from = null;
        if (input.FromSpaceId is { } fromId && !found.TryGetValue(fromId, out from))
        {
            return Failed(nameof(AccessPointInput.FromSpaceId), "El espacio no existe en la propiedad.");
        }

        return new Parsed(type, failMode, to, from, null);

        static Parsed Failed(string field, string message) => new(default, default, null, null, SpacesMapping.Validation(field, message));
    }

    private async Task<SpacesResult<AccessPointDto>> SaveAsync(AccessPoint point, CancellationToken cancellationToken) =>
        await store.SaveChangesAsync(cancellationToken) == AccessPointSaveOutcome.Saved
            ? SpacesResult<AccessPointDto>.Ok(SpacesMapping.ToDto(point, await categories.WeightsAsync(cancellationToken)))
            : SpacesResult<AccessPointDto>.Fail(SpacesMapping.AccessPointNameConflict);
}
