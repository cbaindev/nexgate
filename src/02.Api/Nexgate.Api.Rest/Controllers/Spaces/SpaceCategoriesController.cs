using Microsoft.AspNetCore.Mvc;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Api.Rest.Models.Spaces;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Identity.Contracts;
using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Api.Rest.Controllers.Spaces;

/// <summary>
/// Categorías del árbol de la organización activa (D-50). Las comparten todas sus propiedades: se leen con el permiso de
/// lectura de espacios en cualquier alcance y se gestionan solo con el de gestión sobre toda la organización.
/// </summary>
[Tags("SpaceCategories")]
[Route(Prefix + "space-categories")]
public sealed class SpaceCategoriesController(ISpaceCategoryService categories, ICurrentPermissions permissions) : ApiControllerBase
{
    [HttpGet]
    [RequirePermission(Permissions.SpacesRead)]
    [EndpointName("listSpaceCategories")]
    [EndpointSummary("Listar las categorías del árbol")]
    [EndpointDescription("Ordenadas por peso y nombre, con la cantidad de espacios y puertas que usan cada una. La primera " +
        "lectura de una organización crea las categorías por omisión.")]
    [ProducesResponseType<List<SpaceCategoryDto>>(StatusCodes.Status200OK)]
    public async Task<IResult> List(CancellationToken ct) => Results.Ok(await categories.ListAsync(ct));

    [HttpPost]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("createSpaceCategory")]
    [EndpointSummary("Crear una categoría del árbol")]
    [EndpointDescription("Requiere gestionar espacios en toda la organización.")]
    [ProducesResponseType<SpaceCategoryDto>(StatusCodes.Status201Created)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Create(SpaceCategoryRequest request, CancellationToken ct)
    {
        if (!permissions.HasAtOrganization(Permissions.SpacesManage))
        {
            return AccessProblems.PermissionDenied();
        }

        return SpacesResults.ToHttp(await categories.CreateAsync(Input(request), ct),
            category => Results.Created($"/api/v1/space-categories/{category.Id}", category));
    }

    [HttpPut("{id:guid}")]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("updateSpaceCategory")]
    [EndpointSummary("Modificar una categoría del árbol")]
    [EndpointDescription("Cambia nombre y peso, también de las categorías por omisión. Requiere gestionar espacios en toda la organización.")]
    [ProducesResponseType<SpaceCategoryDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Update(Guid id, SpaceCategoryRequest request, CancellationToken ct)
    {
        if (!permissions.HasAtOrganization(Permissions.SpacesManage))
        {
            return AccessProblems.PermissionDenied();
        }

        return SpacesResults.ToHttp(await categories.UpdateAsync(id, Input(request), ct), Results.Ok);
    }

    [HttpDelete("{id:guid}")]
    [RequirePermission(Permissions.SpacesManage)]
    [EndpointName("deleteSpaceCategory")]
    [EndpointSummary("Eliminar una categoría del árbol")]
    [EndpointDescription("Solo una categoría propia que no usa ningún espacio ni puerta. Requiere gestionar espacios en toda la organización.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Delete(Guid id, CancellationToken ct)
    {
        if (!permissions.HasAtOrganization(Permissions.SpacesManage))
        {
            return AccessProblems.PermissionDenied();
        }

        return SpacesResults.ToHttp(await categories.DeleteAsync(id, ct), _ => Results.NoContent());
    }

    private static SpaceCategoryInput Input(SpaceCategoryRequest request) => new(request.Name!, request.Weight!.Value);
}
