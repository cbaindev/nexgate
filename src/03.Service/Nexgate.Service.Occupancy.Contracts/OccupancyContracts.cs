namespace Nexgate.Service.Occupancy.Contracts;

/// <summary>
/// Sujeto: la representación local de alguien en un sitio (docs/02). La tabla de sujetos no guarda datos personales: la
/// persona vive en el padrón de People y aquí llega solo su resumen. <see cref="Alias"/> es el alias elegido o, sin él,
/// "Apellidos, Nombres". <see cref="RecordComplete"/> es falso para los sujetos anteriores al padrón, sin persona.
/// Nada de esto se registra en logs.
/// </summary>
public sealed record SubjectDto(Guid Id, Guid SiteId, string Kind, string Alias, string? CustomAlias, SubjectPersonDto? Person, bool RecordComplete);

/// <summary>Resumen de la persona de un sujeto: lo que identifica a alguien en la puerta.</summary>
public sealed record SubjectPersonDto(string LastNames, string FirstNames, string DocumentType, string IssuingCountry, string DocumentNumber);

/// <summary>Referencia a un sujeto para otros módulos: sin alias ni persona.</summary>
public sealed record SubjectReference(Guid Id, Guid SiteId);

/// <summary>Domicilio de la ficha de la persona de un sujeto (mismos campos que el padrón de People).</summary>
public sealed record SubjectAddressInput(
    string? Street,
    string? Number,
    string? Floor,
    string? Apartment,
    string? City,
    string? Province,
    string? PostalCode,
    string? Country);

/// <summary>Ficha de la persona de un sujeto (mismos campos que el padrón de People). Datos personales: nunca a logs.</summary>
public sealed record SubjectPersonInput(
    string? DocumentType,
    string? IssuingCountry,
    string? DocumentNumber,
    string? LastNames,
    string? FirstNames,
    DateOnly? BirthDate,
    string? Sex,
    string? Nationality,
    string? Phone,
    string? Email,
    SubjectAddressInput? Address);

/// <summary>Valores públicos del tipo de sujeto.</summary>
public static class SubjectKindNames
{
    public const string Person = "person";
    public const string Anonymous = "anonymous";

    public static readonly IReadOnlyList<string> All = [Person, Anonymous];
}

public static class SubjectLimits
{
    public const int AliasMaxLength = 100;
}

/// <summary>Códigos de error estables del módulo.</summary>
public static class OccupancyErrorCodes
{
    public const string SubjectInUse = "subject_in_use";
    public const string PersonAlreadyInSite = "person_already_in_site";
}

public enum OccupancyErrorKind
{
    Validation,
    NotFound,
    Conflict
}

/// <summary>Error esperado. En validación, <see cref="Fields"/> tiene cada campo inválido con su mensaje, sin el valor.</summary>
public sealed record OccupancyError(OccupancyErrorKind Kind, string? Field = null, string? Message = null, string? Code = null)
{
    public IReadOnlyDictionary<string, string>? Fields { get; init; }
}

/// <summary>Resultado de un caso de uso: un valor o un error esperado.</summary>
public sealed record OccupancyResult<T>(T? Value, OccupancyError? Error)
{
    public static OccupancyResult<T> Ok(T value) => new(value, null);

    public static OccupancyResult<T> Fail(OccupancyError error) => new(default, error);

    public static OccupancyResult<T> NotFound() => new(default, new OccupancyError(OccupancyErrorKind.NotFound));
}

/// <summary>Alta de un sujeto: alias opcional y la ficha completa de su persona.</summary>
public sealed record SubjectInput(string? Alias, SubjectPersonInput? Person);

/// <summary>Sujetos de los sitios de la organización activa.</summary>
public interface ISubjectService
{
    /// <summary>
    /// Sujetos del sitio ordenados por apellidos y nombres de su persona (los sin ficha, por alias, al final); NotFound si
    /// el sitio no existe en la organización activa.
    /// </summary>
    Task<OccupancyResult<IReadOnlyList<SubjectDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken);

    Task<OccupancyResult<SubjectDto>> GetAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>
    /// Registra el sujeto y su persona en el padrón: reutiliza la persona si el documento ya existe (y actualiza su
    /// ficha) y responde Conflict si esa persona ya tiene un sujeto en el sitio. Sin la persona válida no crea nada.
    /// </summary>
    Task<OccupancyResult<SubjectDto>> CreateAsync(Guid siteId, SubjectInput input, Guid createdBy, CancellationToken cancellationToken);

    /// <summary>Cambia el alias; vacío o nulo vuelve a mostrar "Apellidos, Nombres".</summary>
    Task<OccupancyResult<SubjectDto>> UpdateAsync(Guid id, string? alias, CancellationToken cancellationToken);

    Task<OccupancyResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken);
}

/// <summary>Sujetos de la organización activa para otros módulos (pasa por RLS: un sujeto ajeno no existe).</summary>
public interface ISubjectDirectory
{
    Task<SubjectReference?> GetSubjectAsync(Guid subjectId, CancellationToken cancellationToken);
}

/// <summary>
/// Uso de un sujeto por otro módulo (credenciales, otorgamientos). Cada módulo que referencia sujetos lo implementa;
/// Occupancy no elimina un sujeto que alguno usa.
/// </summary>
public interface ISubjectUsage
{
    Task<bool> IsUsedAsync(Guid subjectId, CancellationToken cancellationToken);
}

// --- Ocupaciones (add-occupancy-model, D-42, D-45 y D-47). En el código es "Unit"; en la interfaz, "Ocupación". ---

/// <summary>Valores públicos del rol de un integrante.</summary>
public static class MembershipRoleNames
{
    public const string Holder = "holder";
    public const string CoHolder = "co_holder";
    public const string Member = "member";

    public static readonly IReadOnlyList<string> All = [Holder, CoHolder, Member];
}

/// <summary>Códigos de error estables de los grupos.</summary>
public static class UnitErrorCodes
{
    public const string MembershipConflict = "membership_conflict";
    public const string CoHolderTaken = "co_holder_taken";
    public const string HolderRequired = "holder_required";
    public const string OccupancyConflict = "occupancy_conflict";
    public const string UnitInUse = "unit_in_use";
}

public sealed record UnitMemberDto(Guid Id, Guid SubjectId, string Role, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

public sealed record UnitOccupancyDto(Guid Id, Guid SpaceId, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

public sealed record UnitDelegationDto(Guid Id, Guid SubjectId, Guid GrantedBy, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil,
    DateTimeOffset? RevokedAt, bool InForce);

/// <summary>
/// Una ocupación con todo lo suyo: integrantes, espacios ocupados y delegaciones. No tiene nombre ni tipo (D-47): se la
/// reconoce por sus espacios y su titular.
/// </summary>
public sealed record UnitDto(
    Guid Id,
    Guid SiteId,
    Guid HolderSubjectId,
    IReadOnlyList<UnitMemberDto> Members,
    IReadOnlyList<UnitOccupancyDto> Occupancies,
    IReadOnlyList<UnitDelegationDto> Delegations);

/// <summary>
/// Quién gestiona y quién ve todo el grupo en este momento (D-42): gestionan el titular, el co-titular y los delegados
/// vigentes; ven los permisos de todo el grupo solo el titular y el co-titular.
/// </summary>
public sealed record UnitManagersDto(IReadOnlyList<Guid> Managers, IReadOnlyList<Guid> FullViewers);

/// <summary>Una ocupación de un sujeto, para su ficha: su rol, el titular y los espacios que ocupa.</summary>
public sealed record SubjectUnitDto(Guid UnitId, string Role, Guid HolderSubjectId, IReadOnlyList<Guid> SpaceIds);

/// <summary>Alta de una ocupación en un espacio, con su titular y la vigencia del espacio ocupado (D-47).</summary>
public sealed record UnitInput(Guid HolderSubjectId, Guid SpaceId, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

public sealed record MemberInput(Guid SubjectId, string? Role, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

public sealed record OccupancyInput(Guid SpaceId, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

public sealed record DelegationInput(Guid SubjectId, Guid GrantedBy, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

/// <summary>Grupos de las propiedades de la organización activa.</summary>
public interface IUnitService
{
    Task<OccupancyResult<IReadOnlyList<UnitDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> GetAsync(Guid id, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> CreateAsync(Guid siteId, UnitInput input, CancellationToken cancellationToken);

    /// <summary>
    /// Solo sin integrantes aparte del titular, sin espacios ni delegaciones. Queda para las ocupaciones sin espacio de
    /// antes de D-47: las demás se eliminan quitándoles el último espacio.
    /// </summary>
    Task<OccupancyResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> AddMemberAsync(Guid id, MemberInput input, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> ChangeRoleAsync(Guid id, Guid membershipId, string? role, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> TransferHolderAsync(Guid id, Guid membershipId, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> RemoveMemberAsync(Guid id, Guid membershipId, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> OccupyAsync(Guid id, OccupancyInput input, CancellationToken cancellationToken);

    /// <summary>
    /// Deja un espacio. Si es el último, elimina la ocupación con sus integrantes y delegaciones (Value nulo), salvo que
    /// esté en uso (Conflict unit_in_use).
    /// </summary>
    Task<OccupancyResult<UnitDto?>> VacateAsync(Guid id, Guid occupancyId, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> DelegateAsync(Guid id, DelegationInput input, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitDto>> RevokeDelegationAsync(Guid id, Guid delegationId, CancellationToken cancellationToken);

    Task<OccupancyResult<UnitManagersDto>> ManagersAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Grupos de un sujeto con su rol en cada uno.</summary>
    Task<IReadOnlyList<SubjectUnitDto>> UnitsOfSubjectAsync(Guid subjectId, CancellationToken cancellationToken);

    /// <summary>Vuelve a avisar a los demás módulos lo que da cada grupo de la organización activa (reparación, idempotente).</summary>
    Task<int> RepublishAccessAsync(CancellationToken cancellationToken);
}

/// <summary>Un integrante por un espacio ocupado, con la intersección de las vigencias.</summary>
public sealed record GroupAccess(Guid SubjectId, Guid SpaceId, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

/// <summary>
/// Quien reacciona a lo que da un grupo (Access mantiene con él los otorgamientos de origen <c>occupancy</c>). Occupancy
/// llama a todas las implementaciones registradas después de cada cambio de integrantes u ocupaciones, con el conjunto
/// completo: la implementación tiene que ser idempotente.
/// </summary>
public interface IGroupAccessListener
{
    Task GroupAccessChangedAsync(Guid siteId, Guid unitId, IReadOnlyList<GroupAccess> access, CancellationToken cancellationToken);
}

// --- Reservas de espacios comunes (add-common-space-reservations, D-43 y D-44). ---

public static class ReservationStatusNames
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
    public const string Cancelled = "cancelled";
}

public static class ReservationLimits
{
    public const int NoteMaxLength = 300;
}

/// <summary>Códigos de error estables de las reservas.</summary>
public static class ReservationErrorCodes
{
    public const string Overlap = "reservation_overlap";
    public const string State = "reservation_state";
    public const string GuestConflict = "reservation_guest_conflict";

    /// <summary>La persona no integra ninguna ocupación vigente de la propiedad.</summary>
    public const string RequesterWithoutUnit = "requester_without_unit";

    /// <summary>La persona integra varias ocupaciones y no se indicó una de ellas.</summary>
    public const string UnitRequired = "unit_required";
}

public sealed record ReservationDto(
    Guid Id,
    Guid SiteId,
    Guid SpaceId,
    Guid UnitId,
    Guid RequestedBy,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string Status,
    Guid? DecidedBy,
    DateTimeOffset? DecidedAt,
    string? DecisionNote,
    IReadOnlyList<Guid> GuestSubjectIds);

/// <summary>
/// Pedido de reserva por persona (D-46): la ocupación sale de la persona y solo se indica si integra varias. La franja
/// se calcula en la hora de la propiedad desde el día, la hora de inicio (solo por horas) y la cantidad de horas o días.
/// </summary>
public sealed record ReservationInput(Guid SpaceId, Guid RequestedBy, Guid? UnitId, DateOnly Date, int? StartHour, int Quantity);

/// <summary>Reservas de los espacios comunes que la requieren, en las propiedades de la organización activa.</summary>
public interface IReservationService
{
    /// <summary>Reservas de la propiedad que se cruzan con [from, to), opcionalmente de un espacio, por inicio.</summary>
    Task<OccupancyResult<IReadOnlyList<ReservationDto>>> ListAsync(Guid siteId, Guid? spaceId, DateTimeOffset? from, DateTimeOffset? to,
        CancellationToken cancellationToken);

    Task<OccupancyResult<ReservationDto>> GetAsync(Guid id, CancellationToken cancellationToken);

    Task<OccupancyResult<ReservationDto>> RequestAsync(Guid siteId, ReservationInput input, CancellationToken cancellationToken);

    /// <summary>Solo pendiente y sin pisarse con otra aprobada del mismo espacio (409 reservation_overlap).</summary>
    Task<OccupancyResult<ReservationDto>> ApproveAsync(Guid id, Guid decidedBy, CancellationToken cancellationToken);

    Task<OccupancyResult<ReservationDto>> RejectAsync(Guid id, Guid decidedBy, string? note, CancellationToken cancellationToken);

    Task<OccupancyResult<ReservationDto>> CancelAsync(Guid id, Guid decidedBy, CancellationToken cancellationToken);

    Task<OccupancyResult<ReservationDto>> AddGuestAsync(Guid id, Guid subjectId, CancellationToken cancellationToken);

    Task<OccupancyResult<ReservationDto>> RemoveGuestAsync(Guid id, Guid subjectId, CancellationToken cancellationToken);

    /// <summary>Vuelve a avisar el acceso de las reservas aprobadas que no terminaron (reparación, idempotente).</summary>
    Task<int> RepublishAccessAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Quien reacciona al acceso que da una reserva (Access mantiene con él los otorgamientos de origen <c>reservation</c>).
/// Recibe el conjunto completo: en una reserva aprobada, los autorizados y, con alcance everyone, los integrantes del
/// grupo; en cualquier otro estado, vacío. La implementación tiene que ser idempotente.
/// </summary>
public interface IReservationAccessListener
{
    Task ReservationAccessChangedAsync(Guid siteId, Guid reservationId, Guid spaceId, IReadOnlyList<Guid> subjectIds,
        DateTimeOffset from, DateTimeOffset until, CancellationToken cancellationToken);
}

/// <summary>Grupos de la organización activa para otros módulos (pasa por RLS).</summary>
public interface IUnitDirectory
{
    /// <summary>Si el sujeto integra algún grupo (con vigencia actual).</summary>
    Task<bool> IsMemberOfAnyUnitAsync(Guid subjectId, CancellationToken cancellationToken);

    /// <summary>Sujetos que integran algún grupo de la propiedad (con vigencia actual).</summary>
    Task<IReadOnlySet<Guid>> MemberSubjectIdsAsync(Guid siteId, CancellationToken cancellationToken);
}
