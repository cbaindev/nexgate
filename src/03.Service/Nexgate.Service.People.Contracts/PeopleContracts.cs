namespace Nexgate.Service.People.Contracts;

/// <summary>Valores públicos del tipo de documento.</summary>
public static class DocumentTypeNames
{
    public const string Dni = "dni";
    public const string Passport = "passport";
    public const string ForeignId = "foreign_id";

    public static readonly IReadOnlyList<string> All = [Dni, Passport, ForeignId];
}

/// <summary>Valores públicos del sexo, como en el DNI (Ley 26.743).</summary>
public static class SexNames
{
    public const string Female = "F";
    public const string Male = "M";
    public const string Unspecified = "X";

    public static readonly IReadOnlyList<string> All = [Female, Male, Unspecified];
}

/// <summary>Límites de los campos de la ficha. La SPA usa los mismos.</summary>
public static class PersonLimits
{
    public const int NameMaxLength = 100;
    public const int StreetMaxLength = 100;
    public const int StreetNumberMaxLength = 20;
    public const int FloorMaxLength = 10;
    public const int ApartmentMaxLength = 10;
    public const int CityMaxLength = 100;
    public const int ProvinceMaxLength = 100;
    public const int PostalCodeMaxLength = 10;
    public const int PhoneMinLength = 6;
    public const int PhoneMaxLength = 20;
    public const int EmailMaxLength = 254;
    public const int DniMinDigits = 7;
    public const int DniMaxDigits = 8;
    public const int OtherDocumentMinLength = 4;
    public const int OtherDocumentMaxLength = 20;
}

/// <summary>Domicilio de la ficha. Todo es obligatorio salvo piso, departamento y código postal.</summary>
public sealed record AddressDto(
    string? Street,
    string? Number,
    string? Floor,
    string? Apartment,
    string? City,
    string? Province,
    string? PostalCode,
    string? Country);

/// <summary>
/// Ficha completa de una persona del padrón (datos personales: nunca van a logs ni trazas). Los países son códigos ISO
/// 3166-1 alfa-2.
/// </summary>
public sealed record PersonRecordDto(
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
    AddressDto? Address);

/// <summary>Lo que identifica a una persona en la puerta: nombre y documento, sin contacto ni domicilio.</summary>
public sealed record PersonSummaryDto(string LastNames, string FirstNames, string DocumentType, string IssuingCountry, string DocumentNumber);

/// <summary>Clave de búsqueda de una persona: tipo, país emisor y número de documento.</summary>
public sealed record DocumentKeyDto(string? DocumentType, string? IssuingCountry, string? DocumentNumber);

/// <summary>Códigos de error estables del módulo.</summary>
public static class PeopleErrorCodes
{
    /// <summary>La persona ya tiene un sujeto en el sitio.</summary>
    public const string PersonAlreadyInSite = "person_already_in_site";

    /// <summary>El documento corregido es la clave de otra persona.</summary>
    public const string DocumentInUse = "person_document_in_use";
}

public enum PeopleErrorKind
{
    Validation,
    NotFound,
    Conflict
}

/// <summary>Error esperado. En validación, <see cref="Fields"/> tiene cada campo inválido con su mensaje (sin el valor).</summary>
public sealed record PeopleError(
    PeopleErrorKind Kind,
    IReadOnlyDictionary<string, string>? Fields = null,
    string? Message = null,
    string? Code = null);

public sealed record PeopleResult<T>(T? Value, PeopleError? Error)
{
    public static PeopleResult<T> Ok(T value) => new(value, null);

    public static PeopleResult<T> Fail(PeopleError error) => new(default, error);

    public static PeopleResult<T> NotFound() => new(default, new PeopleError(PeopleErrorKind.NotFound));
}

/// <summary>Documento (ya normalizado por el padrón) de la persona vinculada a un sujeto.</summary>
public sealed record SubjectDocument(Guid SubjectId, Guid SiteId, string DocumentType, string IssuingCountry, string DocumentNumber);

/// <summary>
/// Quien necesita saber qué documento tiene cada sujeto (Access mantiene con él el método de ingreso "documento", D-40).
/// El padrón llama a todas las implementaciones registradas con la organización activa, después de guardar. El documento
/// viaja solo en memoria y nunca se registra en logs.
/// </summary>
public interface ISubjectDocumentListener
{
    /// <summary>El sujeto quedó vinculado a una persona, o el documento de su persona cambió.</summary>
    Task DocumentSetAsync(SubjectDocument document, CancellationToken cancellationToken);

    /// <summary>El sujeto dejó de estar vinculado (se desvinculó o se eliminó).</summary>
    Task DocumentRemovedAsync(Guid subjectId, CancellationToken cancellationToken);
}

/// <summary>
/// Padrón global de personas (D-36). La ficha es una sola para toda la plataforma; una organización la ve solo a través
/// de los sujetos que vinculó a ella (el vínculo pasa por RLS). Cada lectura completa, búsqueda, alta y corrección se
/// audita con el usuario y la organización activos.
/// </summary>
public interface IPersonRegistry
{
    /// <summary>
    /// Guarda la ficha de un sujeto: si el sujeto ya tiene persona, la corrige (409 si el documento pasa a ser el de otra
    /// persona); si no, busca la persona por documento o la crea, actualiza su ficha con lo enviado y la vincula (409 si
    /// esa persona ya tiene otro sujeto en el sitio). Devuelve el resumen de la persona.
    /// </summary>
    Task<PeopleResult<PersonSummaryDto>> SaveForSubjectAsync(Guid subjectId, Guid siteId, PersonRecordDto record, CancellationToken cancellationToken);

    /// <summary>Valida una ficha sin guardarla. Sirve para rechazar un alta antes de crear el sujeto.</summary>
    PeopleResult<bool> Validate(PersonRecordDto record);

    /// <summary>Ficha completa de la persona del sujeto, auditada; null si el sujeto no tiene persona en la organización activa.</summary>
    Task<PersonRecordDto?> ReadAsync(Guid subjectId, CancellationToken cancellationToken);

    /// <summary>Busca por documento en todo el padrón, auditado. NotFound si no existe.</summary>
    Task<PeopleResult<PersonRecordDto>> LookupAsync(DocumentKeyDto key, CancellationToken cancellationToken);

    /// <summary>Resúmenes de las personas de los sujetos de la organización activa; los sujetos sin persona no aparecen.</summary>
    Task<IReadOnlyDictionary<Guid, PersonSummaryDto>> SummariesAsync(IReadOnlyCollection<Guid> subjectIds, CancellationToken cancellationToken);

    /// <summary>Borra el vínculo del sujeto. La persona queda en el padrón.</summary>
    Task UnlinkAsync(Guid subjectId, CancellationToken cancellationToken);

    /// <summary>
    /// Documentos de todos los sujetos vinculados de la organización activa, para reparar lo que mantienen otros módulos
    /// (tareas del host). No se audita como lectura de fichas: no devuelve la ficha.
    /// </summary>
    Task<IReadOnlyList<SubjectDocument>> DocumentsAsync(CancellationToken cancellationToken);
}
