using System.ComponentModel.DataAnnotations;
using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Api.Rest.Models.Access;

// Solicitudes de las reservas de espacios comunes (add-common-space-reservations).

/// <summary>Pedido de reserva: un integrante vigente del grupo pide el espacio para una franja.</summary>
public sealed record CreateReservationRequest(
    [Required(ErrorMessage = "El espacio es obligatorio")]
    Guid? SpaceId,
    [Required(ErrorMessage = "La ocupación es obligatoria")]
    Guid? UnitId,
    [Required(ErrorMessage = "Quién pide la reserva es obligatorio")]
    Guid? RequestedBy,
    [Required(ErrorMessage = "El inicio es obligatorio")]
    DateTimeOffset? StartsAt,
    [Required(ErrorMessage = "El fin es obligatorio")]
    DateTimeOffset? EndsAt);

/// <summary>Rechazo de una reserva, con una nota opcional para quien la pidió.</summary>
public sealed record RejectReservationRequest(
    [StringLength(ReservationLimits.NoteMaxLength, ErrorMessage = "La nota no puede superar 300 caracteres")]
    string? Note);

/// <summary>Un autorizado de la reserva: una persona del padrón de la propiedad.</summary>
public sealed record AddReservationGuestRequest(
    [Required(ErrorMessage = "La persona es obligatoria")]
    Guid? SubjectId);
