using Microsoft.AspNetCore.Mvc;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Api.Rest.Models.Access;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Identity.Contracts;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.People.Contracts;

namespace Nexgate.Api.Rest.Controllers.Access;

/// <summary>
/// Sujetos de los sitios de la organización activa: la representación local de alguien, vinculada a su persona del padrón.
/// Con <c>access.read</c> llega solo el resumen de la persona (nombre y documento); la ficha completa está en
/// <see cref="PeopleController"/>.
/// </summary>
[Tags("Subjects")]
[Route(Prefix)]
public sealed class SubjectsController(ISubjectService subjects, ICurrentPermissions permissions, RequestContext context) : ApiControllerBase
{
    private readonly AccessScope scope = new(permissions);
    private readonly PermissionScope peopleManage = permissions.ScopeFor(Permissions.PeopleManage);

    [HttpGet("sites/{siteId:guid}/subjects")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("listSubjects")]
    [EndpointSummary("Listar los sujetos de una propiedad")]
    [EndpointDescription("Ordenados por apellidos y nombres de su persona, con su resumen (nombre y documento). Los sujetos " +
        "anteriores al padrón llegan con recordComplete en falso y sin persona, al final.")]
    [ProducesResponseType<List<SubjectDto>>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> List(Guid siteId, CancellationToken ct) =>
        scope.CanRead(siteId) ? AccessResults.ToHttp(await subjects.ListAsync(siteId, ct), list => Results.Ok(list)) : NotFoundProblem();

    [HttpPost("sites/{siteId:guid}/subjects")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("createSubject")]
    [EndpointSummary("Registrar un sujeto con su persona")]
    [EndpointDescription("Exige además people.manage. Si el documento ya está en el padrón, vincula a esa persona y actualiza " +
        "su ficha con lo enviado; si esa persona ya tiene un sujeto en la propiedad, 409 person_already_in_site.")]
    [ProducesResponseType<SubjectDto>(StatusCodes.Status201Created)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Create(Guid siteId, CreateSubjectRequest request, CancellationToken ct) =>
        scope.DenyManage(siteId) ?? (peopleManage.CoversSite(siteId) ? null : AccessProblems.PermissionDenied()) ?? AccessResults.ToHttp(
            await subjects.CreateAsync(siteId, new SubjectInput(request.Alias, ToInput(request.Person!)), context.UserId!.Value, ct),
            subject => Results.Created($"/api/v1/subjects/{subject.Id}", subject));

    [HttpGet("subjects/{id:guid}")]
    [RequirePermission(Permissions.AccessRead)]
    [EndpointName("getSubject")]
    [EndpointSummary("Obtener un sujeto")]
    [ProducesResponseType<SubjectDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Get(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is { } subject ? Results.Ok(subject) : NotFoundProblem();

    [HttpPut("subjects/{id:guid}")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("updateSubject")]
    [EndpointSummary("Cambiar el alias de un sujeto")]
    [EndpointDescription("Sin alias, el sujeto se muestra como \"Apellidos, Nombres\" de su persona.")]
    [ProducesResponseType<SubjectDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Update(Guid id, UpdateSubjectRequest request, CancellationToken ct) =>
        await VisibleAsync(id, ct) is not { } subject
            ? NotFoundProblem()
            : scope.DenyManage(subject.SiteId) ?? AccessResults.ToHttp(await subjects.UpdateAsync(id, request.Alias, ct), Results.Ok);

    [HttpDelete("subjects/{id:guid}")]
    [RequirePermission(Permissions.AccessManage)]
    [EndpointName("deleteSubject")]
    [EndpointSummary("Eliminar un sujeto")]
    [EndpointDescription("Solo sin credenciales ni otorgamientos (409 subject_in_use). La persona queda en el padrón.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Delete(Guid id, CancellationToken ct) =>
        await VisibleAsync(id, ct) is not { } subject
            ? NotFoundProblem()
            : scope.DenyManage(subject.SiteId) ?? AccessResults.ToHttp(await subjects.DeleteAsync(id, ct), _ => Results.NoContent());

    private async Task<SubjectDto?> VisibleAsync(Guid id, CancellationToken ct) =>
        (await subjects.GetAsync(id, ct)).Value is { } subject && scope.CanRead(subject.SiteId) ? subject : null;

    private static SubjectPersonInput ToInput(PersonRecordDto p) => new(
        p.DocumentType, p.IssuingCountry, p.DocumentNumber, p.LastNames, p.FirstNames, p.BirthDate, p.Sex, p.Nationality, p.Phone,
        p.Email,
        p.Address is { } a
            ? new SubjectAddressInput(a.Street, a.Number, a.Floor, a.Apartment, a.City, a.Province, a.PostalCode, a.Country)
            : null);
}
