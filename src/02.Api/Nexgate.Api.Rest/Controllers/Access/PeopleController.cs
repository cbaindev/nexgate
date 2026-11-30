using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Api.Rest.Extensions;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Identity.Contracts;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.People.Contracts;

namespace Nexgate.Api.Rest.Controllers.Access;

/// <summary>
/// Ficha de las personas del padrón global (D-36), siempre a través de un sujeto de la organización activa, salvo la
/// búsqueda por documento. Cada lectura completa, búsqueda y corrección se audita.
/// </summary>
[Tags("People")]
[Route(Prefix)]
public sealed class PeopleController(ISubjectService subjects, IPersonRegistry people, ICurrentPermissions permissions) : ApiControllerBase
{
    private readonly PermissionScope read = permissions.ScopeFor(Permissions.PeopleRead);
    private readonly PermissionScope manage = permissions.ScopeFor(Permissions.PeopleManage);

    [HttpGet("subjects/{id:guid}/person")]
    [RequirePermission(Permissions.PeopleRead)]
    [EndpointName("getSubjectPerson")]
    [EndpointSummary("Leer la ficha de la persona de un sujeto")]
    [EndpointDescription("Ficha completa, auditada. 404 si el sujeto no existe en la organización activa o todavía no tiene ficha.")]
    [ProducesResponseType<PersonRecordDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Get(Guid id, CancellationToken ct) =>
        await SubjectAsync(id, read, ct) is not null && await people.ReadAsync(id, ct) is { } record ? Results.Ok(record) : NotFoundProblem();

    [HttpPut("subjects/{id:guid}/person")]
    [RequirePermission(Permissions.PeopleManage)]
    [EndpointName("saveSubjectPerson")]
    [EndpointSummary("Completar o corregir la ficha de la persona de un sujeto")]
    [EndpointDescription("La corrección vale para la persona en toda la plataforma. Si el documento pasa a ser el de otra " +
        "persona, 409 person_document_in_use. Para un sujeto sin ficha, la completa (y reutiliza la persona si el documento " +
        "ya existe; 409 person_already_in_site si esa persona ya tiene otro sujeto en la propiedad).")]
    [ProducesResponseType<SubjectDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    [ProblemResponse(StatusCodes.Status409Conflict)]
    public async Task<IResult> Save(Guid id, PersonRecordDto request, CancellationToken ct)
    {
        if (await SubjectAsync(id, manage, ct) is not { } subject)
        {
            return NotFoundProblem();
        }

        var saved = await people.SaveForSubjectAsync(id, subject.SiteId, request, ct);
        return saved.Error is not null
            ? AccessResults.ToHttp(saved, _ => Results.Ok())
            : AccessResults.ToHttp(await subjects.GetAsync(id, ct), Results.Ok);
    }

    [HttpPost("people/lookup")]
    [RequirePermission(Permissions.PeopleManage)]
    [EnableRateLimiting(RateLimitingExtensions.PeopleLookupPolicy)]
    [EndpointName("lookupPerson")]
    [EndpointSummary("Buscar una persona por documento")]
    [EndpointDescription("Busca en todo el padrón por tipo, país emisor y número (normalizado). Devuelve la ficha para " +
        "reutilizarla o corregirla, sin decir en qué organizaciones está. Limitada por usuario y auditada.")]
    [ProducesResponseType<PersonRecordDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status404NotFound)]
    public async Task<IResult> Lookup(DocumentKeyDto request, CancellationToken ct) =>
        AccessResults.ToHttp(await people.LookupAsync(request, ct), Results.Ok);

    /// <summary>El sujeto si existe en la organización activa y el permiso cubre su sitio; si no, null (404).</summary>
    private async Task<SubjectDto?> SubjectAsync(Guid id, PermissionScope scope, CancellationToken ct) =>
        (await subjects.GetAsync(id, ct)).Value is { } subject && scope.CoversSite(subject.SiteId) ? subject : null;
}
