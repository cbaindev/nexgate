using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Domain.Spaces;

/// <summary>
/// Categoría del árbol de una organización (D-50): con su peso ordena a los hermanos del árbol, espacios y puertas juntos.
/// Las categorías por omisión tienen una <see cref="DefaultKey"/>, de la que sale la categoría de cada tipo; se renombran y
/// se repesan, pero no se borran.
/// </summary>
public sealed class SpaceCategory
{
    // Para la materialización desde la base.
    private SpaceCategory()
    {
        Name = string.Empty;
    }

    private SpaceCategory(Guid id, string? defaultKey, DateTimeOffset now)
    {
        Id = id;
        DefaultKey = defaultKey;
        Name = string.Empty;
        CreatedAt = now;
    }

    public Guid Id { get; private set; }

    /// <summary>Organización dueña. La asigna la persistencia con la organización activa y no cambia nunca.</summary>
    public Guid OrganizationId { get; private set; }

    public string Name { get; private set; }

    /// <summary>Peso de 1 a 99: entre hermanos va primero el de menor peso.</summary>
    public int Weight { get; private set; }

    /// <summary>Clave de una categoría por omisión (<see cref="SpaceCategoryKeys"/>); nula en las propias.</summary>
    public string? DefaultKey { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public bool IsDefault => DefaultKey is not null;

    public static SpaceCategory Create(string name, int weight, DateTimeOffset now)
    {
        var category = new SpaceCategory(Guid.CreateVersion7(now), null, now);
        category.Update(name, weight, now);
        return category;
    }

    /// <summary>Una de las categorías por omisión, con su nombre y peso iniciales.</summary>
    public static SpaceCategory CreateDefault(string key, DateTimeOffset now)
    {
        var (name, weight) = SpaceCategoryDefaults.Initial(key);
        var category = new SpaceCategory(Guid.CreateVersion7(now), key, now);
        category.Update(name, weight, now);
        return category;
    }

    public void Update(string name, int weight, DateTimeOffset now)
    {
        var trimmed = name?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            throw new DomainValidationException(nameof(Name), "El nombre es obligatorio.");
        }

        if (trimmed.Length > SpaceCategoryLimits.NameMaxLength)
        {
            throw new DomainValidationException(nameof(Name),
                $"El nombre no puede superar {SpaceCategoryLimits.NameMaxLength} caracteres.");
        }

        if (weight < SpaceCategoryLimits.MinWeight || weight > SpaceCategoryLimits.MaxWeight)
        {
            throw new DomainValidationException(nameof(Weight),
                $"El peso va de {SpaceCategoryLimits.MinWeight} a {SpaceCategoryLimits.MaxWeight}.");
        }

        Name = trimmed;
        Weight = weight;
        UpdatedAt = now;
    }
}

/// <summary>Las seis categorías por omisión (D-50) y la categoría que le toca a cada tipo, fija en el sistema.</summary>
public static class SpaceCategoryDefaults
{
    private static readonly (string Key, string Name, int Weight)[] Table =
    [
        (SpaceCategoryKeys.Access, "Acceso", 1),
        (SpaceCategoryKeys.Circulation, "Circulación", 2),
        (SpaceCategoryKeys.Sector, "Sector", 3),
        (SpaceCategoryKeys.Level, "Nivel", 4),
        (SpaceCategoryKeys.Common, "Común", 5),
        (SpaceCategoryKeys.Unit, "Unidad", 6)
    ];

    public static (string Name, int Weight) Initial(string key)
    {
        foreach (var (candidate, name, weight) in Table)
        {
            if (candidate == key)
            {
                return (name, weight);
            }
        }

        throw new ArgumentOutOfRangeException(nameof(key));
    }

    /// <summary>Clave de la categoría por omisión de un tipo de espacio. La raíz no tiene categoría.</summary>
    public static string KeyOf(SpaceType type) => type switch
    {
        SpaceType.Building or SpaceType.Lot or SpaceType.CarPark or SpaceType.Zone => SpaceCategoryKeys.Sector,
        SpaceType.Floor => SpaceCategoryKeys.Level,
        SpaceType.CommonArea => SpaceCategoryKeys.Common,
        SpaceType.Unit or SpaceType.Parking => SpaceCategoryKeys.Unit,
        _ => throw new ArgumentOutOfRangeException(nameof(type), "La raíz de la propiedad no tiene categoría.")
    };

    public static string KeyOf(AccessPointType type) =>
        type == AccessPointType.Elevator ? SpaceCategoryKeys.Circulation : SpaceCategoryKeys.Access;
}

/// <summary>Posición de un elemento dentro de su categoría y clave de orden entre hermanos (D-50).</summary>
public static class TreeOrder
{
    /// <summary>Peso de la raíz: va siempre primera.</summary>
    public const int RootWeight = 0;

    /// <summary>Un elemento sin posición va después de los que tienen.</summary>
    public const int NoPosition = SpaceCategoryLimits.MaxPosition + 1;

    /// <summary>Valida una posición opcional de 1 a 99.</summary>
    internal static int? CheckPosition(int? position)
    {
        if (position is { } value && (value < SpaceCategoryLimits.MinPosition || value > SpaceCategoryLimits.MaxPosition))
        {
            throw new DomainValidationException("Position",
                $"La posición va de {SpaceCategoryLimits.MinPosition} a {SpaceCategoryLimits.MaxPosition}.");
        }

        return position;
    }
}
