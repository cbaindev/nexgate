using System.ComponentModel.DataAnnotations;
using Nexgate.Service.Access.Contracts;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.People.Contracts;

namespace Nexgate.Api.Rest.Models.Access;

// Los atributos de validación van sobre los parámetros del constructor: los controllers de ASP.NET Core los leen de ahí en los records.

/// <summary>Alta de un sujeto con la ficha completa de su persona. Sin alias, se muestra "Apellidos, Nombres".</summary>
public sealed record CreateSubjectRequest(
    [StringLength(SubjectLimits.AliasMaxLength, ErrorMessage = "El alias no puede superar 100 caracteres")]
    string? Alias,
    [Required(ErrorMessage = "La ficha de la persona es obligatoria")]
    PersonRecordDto? Person);

/// <summary>Cambio de alias. Vacío o nulo vuelve a mostrar "Apellidos, Nombres".</summary>
public sealed record UpdateSubjectRequest(
    [StringLength(SubjectLimits.AliasMaxLength, ErrorMessage = "El alias no puede superar 100 caracteres")]
    string? Alias);

public sealed record ScheduleWindowRequest(IReadOnlyList<string>? Days, string? From, string? To);

public sealed record ScheduleRequest(
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(AccessLimits.ScheduleNameMaxLength, ErrorMessage = "El nombre no puede superar 100 caracteres")]
    string? Name,
    [Required(ErrorMessage = "Las ventanas son obligatorias")]
    IReadOnlyList<ScheduleWindowRequest>? Windows);

/// <summary>Alta de una credencial. El valor solo existe en esta solicitud: se guarda su HMAC y nunca se devuelve.</summary>
public sealed record CreateCredentialRequest(
    [Required(ErrorMessage = "El sujeto es obligatorio")]
    Guid? SubjectId,
    [Required(ErrorMessage = "El tipo es obligatorio")]
    [AllowedValues(CredentialTypeNames.Rf, CredentialTypeNames.Card, CredentialTypeNames.Pin,
        ErrorMessage = "Tipo de credencial inválido: rf, card o pin (el documento se toma de la ficha de la persona)")]
    string? Type,
    [Required(ErrorMessage = "El valor es obligatorio")]
    [StringLength(AccessLimits.CredentialValueMaxLength, ErrorMessage = "El valor no puede superar 64 caracteres")]
    string? Value,
    DateTimeOffset? ValidFrom,
    DateTimeOffset? ValidUntil);

public sealed record UpdateCredentialRequest(DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

/// <summary>Suspender o volver a habilitar una credencial.</summary>
public sealed record CredentialSuspensionRequest(
    [Required(ErrorMessage = "Falta indicar si queda suspendida")]
    bool? Suspended);

public sealed record CreateGrantRequest(
    [Required(ErrorMessage = "El sujeto es obligatorio")]
    Guid? SubjectId,
    [Required(ErrorMessage = "El tipo de destino es obligatorio")]
    [AllowedValues(GrantTargetTypeNames.Space, GrantTargetTypeNames.AccessPoint, ErrorMessage = "Tipo de destino inválido: space o access_point")]
    string? TargetType,
    [Required(ErrorMessage = "El destino es obligatorio")]
    Guid? TargetId,
    Guid? ScheduleId,
    DateTimeOffset? ValidFrom,
    DateTimeOffset? ValidUntil,
    [Required(ErrorMessage = "El efecto es obligatorio")]
    [AllowedValues(GrantEffectNames.Allow, GrantEffectNames.Deny, ErrorMessage = "Efecto inválido: allow o deny")]
    string? Effect,
    int? MaxUses);

/// <summary>
/// Simulación de una pasada. Los valores (credencial y PIN) solo se usan para calcular su HMAC en esta solicitud. Un
/// documento se presenta escaneado (con su tipo y país) o tipeado (un DNI argentino, que pide el PIN de la persona).
/// </summary>
public sealed record SimulationRequest(
    [Required(ErrorMessage = "El tipo de credencial es obligatorio")]
    [AllowedValues(CredentialTypeNames.Rf, CredentialTypeNames.Card, CredentialTypeNames.Pin, CredentialTypeNames.Document,
        ErrorMessage = "Tipo de credencial inválido: rf, card, pin o document")]
    string? CredentialType,
    [Required(ErrorMessage = "El valor de la credencial es obligatorio")]
    [StringLength(AccessLimits.CredentialValueMaxLength, ErrorMessage = "El valor no puede superar 64 caracteres")]
    string? CredentialValue,
    DateTimeOffset? At,
    [AllowedValues(null, PresentationNames.Scanned, PresentationNames.Typed, ErrorMessage = "Presentación inválida: scanned o typed")]
    string? Presentation = null,
    [StringLength(AccessLimits.CredentialValueMaxLength, ErrorMessage = "El PIN no puede superar 64 caracteres")]
    string? Pin = null,
    [AllowedValues(null, "dni", "passport", "foreign_id", ErrorMessage = "Tipo de documento inválido: dni, passport o foreign_id")]
    string? DocumentType = null,
    [StringLength(2, MinimumLength = 2, ErrorMessage = "El país emisor es un código de dos letras")]
    string? IssuingCountry = null);
