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
