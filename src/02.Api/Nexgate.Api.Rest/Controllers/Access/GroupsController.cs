using Microsoft.AspNetCore.Mvc;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Api.Rest.Models.Access;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Access.Contracts;
using Nexgate.Service.Identity.Contracts;
using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Api.Rest.Controllers.Access;

/// <summary>Un permiso de un integrante del grupo.</summary>
public sealed record GroupGrantDto(Guid SubjectId, GrantDto Grant);

/// <summary>
/// Ocupaciones de una propiedad (add-occupancy-model; en el código "Unit", en la interfaz "Ocupación", D-45): integrantes con su
/// rol, espacios ocupados, delegaciones y los permisos de todo el grupo. Nacen en un espacio y no tienen nombre ni tipo
/// (D-47). Con el alcance de accesos: la propiedad entera.
/// </summary>
[Tags("Groups")]
[Route(Prefix)]
public sealed class GroupsController(IUnitService units, IGrantService grants, ICurrentPermissions permissions) : ApiControllerBase
{
    private readonly AccessScope scope = new(permissions);

    [HttpGet("sites/{siteId:guid}/groups")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("listGroups")]
    [EndpointSummary("Listar las ocupaciones de una propiedad")]
    [EndpointDescription("Cada ocupación con su titular, integrantes, espacios ocupados y delegaciones.")]
    [ProducesResponseType<List<UnitDto>>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> List(Guid siteId, CancellationToken ct) =>
        scope.CanRead(siteId) ? AccessResults.ToHttp(await units.ListAsync(siteId, ct), list => Results.Ok(list)) : NotFoundProblem();

    [HttpPost("sites/{siteId:guid}/groups")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("createGroup")]
    [EndpointSummary("Crear una ocupación en un espacio")]
    [EndpointDescription("Con su titular, una persona de la propiedad, y el primer espacio que ocupa, con vigencia opcional (D-47). " +
        "El espacio tiene que ser de la propiedad y no ser común ni la raíz. La ocupación no tiene nombre ni tipo.")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status201Created)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Create(Guid siteId, CreateGroupRequest request, CancellationToken ct) =>
        scope.DenyManage(siteId) ?? AccessResults.ToHttp(
            await units.CreateAsync(siteId, new UnitInput(request.HolderSubjectId!.Value, request.SpaceId!.Value, request.ValidFrom,
                request.ValidUntil), ct),
            unit => Results.Created($"/api/v1/groups/{unit.Id}", unit));

    [HttpGet("groups/{id:guid}")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("getGroup")]
    [EndpointSummary("Obtener una ocupación")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Get(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is { } unit ? Results.Ok(unit) : NotFoundProblem();

    [HttpDelete("groups/{id:guid}")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("deleteGroup")]
    [EndpointSummary("Eliminar una ocupación")]
    [EndpointDescription("Para las ocupaciones sin espacio de antes de D-47: solo sin integrantes aparte del titular, espacios ocupados " +
        "ni delegaciones (409 unit_in_use). Las demás se eliminan quitándoles su último espacio.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Delete(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is not { } unit
            ? NotFoundProblem()
            : scope.DenyManage(unit.SiteId) ?? AccessResults.ToHttp(await units.DeleteAsync(id, ct), _ => Results.NoContent());

    [HttpPost("groups/{id:guid}/members")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("addGroupMember")]
    [EndpointSummary("Sumar un integrante")]
    [EndpointDescription("Integrante o co-titular (uno solo por ocupación, 409 co_holder_taken), con vigencia opcional. Recibe el " +
        "acceso a los espacios ocupados.")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> AddMember(Guid id, AddMemberRequest request, CancellationToken ct) =>
        ManageAsync(id, () => units.AddMemberAsync(id, new MemberInput(request.SubjectId!.Value, request.Role, request.ValidFrom, request.ValidUntil), ct), ct);

    [HttpPut("groups/{id:guid}/members/{membershipId:guid}/role")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("changeGroupMemberRole")]
    [EndpointSummary("Cambiar el rol de un integrante")]
    [EndpointDescription("Entre integrante y co-titular. El titular se cambia pasando la titularidad.")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> ChangeRole(Guid id, Guid membershipId, ChangeRoleRequest request, CancellationToken ct) =>
        ManageAsync(id, () => units.ChangeRoleAsync(id, membershipId, request.Role, ct), ct);

    [HttpPut("groups/{id:guid}/holder")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("transferGroupHolder")]
    [EndpointSummary("Pasar la titularidad")]
    [EndpointDescription("El integrante indicado pasa a ser el titular y el titular anterior queda como integrante, en una sola operación.")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public Task<IResult> TransferHolder(Guid id, [FromQuery] Guid membershipId, CancellationToken ct) =>
        ManageAsync(id, () => units.TransferHolderAsync(id, membershipId, ct), ct);

    [HttpDelete("groups/{id:guid}/members/{membershipId:guid}")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("removeGroupMember")]
    [EndpointSummary("Quitar un integrante")]
    [EndpointDescription("Pierde el acceso que le daba la ocupación. Al titular no se lo quita: antes se pasa la titularidad (409 holder_required).")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> RemoveMember(Guid id, Guid membershipId, CancellationToken ct) =>
        ManageAsync(id, () => units.RemoveMemberAsync(id, membershipId, ct), ct);

    [HttpPost("groups/{id:guid}/occupancies")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("addGroupOccupancy")]
    [EndpointSummary("Ocupar un espacio")]
    [EndpointDescription("Un espacio de la misma propiedad que no sea común ni la raíz (el departamento, la cochera, el lote), con " +
        "vigencia opcional. Un espacio puede tener varias ocupaciones. Los integrantes reciben un permiso de origen occupancy a ese espacio.")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public Task<IResult> Occupy(Guid id, OccupyRequest request, CancellationToken ct) =>
        ManageAsync(id, () => units.OccupyAsync(id, new OccupancyInput(request.SpaceId!.Value, request.ValidFrom, request.ValidUntil), ct), ct);

    [HttpDelete("groups/{id:guid}/occupancies/{occupancyId:guid}")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("removeGroupOccupancy")]
    [EndpointSummary("Liberar un espacio")]
    [EndpointDescription("Si es el último espacio de la ocupación, la elimina con sus integrantes y delegaciones y responde 204 " +
        "(D-47); si tiene reservas, 409 unit_in_use.")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Vacate(Guid id, Guid occupancyId, CancellationToken ct) =>
        await VisibleAsync(id, ct) is not { } unit
            ? NotFoundProblem()
            : scope.DenyManage(unit.SiteId) ?? AccessResults.ToHttp(await units.VacateAsync(id, occupancyId, ct),
                remaining => remaining is null ? Results.NoContent() : Results.Ok(remaining));

    [HttpPost("groups/{id:guid}/delegations")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("addGroupDelegation")]
    [EndpointSummary("Delegar la gestión de la ocupación")]
    [EndpointDescription("El titular o el co-titular (grantedBy) delegan la gestión de los permisos de la ocupación en un integrante, " +
        "con vigencia opcional (D-42). Los delegados gestionan, pero no ven los permisos de toda la ocupación.")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public Task<IResult> Delegate(Guid id, DelegateRequest request, CancellationToken ct) =>
        ManageAsync(id, () => units.DelegateAsync(id,
            new DelegationInput(request.SubjectId!.Value, request.GrantedBy!.Value, request.ValidFrom, request.ValidUntil), ct), ct);

    [HttpDelete("groups/{id:guid}/delegations/{delegationId:guid}")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("revokeGroupDelegation")]
    [EndpointSummary("Revocar una delegación")]
    [ProducesResponseType<UnitDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public Task<IResult> Revoke(Guid id, Guid delegationId, CancellationToken ct) =>
        ManageAsync(id, () => units.RevokeDelegationAsync(id, delegationId, ct), ct);

    [HttpGet("groups/{id:guid}/managers")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("getGroupManagers")]
    [EndpointSummary("Quién gestiona la ocupación")]
    [EndpointDescription("Gestionan el titular, el co-titular y los delegados vigentes; ven los permisos de toda la ocupación solo el " +
        "titular y el co-titular (D-42).")]
    [ProducesResponseType<UnitManagersDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Managers(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is null ? NotFoundProblem() : AccessResults.ToHttp(await units.ManagersAsync(id, ct), Results.Ok);

    [HttpGet("groups/{id:guid}/grants")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("listGroupGrants")]
    [EndpointSummary("Permisos de toda la ocupación")]
    [EndpointDescription("Los otorgamientos de todos los integrantes, manuales y de origen occupancy, cada uno con su integrante.")]
    [ProducesResponseType<List<GroupGrantDto>>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Grants(Guid id, CancellationToken ct)
    {
        if (await VisibleAsync(id, ct) is not { } unit)
        {
            return NotFoundProblem();
        }

        var members = unit.Members.Select(m => m.SubjectId).ToHashSet();
        var siteGrants = await grants.ListAsync(unit.SiteId, null, ct);
        return AccessResults.ToHttp(siteGrants, list => Results.Ok(list
            .Where(g => members.Contains(g.SubjectId))
            .Select(g => new GroupGrantDto(g.SubjectId, g))
            .ToList()));
    }

    [HttpGet("subjects/{subjectId:guid}/groups")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("listSubjectGroups")]
    [EndpointSummary("Ocupaciones de una persona")]
    [EndpointDescription("Las ocupaciones que integra, con su rol en cada una.")]
    [ProducesResponseType<List<SubjectUnitDto>>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> OfSubject(Guid subjectId, [FromServices] ISubjectService subjects, CancellationToken ct) =>
        (await subjects.GetAsync(subjectId, ct)).Value is { } subject && scope.CanRead(subject.SiteId)
            ? Results.Ok(await units.UnitsOfSubjectAsync(subjectId, ct))
            : NotFoundProblem();

    private async Task<UnitDto?> VisibleAsync(Guid id, CancellationToken ct) =>
        (await units.GetAsync(id, ct)).Value is { } unit && scope.CanRead(unit.SiteId) ? unit : null;

    private async Task<IResult> ManageAsync(Guid id, Func<Task<OccupancyResult<UnitDto>>> change, CancellationToken ct) =>
        await VisibleAsync(id, ct) is not { } unit
            ? NotFoundProblem()
            : scope.DenyManage(unit.SiteId) ?? AccessResults.ToHttp(await change(), Results.Ok);
}
