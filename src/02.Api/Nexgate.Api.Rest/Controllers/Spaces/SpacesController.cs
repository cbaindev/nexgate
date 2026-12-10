using Microsoft.AspNetCore.Mvc;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Api.Rest.Models.Spaces;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Identity.Contracts;
using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Api.Rest.Controllers.Spaces;

/// <summary>
/// Árbol de espacios de los sitios de la organización activa (D-06). Con alcance de sitio solo se ven los espacios de
/// los sitios del alcance, y con alcance de espacio, ese espacio y sus descendientes; lo demás responde como inexistente.
/// </summary>
[Tags("Spaces")]
[Route(Prefix)]
public sealed class SpacesController(ISpaceService spaces, ICurrentPermissions permissions) : ApiControllerBase
{
    private readonly SpacesScope scope = new(permissions);

    [HttpGet("sites/{siteId:guid}/spaces")]
    [RequirePermission(Permissions.SpacesRead)]
    [EndpointName("listSpaces")]
    [EndpointSummary("Listar los espacios de una propiedad")]
    [EndpointDescription("En orden de árbol: cada espacio después de su padre y los hermanos por el peso de su categoría, la posición y el nombre. Con alcance de " +
        "espacio, solo ese espacio y sus descendientes.")]
    [ProducesResponseType<List<SpaceDto>>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> List(Guid siteId, CancellationToken ct)
    {
        if (!scope.Read.ReachesSite(siteId))
        {
            return NotFoundProblem();
        }

        return SpacesResults.ToHttp(await spaces.ListAsync(siteId, ct), list =>
            Results.Ok(scope.Read.CoversSite(siteId) ? list : list.Where(scope.CanRead).ToList()));
    }

    [HttpPost("sites/{siteId:guid}/spaces")]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("createSpace")]
    [EndpointSummary("Crear un espacio")]
    [EndpointDescription("El padre es obligatorio: la raíz se crea, se renombra y se elimina con la propiedad. Con alcance de " +
        "espacio, el padre tiene que estar en el subárbol del alcance.")]
    [ProducesResponseType<SpaceDto>(StatusCodes.Status201Created)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Create(Guid siteId, CreateSpaceRequest request, CancellationToken ct)
    {
        if (scope.DenyManageInSite(siteId) is { } denied)
        {
            return denied;
        }

        if (!scope.Manage.CoversSite(siteId))
        {
            // Solo alcance de espacio: la raíz exige el sitio entero y el padre tiene que estar en el subárbol.
            if (request.ParentId is not { } parentId)
            {
                return AccessProblems.PermissionDenied();
            }

            if ((await spaces.GetAsync(parentId, ct)).Value is not { } parent || parent.SiteId != siteId || !scope.CanManage(parent))
            {
                return SpacesResults.Validation(nameof(CreateSpaceRequest.ParentId), SpacesResults.MissingParentMessage);
            }
        }

        var input = new SpaceInput(request.Name!, request.Type!, request.ParentId, request.IsCommon ?? false, request.CategoryId,
            request.Position);
        return SpacesResults.ToHttp(await spaces.CreateAsync(siteId, input, ct),
            space => Results.Created($"/api/v1/spaces/{space.Id}", space));
    }

    [HttpGet("spaces/{id:guid}")]
    [RequirePermission(Permissions.SpacesRead)]
    [EndpointName("getSpace")]
    [EndpointSummary("Obtener un espacio")]
    [EndpointDescription("Un espacio fuera del alcance responde igual que uno inexistente (404).")]
    [ProducesResponseType<SpaceDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Get(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is { } space ? Results.Ok(space) : NotFoundProblem();

    [HttpPut("spaces/{id:guid}")]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("updateSpace")]
    [EndpointSummary("Modificar un espacio")]
    [EndpointDescription("Cambia nombre, tipo y marca de espacio común; la propiedad y el padre no cambian. De la raíz solo cambia la " +
        "marca de espacio común: su nombre es el de la propiedad.")]
    [ProducesResponseType<SpaceDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Update(Guid id, UpdateSpaceRequest request, CancellationToken ct)
    {
        if (await VisibleAsync(id, ct) is not { } space)
        {
            return NotFoundProblem();
        }

        if (scope.DenyManage(space) is { } denied)
        {
            return denied;
        }

        var update = new SpaceUpdate(request.Name!, request.Type!, request.IsCommon ?? false, request.CategoryId,
            request.Position);
        return SpacesResults.ToHttp(await spaces.UpdateAsync(id, update, ct), Results.Ok);
    }

    [HttpPut("spaces/{id:guid}/reservation")]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("setSpaceReservation")]
    [EndpointSummary("Configurar la reserva de un espacio común")]
    [EndpointDescription("Si el espacio común requiere reserva y a quién alcanza: guests (solo invitados) o everyone (todos) (D-43). " +
        "Con reserva, sus reglas de tiempo (D-46): por horas (máximo de 1 a 24, con un horario habilitado que puede pasar la " +
        "medianoche) o por días (máximo de 1 a 30). Solo espacios comunes. Las reservas aprobadas siguen valiendo hasta su fin " +
        "aunque deje de requerirla.")]
    [ProducesResponseType<SpaceDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> SetReservation(Guid id, SpaceReservationRequest request, CancellationToken ct)
    {
        if (await VisibleAsync(id, ct) is not { } space)
        {
            return NotFoundProblem();
        }

        return scope.DenyManage(space)
            ?? SpacesResults.ToHttp(await spaces.SetReservationAsync(id, new SpaceReservationUpdate(request.Required!.Value, request.Scope,
                request.Unit, request.MaxQuantity, request.OpensAt, request.ClosesAt), ct), Results.Ok);
    }

    [HttpDelete("spaces/{id:guid}")]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("deleteSpace")]
    [EndpointSummary("Eliminar un espacio")]
    [EndpointDescription("Sin withContents, solo sin espacios hijos, puntos de acceso relacionados, otorgamientos ni roles o " +
        "invitaciones pendientes que lo tengan como alcance (409 space_has_dependents). Con withContents=true borra en una " +
        "transacción el espacio, sus descendientes, las puertas que dan a ellos y lo que otros módulos tienen de ellos " +
        "(D-52); exige el rol administrador con alcance de la organización o de la propiedad (403). Los dispositivos se " +
        "desasignan y los eventos se conservan. La raíz se elimina solo con su propiedad (409 space_root_managed).")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Delete(Guid id, [FromQuery] bool? withContents, CancellationToken ct)
    {
        if (await VisibleAsync(id, ct) is not { } space)
        {
            return NotFoundProblem();
        }

        if (scope.DenyManage(space) is { } denied)
        {
            return denied;
        }

        return withContents == true
            ? SpacesResults.ToHttp(await spaces.DeleteWithContentsAsync(id, ct), _ => Results.NoContent())
            : SpacesResults.ToHttp(await spaces.DeleteAsync(id, ct), _ => Results.NoContent());
    }

    [HttpGet("spaces/{id:guid}/deletion-preview")]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("getSpaceDeletionPreview")]
    [EndpointSummary("Vista previa del borrado con contenido")]
    [EndpointDescription("Cuántos espacios, puntos de acceso, otorgamientos, autorizaciones, ocupaciones (afectadas y que " +
        "dejan de existir), reservas, asignaciones de rol, invitaciones pendientes y dispositivos afectaría borrar el espacio " +
        "con su contenido, sin datos personales y sin cambiar nada (D-52). Mismas condiciones que el borrado con contenido.")]
    [ProducesResponseType<SpaceDeletionPreviewDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> DeletionPreview(Guid id, CancellationToken ct)
    {
        if (await VisibleAsync(id, ct) is not { } space)
        {
            return NotFoundProblem();
        }

        return scope.DenyManage(space) ?? SpacesResults.ToHttp(await spaces.PreviewDeletionAsync(id, ct), Results.Ok);
    }

    [HttpGet("spaces/{id:guid}/access-path")]
    [RequirePermission(Permissions.SpacesRead)]
    [EndpointName("getAccessPath")]
    [EndpointSummary("Obtener el camino a un espacio")]
    [EndpointDescription("Puntos de acceso que dan acceso al espacio o a sus ancestros, desde la raíz y, a igual profundidad, " +
        "por nombre. Con alcance de espacio, el camino se devuelve completo.")]
    [ProducesResponseType<List<AccessPathEntryDto>>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> AccessPath(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is not null
            ? SpacesResults.ToHttp(await spaces.GetAccessPathAsync(id, ct), path => Results.Ok(path))
            : NotFoundProblem();

    /// <summary>El espacio, si existe en la organización activa y está en el alcance de lectura.</summary>
    private async Task<SpaceDto?> VisibleAsync(Guid id, CancellationToken ct) =>
        (await spaces.GetAsync(id, ct)).Value is { } space && scope.CanRead(space) ? space : null;
}
