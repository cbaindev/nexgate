namespace Nexgate.Service.Spaces.Contracts;

/// <summary>
/// Espacio tal como lo ven la API y los demás módulos. No contiene datos personales. <see cref="AncestorIds"/> son los
/// identificadores desde la raíz hasta el padre (vacío en la raíz).
/// </summary>
public sealed record SpaceDto(
    Guid Id,
    Guid SiteId,
    Guid? ParentId,
    string Type,
    string Name,
    bool IsCommon,
    int Depth,
    IReadOnlyList<Guid> AncestorIds,
    bool ReservationRequired = false,
    string? ReservationScope = null,
    string? ReservationUnit = null,
    int? ReservationMax = null,
    TimeOnly? ReservationOpensAt = null,
    TimeOnly? ReservationClosesAt = null,
    int Weight = 0)
{
    /// <summary>Camino desde la raíz hasta este espacio inclusive.</summary>
    public IEnumerable<Guid> PathIds() => AncestorIds.Append(Id);
}

/// <summary>Punto de acceso tal como lo ven la API y los demás módulos.</summary>
public sealed record AccessPointDto(
    Guid Id,
    Guid SiteId,
    string Name,
    string Type,
    Guid ToSpaceId,
    Guid? FromSpaceId,
    string FailMode,
    int Weight = 1);

/// <summary>Un punto de acceso del camino a un destino, con la profundidad del espacio al que da acceso.</summary>
public sealed record AccessPathEntryDto(
    Guid Id,
    Guid SiteId,
    string Name,
    string Type,
    Guid ToSpaceId,
    Guid? FromSpaceId,
    string FailMode,
    int ToSpaceDepth);

/// <summary>Valores públicos del tipo de espacio. <see cref="Site"/> es solo para la raíz del árbol.</summary>
public static class SpaceTypeNames
{
    public const string Site = "site";
    public const string Building = "building";
    public const string Floor = "floor";
    public const string Unit = "unit";
    public const string CommonArea = "common_area";
    public const string Parking = "parking";
    public const string Lot = "lot";
    public const string Zone = "zone";

    public static readonly IReadOnlyList<string> All = [Site, Building, Floor, Unit, CommonArea, Parking, Lot, Zone];
}

/// <summary>Valores públicos del tipo de punto de acceso.</summary>
public static class AccessPointTypeNames
{
    public const string Door = "door";
    public const string Gate = "gate";
    public const string Barrier = "barrier";
    public const string Turnstile = "turnstile";
    public const string Elevator = "elevator";

    public static readonly IReadOnlyList<string> All = [Door, Gate, Barrier, Turnstile, Elevator];
}

/// <summary>Modo de fallo de un punto de acceso: se abre sin energía (fail-safe) o queda cerrado (fail-secure).</summary>
public static class FailModeNames
{
    public const string FailSafe = "fail_safe";
    public const string FailSecure = "fail_secure";

    public static readonly IReadOnlyList<string> All = [FailSafe, FailSecure];
}

/// <summary>Límites públicos del módulo (los usa también la validación de entrada de la API).</summary>
public static class SpaceLimits
{
    public const int NameMaxLength = 200;

    /// <summary>Profundidad máxima de un espacio (la raíz tiene profundidad 0).</summary>
    public const int MaxDepth = 10;
}

/// <summary>
/// A quién alcanza la reserva de un espacio común (D-43): solo a los invitados (los integrantes de los grupos entran como
/// siempre) o a todos (nadie entra sin reserva).
/// </summary>
public static class ReservationScopeNames
{
    public const string Guests = "guests";
    public const string Everyone = "everyone";

    public static readonly IReadOnlyList<string> All = [Guests, Everyone];
}

/// <summary>
/// Unidad de las reglas de tiempo de un espacio con reserva (D-46): por horas, con un horario habilitado, o por días
/// enteros.
/// </summary>
public static class ReservationUnitNames
{
    public const string Hours = "hours";
    public const string Days = "days";

    public static readonly IReadOnlyList<string> All = [Hours, Days];
}

/// <summary>Máximo de una reserva según la unidad (D-46).</summary>
public static class ReservationRuleLimits
{
    public const int MaxHours = 24;
    public const int MaxDays = 30;
}

/// <summary>Códigos de error estables del módulo.</summary>
public static class SpacesErrorCodes
{
    public const string SpaceRootManaged = "space_root_managed";
    public const string SpaceNameConflict = "space_name_conflict";
    public const string SpaceHasDependents = "space_has_dependents";
    public const string AccessPointNameConflict = "access_point_name_conflict";
    public const string AccessPointInUse = "access_point_in_use";
}

/// <summary>
/// Espacios y puntos de acceso de la organización activa, para otros módulos. Pasa por RLS: lo ajeno no existe.
/// <see cref="GetAccessPathAsync"/> es la regla de cobertura de D-13: un punto cubre un destino si da acceso al
/// destino o a uno de sus ancestros.
/// </summary>
public interface ISpaceDirectory
{
    Task<SpaceDto?> GetSpaceAsync(Guid spaceId, CancellationToken cancellationToken);

    /// <summary>Los espacios indicados que existen en la organización activa (los demás se omiten).</summary>
    Task<IReadOnlyList<SpaceDto>> GetSpacesAsync(IReadOnlyCollection<Guid> spaceIds, CancellationToken cancellationToken);

    Task<AccessPointDto?> GetAccessPointAsync(Guid accessPointId, CancellationToken cancellationToken);

    /// <summary>Identificadores de todos los espacios de la propiedad, raíz incluida.</summary>
    Task<IReadOnlyList<Guid>> GetSiteSpaceIdsAsync(Guid siteId, CancellationToken cancellationToken);

    /// <summary>
    /// El espacio y todos sus descendientes; null si el espacio no existe. Un otorgamiento a cualquiera de ellos cubre un
    /// punto que da acceso a este espacio.
    /// </summary>
    Task<IReadOnlyList<Guid>?> GetSubtreeIdsAsync(Guid spaceId, CancellationToken cancellationToken);

    /// <summary>Puntos del camino al espacio, desde la raíz; null si el espacio no existe.</summary>
    Task<IReadOnlyList<AccessPathEntryDto>?> GetAccessPathAsync(Guid spaceId, CancellationToken cancellationToken);
}

/// <summary>
/// Uso de un espacio por otro módulo (por ejemplo, como alcance de un rol). Cada módulo que referencia espacios lo
/// implementa y lo registra; Spaces no elimina un espacio que alguno usa. Se evalúa con la organización activa (RLS).
/// </summary>
public interface ISpaceUsage
{
    Task<bool> IsUsedAsync(Guid spaceId, CancellationToken cancellationToken);
}

/// <summary>Uso de un punto de acceso por otro módulo (por ejemplo, como destino de un otorgamiento).</summary>
public interface IAccessPointUsage
{
    Task<bool> IsUsedAsync(Guid accessPointId, CancellationToken cancellationToken);
}
