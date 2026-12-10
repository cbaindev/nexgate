using System.ComponentModel.DataAnnotations;
using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Api.Rest.Models.Spaces;

// Los atributos de validación van sobre los parámetros del constructor: los controllers de ASP.NET Core los leen de ahí en los records.

public sealed record CreateSpaceRequest(
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(SpaceLimits.NameMaxLength, ErrorMessage = "El nombre no puede superar 200 caracteres")]
    string? Name,
    [Required(ErrorMessage = "El tipo es obligatorio")]
    [AllowedValues(SpaceTypeNames.Site, SpaceTypeNames.Building, SpaceTypeNames.Floor, SpaceTypeNames.Unit,
        SpaceTypeNames.CommonArea, SpaceTypeNames.CarPark, SpaceTypeNames.Parking, SpaceTypeNames.Lot, SpaceTypeNames.Zone,
        ErrorMessage = "Tipo de espacio inválido: site, building, floor, unit, common_area, car_park, parking, lot o zone")]
    string? Type,
    // Obligatorio (la raíz nace con la propiedad, D-38), pero se verifica en el controller después del alcance: quien no
    // puede gestionar la propiedad entera recibe 403 antes que un 400.
    Guid? ParentId,
    bool? IsCommon,
    /// <summary>Categoría del árbol (D-50). Sin valor, la del tipo al crear y la actual al modificar; la raíz no tiene.</summary>
    Guid? CategoryId,
    /// <summary>Posición de 1 a 99 dentro de la categoría; reemplaza la actual al modificar (sin valor, no tiene).</summary>
    int? Position);

public sealed record UpdateSpaceRequest(
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(SpaceLimits.NameMaxLength, ErrorMessage = "El nombre no puede superar 200 caracteres")]
    string? Name,
    [Required(ErrorMessage = "El tipo es obligatorio")]
    [AllowedValues(SpaceTypeNames.Site, SpaceTypeNames.Building, SpaceTypeNames.Floor, SpaceTypeNames.Unit,
        SpaceTypeNames.CommonArea, SpaceTypeNames.CarPark, SpaceTypeNames.Parking, SpaceTypeNames.Lot, SpaceTypeNames.Zone,
        ErrorMessage = "Tipo de espacio inválido: site, building, floor, unit, common_area, car_park, parking, lot o zone")]
    string? Type,
    bool? IsCommon,
    /// <summary>Categoría del árbol (D-50). Sin valor, la del tipo al crear y la actual al modificar; la raíz no tiene.</summary>
    Guid? CategoryId,
    /// <summary>Posición de 1 a 99 dentro de la categoría; reemplaza la actual al modificar (sin valor, no tiene).</summary>
    int? Position);

/// <summary>
/// Reserva de un espacio común (D-43): si la requiere, a quién alcanza y sus reglas de tiempo (D-46). Con reserva, la
/// unidad y el máximo son obligatorios y, por horas, también el horario (en horas enteras de la propiedad; si el cierre no
/// es posterior a la apertura, pasa la medianoche, y 00:00 a 00:00 es todo el día).
/// </summary>
public sealed record SpaceReservationRequest(
    [Required(ErrorMessage = "Falta indicar si requiere reserva")]
    bool? Required,
    [AllowedValues(null, ReservationScopeNames.Guests, ReservationScopeNames.Everyone, ErrorMessage = "Alcance inválido: guests o everyone")]
    string? Scope,
    [AllowedValues(null, ReservationUnitNames.Hours, ReservationUnitNames.Days, ErrorMessage = "Unidad inválida: hours o days")]
    string? Unit,
    int? MaxQuantity,
    TimeOnly? OpensAt,
    TimeOnly? ClosesAt);

/// <summary>Alta y modificación de un punto de acceso. El modo de fallo es obligatorio y no tiene valor por omisión.</summary>
public sealed record AccessPointRequest(
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(SpaceLimits.NameMaxLength, ErrorMessage = "El nombre no puede superar 200 caracteres")]
    string? Name,
    [Required(ErrorMessage = "El tipo es obligatorio")]
    [AllowedValues(AccessPointTypeNames.Door, AccessPointTypeNames.Gate, AccessPointTypeNames.Barrier,
        AccessPointTypeNames.Turnstile, AccessPointTypeNames.Elevator,
        ErrorMessage = "Tipo de punto de acceso inválido: door, gate, barrier, turnstile o elevator")]
    string? Type,
    [Required(ErrorMessage = "El espacio al que da acceso es obligatorio")]
    Guid? ToSpaceId,
    Guid? FromSpaceId,
    [Required(ErrorMessage = "El modo de fallo es obligatorio")]
    [AllowedValues(FailModeNames.FailSafe, FailModeNames.FailSecure,
        ErrorMessage = "Modo de fallo inválido: fail_safe o fail_secure")]
    string? FailMode,
    /// <summary>Categoría del árbol (D-50). Sin valor, la del tipo al crear y la actual al modificar; la raíz no tiene.</summary>
    Guid? CategoryId,
    /// <summary>Posición de 1 a 99 dentro de la categoría; reemplaza la actual al modificar (sin valor, no tiene).</summary>
    int? Position);

/// <summary>Alta y modificación de una categoría del árbol (D-50).</summary>
public sealed record SpaceCategoryRequest(
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(SpaceCategoryLimits.NameMaxLength, ErrorMessage = "El nombre no puede superar 60 caracteres")]
    string? Name,
    [Required(ErrorMessage = "El peso es obligatorio")]
    [Range(SpaceCategoryLimits.MinWeight, SpaceCategoryLimits.MaxWeight, ErrorMessage = "El peso va de 1 a 99")]
    int? Weight);
