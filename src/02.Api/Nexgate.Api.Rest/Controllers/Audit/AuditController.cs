using Microsoft.AspNetCore.Mvc;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Api.Rest.Models.Audit;
using Nexgate.Service.Audit.Contracts;
using Nexgate.Service.Identity.Contracts;

namespace Nexgate.Api.Rest.Controllers.Audit;

/// <summary>Registro de operaciones de la organización activa (D-53).</summary>
[Tags("Audit")]
[Route(Prefix + "audit")]
public sealed class AuditController(IOperationLogReader operations, IAuditRetentionService retention) : ApiControllerBase
{
    [HttpGet("operations")]
    [RequirePermission(Permissions.OrganizationRead)]
    [EndpointName("listOperations")]
    [EndpointSummary("Listar el registro de operaciones")]
    [EndpointDescription("De la más reciente a la más antigua, con filtros opcionales por usuario, propiedad, tipo de elemento, " +
        "acción y rango [from, to). Con audit.read de organización se ven las de todos; si no, solo las del llamador " +
        "(ownOnly). Páginas de hasta 200 (50 por defecto); nextCursor pide la siguiente.")]
    [ProducesResponseType<OperationPageDto>(StatusCodes.Status200OK)]
    public async Task<IResult> List([FromQuery] Guid? userId, [FromQuery] Guid? siteId, [FromQuery] string? entityType,
        [FromQuery] string? action, [FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, [FromQuery] string? cursor,
        [FromQuery] int? limit, CancellationToken ct) =>
        Results.Ok(await operations.ListAsync(new OperationQuery(userId, from, to, siteId, entityType, action, cursor, limit), ct));

    [HttpGet("retention")]
    [RequirePermission(Permissions.AuditRead, AtOrganization = true)]
    [EndpointName("getAuditRetention")]
    [EndpointSummary("Ver la retención del registro de operaciones")]
    [EndpointDescription("Días que se conserva el registro de operaciones de la organización (365 por defecto).")]
    [ProducesResponseType<AuditRetentionDto>(StatusCodes.Status200OK)]
    public async Task<IResult> GetRetention(CancellationToken ct) => Results.Ok(await retention.GetAsync(ct));

    [HttpPut("retention")]
    [RequirePermission(Permissions.AuditManage, AtOrganization = true)]
    [EndpointName("updateAuditRetention")]
    [EndpointSummary("Cambiar la retención del registro de operaciones")]
    [EndpointDescription("Entre 30 y 3650 días. Lo vencido se borra en la purga diaria.")]
    [ProducesResponseType<AuditRetentionDto>(StatusCodes.Status200OK)]
    [ProblemResponse(StatusCodes.Status400BadRequest)]
    public async Task<IResult> UpdateRetention(UpdateAuditRetentionRequest request, CancellationToken ct)
    {
        var result = await retention.SetAsync(request.OperationDays!.Value, ct);
        return result.Value is { } value
            ? Results.Ok(value)
            : Results.ValidationProblem(new Dictionary<string, string[]> { [result.Field!] = [result.Error!] },
                title: "Error de validación");
    }
}

/// <summary>Log de sistema de la plataforma (solo operadores de plataforma, D-53).</summary>
[Tags("Platform")]
[Route(Prefix + "platform/system-log")]
public sealed class PlatformSystemLogController(ISystemLogReader log) : ApiControllerBase
{
    [HttpGet]
    [RequirePlatformOperator]
    [EndpointName("listSystemLog")]
    [EndpointSummary("Listar el log de sistema")]
    [EndpointDescription("Advertencias y errores de la API y de los procesos de fondo, del más reciente al más antiguo, con " +
        "filtros por nivel, rango [from, to) y código de referencia (correlationId). Solo para el operador de plataforma.")]
    [ProducesResponseType<SystemPageDto>(StatusCodes.Status200OK)]
    public async Task<IResult> List([FromQuery] string? level, [FromQuery] string? correlationId, [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to, [FromQuery] string? cursor, [FromQuery] int? limit, CancellationToken ct) =>
        Results.Ok(await log.ListAsync(new SystemLogQuery(level, from, to, correlationId, cursor, limit), ct));
}
