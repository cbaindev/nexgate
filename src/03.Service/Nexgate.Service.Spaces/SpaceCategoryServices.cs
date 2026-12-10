using Nexgate.Data.Spaces;
using Nexgate.Domain.Spaces;
using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Service.Spaces;

/// <summary>
/// Categorías del árbol de la organización activa para los servicios de Spaces (D-50): crea las por omisión que falten,
/// da el peso de cada una y resuelve la categoría de un elemento. Se carga una vez por solicitud.
/// </summary>
internal sealed class TreeCategories(ISpaceCategoryStore store, TimeProvider clock)
{
    private IReadOnlyList<SpaceCategory>? categories;

    public const string MissingMessage = "La categoría no existe en la organización.";

    /// <summary>Categorías de la organización, con las seis por omisión creadas si faltaban.</summary>
    public async Task<IReadOnlyList<SpaceCategory>> AllAsync(CancellationToken cancellationToken)
    {
        if (categories is not null)
        {
            return categories;
        }

        var list = await store.ListAsync(cancellationToken);
        var missing = SpaceCategoryKeys.All.Where(key => list.All(c => c.DefaultKey != key)).ToList();
        if (missing.Count > 0)
        {
            var now = clock.GetUtcNow();
            foreach (var key in missing)
            {
                store.Add(SpaceCategory.CreateDefault(key, now));
            }

            // Otra solicitud pudo crearlas a la vez: el índice único de la clave lo detecta y se vuelven a leer.
            if (await store.SaveChangesAsync(cancellationToken) is not (SpaceCategorySaveOutcome.Saved or SpaceCategorySaveOutcome.DefaultKeyConflict)
                and var outcome)
            {
                throw new InvalidOperationException($"No se pudieron crear las categorías por omisión: {outcome}.");
            }

            list = await store.ListAsync(cancellationToken);
        }

        categories = list;
        return list;
    }

    public async Task<IReadOnlyDictionary<Guid, int>> WeightsAsync(CancellationToken cancellationToken) =>
        (await AllAsync(cancellationToken)).ToDictionary(c => c.Id, c => c.Weight);

    /// <summary>
    /// La categoría pedida, si existe en la organización, o la por omisión de <paramref name="defaultKey"/> si no se pidió.
    /// </summary>
    public async Task<(Guid? Id, SpacesError? Error)> ResolveAsync(Guid? requested, string? defaultKey, CancellationToken cancellationToken)
    {
        var all = await AllAsync(cancellationToken);
        if (requested is { } id)
        {
            return all.Any(c => c.Id == id)
                ? (id, null)
                : (null, SpacesMapping.Validation("CategoryId", MissingMessage));
        }

        return defaultKey is null ? (null, null) : (all.Single(c => c.DefaultKey == defaultKey).Id, null);
    }

    /// <summary>Después de cambiar categorías, la próxima lectura vuelve a la base.</summary>
    public void Forget() => categories = null;
}

internal sealed class SpaceCategoryService(ISpaceCategoryStore store, TreeCategories tree, TimeProvider clock) : ISpaceCategoryService
{
    private static readonly SpacesError NameConflict = SpacesMapping.Conflict(SpacesErrorCodes.SpaceCategoryNameConflict,
        "Ya existe una categoría con ese nombre.");

    private static readonly SpacesError InUse = SpacesMapping.Conflict(SpacesErrorCodes.SpaceCategoryInUse,
        "La categoría la usan espacios o puertas: pasalos antes a otra categoría.");

    private static readonly SpacesError Default = SpacesMapping.Conflict(SpacesErrorCodes.SpaceCategoryDefault,
        "Las categorías por omisión no se borran: de ellas sale la categoría de cada tipo.");

    public async Task<IReadOnlyList<SpaceCategoryDto>> ListAsync(CancellationToken cancellationToken)
    {
        var all = await tree.AllAsync(cancellationToken);
        var usage = await store.UsageCountsAsync(cancellationToken);
        return all
            .OrderBy(c => c.Weight)
            .ThenBy(c => c.Name, StringComparer.InvariantCultureIgnoreCase)
            .ThenBy(c => c.Id)
            .Select(c => ToDto(c, usage.GetValueOrDefault(c.Id)))
            .ToList();
    }

    public async Task<SpacesResult<SpaceCategoryDto>> CreateAsync(SpaceCategoryInput input, CancellationToken cancellationToken)
    {
        // Las por omisión existen antes que cualquier categoría propia.
        await tree.AllAsync(cancellationToken);
        SpaceCategory category;
        try
        {
            category = SpaceCategory.Create(input.Name, input.Weight, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return SpacesResult<SpaceCategoryDto>.Fail(SpacesMapping.Validation(e));
        }

        if (await store.NameInUseAsync(category.Name, null, cancellationToken))
        {
            return SpacesResult<SpaceCategoryDto>.Fail(NameConflict);
        }

        store.Add(category);
        return await SaveAsync(category, 0, cancellationToken);
    }

    public async Task<SpacesResult<SpaceCategoryDto>> UpdateAsync(Guid id, SpaceCategoryInput input, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } category)
        {
            return SpacesResult<SpaceCategoryDto>.NotFound();
        }

        try
        {
            category.Update(input.Name, input.Weight, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return SpacesResult<SpaceCategoryDto>.Fail(SpacesMapping.Validation(e));
        }

        if (await store.NameInUseAsync(category.Name, category.Id, cancellationToken))
        {
            return SpacesResult<SpaceCategoryDto>.Fail(NameConflict);
        }

        var usage = (await store.UsageCountsAsync(cancellationToken)).GetValueOrDefault(id);
        return await SaveAsync(category, usage, cancellationToken);
    }

    public async Task<SpacesResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } category)
        {
            return SpacesResult<Guid>.NotFound();
        }

        if (category.IsDefault)
        {
            return SpacesResult<Guid>.Fail(Default);
        }

        if ((await store.UsageCountsAsync(cancellationToken)).GetValueOrDefault(id) > 0)
        {
            return SpacesResult<Guid>.Fail(InUse);
        }

        store.Remove(category);
        tree.Forget();
        return await store.SaveChangesAsync(cancellationToken) == SpaceCategorySaveOutcome.Saved
            ? SpacesResult<Guid>.Ok(id)
            : SpacesResult<Guid>.Fail(InUse);
    }

    private async Task<SpacesResult<SpaceCategoryDto>> SaveAsync(SpaceCategory category, int usage, CancellationToken cancellationToken)
    {
        tree.Forget();
        return await store.SaveChangesAsync(cancellationToken) switch
        {
            SpaceCategorySaveOutcome.Saved => SpacesResult<SpaceCategoryDto>.Ok(ToDto(category, usage)),
            _ => SpacesResult<SpaceCategoryDto>.Fail(NameConflict)
        };
    }

    private static SpaceCategoryDto ToDto(SpaceCategory category, int usage) =>
        new(category.Id, category.Name, category.Weight, category.DefaultKey, usage);
}
