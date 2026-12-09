namespace Nexgate.Domain.Spaces;

/// <summary>
/// Peso de un elemento del árbol de la propiedad (D-49): entre hermanos, espacios y puntos de acceso, aparece primero el
/// de menor peso y, a igual peso, por nombre. La raíz tiene siempre 0; todo otro elemento, de 1 a 99. El tipo solo da el
/// peso inicial: la tabla es fija en el sistema.
/// </summary>
public static class SortWeights
{
    public const int Root = 0;

    public const int Min = 1;

    public const int Max = 99;

    public static int Default(SpaceType type) => type switch
    {
        SpaceType.Site => Root,
        SpaceType.Building or SpaceType.Lot => 3,
        SpaceType.Floor or SpaceType.Parking => 4,
        SpaceType.Unit or SpaceType.CommonArea => 5,
        _ => 6
    };

    public static int Default(AccessPointType type) => type == AccessPointType.Elevator ? 2 : 1;

    /// <summary>El peso pedido o, si no viene, <paramref name="fallback"/>; valida el rango de un elemento que no es la raíz.</summary>
    internal static int Resolve(int? weight, int fallback)
    {
        var value = weight ?? fallback;
        if (value < Min || value > Max)
        {
            throw new DomainValidationException("Weight", $"El peso va de {Min} a {Max}.");
        }

        return value;
    }
}
