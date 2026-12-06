using Microsoft.AspNetCore.Mvc;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Api.Rest.Models.Access;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Identity.Contracts;
using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Api.Rest.Controllers.Access;

/// <summary>
/// Reservas de espacios comunes (add-common-space-reservations, D-43 y D-44): las pide un integrante de una ocupación y las
/// aprueba el administrador; solo una reserva aprobada da acceso al espacio, durante su franja. Con el alcance de
/// accesos: la propiedad entera.
/// </summary>
[Tags("Reservations")]
[Route(Prefix)]
public sealed class ReservationsController(IReservationService reservations, ICurrentPermissions permissions, RequestContext context)
    : ApiControllerBase
{
    private readonly AccessScope scope = new(permissions);

    [HttpGet("sites/{siteId:guid}/reservations")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("listReservations")]
    [EndpointSummary("Listar las reservas de una propiedad")]
    [EndpointDescription("Opcionalmente, solo las de un espacio y las que se cruzan con [from, to). Ordenadas por inicio.")]
    [ProducesResponseType<List<ReservationDto>>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> List(Guid siteId, [FromQuery] Guid? spaceId, [FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to,
        CancellationToken ct) =>
        scope.CanRead(siteId)
            ? AccessResults.ToHttp(await reservations.ListAsync(siteId, spaceId, from, to, ct), list => Results.Ok(list))
            : NotFoundProblem();

    [HttpPost("sites/{siteId:guid}/reservations")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("createReservation")]
    [EndpointSummary("Pedir una reserva")]
    [EndpointDescription("Para un espacio común que requiere reserva, a nombre de una persona de la propiedad (D-46). La ocupación " +
        "sale de la persona: si integra varias, hay que indicar una (400 unit_required); si ninguna, 400 requester_without_unit. " +
        "El sistema calcula la franja en la hora de la propiedad desde el día, la hora de inicio (por horas) y la cantidad, dentro " +
        "del máximo y del horario del espacio. Queda pendiente hasta que el administrador la apruebe.")]
    [ProducesResponseType<ReservationDto>(StatusCodes.Status201Created)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Create(Guid siteId, CreateReservationRequest request, CancellationToken ct) =>
        scope.DenyManage(siteId) ?? AccessResults.ToHttp(
            await reservations.RequestAsync(siteId, new ReservationInput(request.SpaceId!.Value, request.RequestedBy!.Value, request.UnitId,
                request.Date!.Value, request.StartHour, request.Quantity!.Value), ct),
            reservation => Results.Created($"/api/v1/reservations/{reservation.Id}", reservation));

    [HttpGet("reservations/{id:guid}")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("getReservation")]
    [EndpointSummary("Obtener una reserva")]
    [ProducesResponseType<ReservationDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Get(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is { } reservation ? Results.Ok(reservation) : NotFoundProblem();

    [HttpPost("reservations/{id:guid}/approval")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("approveReservation")]
    [EndpointSummary("Aprobar una reserva")]
    [EndpointDescription("Solo una pendiente (409 reservation_state) que no se pise con otra aprobada del mismo espacio (409 " +
        "reservation_overlap). Desde ese momento, sus autorizados tienen acceso al espacio durante la franja.")]
    [ProducesResponseType<ReservationDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> Approve(Guid id, CancellationToken ct) =>
        ManageAsync(id, () => reservations.ApproveAsync(id, context.UserId!.Value, ct), ct);

    [HttpPost("reservations/{id:guid}/rejection")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("rejectReservation")]
    [EndpointSummary("Rechazar una reserva")]
    [EndpointDescription("Solo una pendiente, con una nota opcional.")]
    [ProducesResponseType<ReservationDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> Reject(Guid id, RejectReservationRequest request, CancellationToken ct) =>
        ManageAsync(id, () => reservations.RejectAsync(id, context.UserId!.Value, request.Note, ct), ct);

    [HttpPost("reservations/{id:guid}/cancellation")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("cancelReservation")]
    [EndpointSummary("Cancelar una reserva")]
    [EndpointDescription("Una pendiente o aprobada. Si estaba aprobada, sus autorizados pierden el acceso.")]
    [ProducesResponseType<ReservationDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> Cancel(Guid id, CancellationToken ct) =>
        ManageAsync(id, () => reservations.CancelAsync(id, context.UserId!.Value, ct), ct);

    [HttpPost("reservations/{id:guid}/guests")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("addReservationGuest")]
    [EndpointSummary("Sumar un autorizado")]
    [EndpointDescription("Una persona del padrón de la propiedad. Con la reserva aprobada, entra al espacio durante la franja.")]
    [ProducesResponseType<ReservationDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> AddGuest(Guid id, AddReservationGuestRequest request, CancellationToken ct) =>
        ManageAsync(id, () => reservations.AddGuestAsync(id, request.SubjectId!.Value, ct), ct);

    [HttpDelete("reservations/{id:guid}/guests/{subjectId:guid}")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("removeReservationGuest")]
    [EndpointSummary("Quitar un autorizado")]
    [ProducesResponseType<ReservationDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> RemoveGuest(Guid id, Guid subjectId, CancellationToken ct) =>
        ManageAsync(id, () => reservations.RemoveGuestAsync(id, subjectId, ct), ct);

    private async Task<ReservationDto?> VisibleAsync(Guid id, CancellationToken ct) =>
        (await reservations.GetAsync(id, ct)).Value is { } reservation && scope.CanRead(reservation.SiteId) ? reservation : null;

    private async Task<IResult> ManageAsync(Guid id, Func<Task<OccupancyResult<ReservationDto>>> change, CancellationToken ct) =>
        await VisibleAsync(id, ct) is not { } reservation
            ? NotFoundProblem()
            : scope.DenyManage(reservation.SiteId) ?? AccessResults.ToHttp(await change(), Results.Ok);
}
