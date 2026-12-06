using System.ComponentModel.DataAnnotations;
using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Api.Rest.Models.Access;

// Solicitudes de las reservas de espacios comunes (add-common-space-reservations).

/// <summary>
/// Pedido de reserva por persona (D-46). La ocupación sale de la persona y solo se indica si integra varias. El día va en
/// la hora de la propiedad; la hora de inicio (de 0 a 23), solo por horas; la cantidad son horas o días según el espacio.
/// </summary>
public sealed record CreateReservationRequest(
    [Required(ErrorMessage = "El espacio es obligatorio")]
    Guid? SpaceId,
    [Required(ErrorMessage = "La persona es obligatoria")]
    Guid? RequestedBy,
    Guid? UnitId,
    [Required(ErrorMessage = "El día es obligatorio")]
    DateOnly? Date,
    [Range(0, 23, ErrorMessage = "La hora de inicio va de 0 a 23")]
    int? StartHour,
    [Required(ErrorMessage = "La cantidad es obligatoria")]
    [Range(1, 30, ErrorMessage = "La cantidad va de 1 a 30")]
    int? Quantity);

/// <summary>Rechazo de una reserva, con una nota opcional para quien la pidió.</summary>
public sealed record RejectReservationRequest(
    [StringLength(ReservationLimits.NoteMaxLength, ErrorMessage = "La nota no puede superar 300 caracteres")]
    string? Note);

/// <summary>Un autorizado de la reserva: una persona del padrón de la propiedad.</summary>
public sealed record AddReservationGuestRequest(
    [Required(ErrorMessage = "La persona es obligatoria")]
    Guid? SubjectId);
