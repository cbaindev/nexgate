using Microsoft.AspNetCore.Mvc.Controllers;
using Nexgate.Api.Rest.Authorization;
using Nexgate.Common.BuildingBlocks.Audit;
using Nexgate.Common.BuildingBlocks.Correlation;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Service.Audit.Contracts;

namespace Nexgate.Api.Rest.Middlewares;

/// <summary>
/// Registro de operaciones (D-53): toda solicitud de escritura (POST, PUT, PATCH, DELETE) de un usuario con organización
/// activa deja una entrada con la acción, el elemento, el resultado y lo que cambió según <see cref="IChangeJournal"/>.
/// Se registra también si falla. Las operaciones de sesión las registra Identity; las de los dispositivos y las de
/// plataforma sin organización no se registran.
/// </summary>
public sealed class OperationAuditMiddleware(RequestDelegate next)
{
    private static readonly HashSet<string> WriteMethods = ["POST", "PUT", "PATCH", "DELETE"];

    public async Task InvokeAsync(HttpContext context, RequestContext request, IChangeJournal journal, IOperationLog log)
    {
        var endpoint = context.GetEndpoint();
        if (!WriteMethods.Contains(context.Request.Method)
            || endpoint?.Metadata.GetMetadata<ControllerActionDescriptor>() is not { } action
            || endpoint.Metadata.GetMetadata<AnonymousAccessAttribute>() is not null
            || endpoint.Metadata.GetMetadata<RequireDeviceAttribute>() is not null)
        {
            await next(context);
            return;
        }

        var failed = false;
        try
        {
            await next(context);
        }
        catch
        {
            failed = true;
            throw;
        }
        finally
        {
            if (request.UserId is { } user && request.OrganizationId is { } organization)
            {
                var status = failed ? StatusCodes.Status500InternalServerError : context.Response.StatusCode;
                await log.RecordAsync(Describe(context, action, endpoint, journal.Records, organization, user, status),
                    CancellationToken.None);
            }
        }
    }

    internal static OperationRecord Describe(HttpContext context, ControllerActionDescriptor action, Endpoint endpoint,
        IReadOnlyList<ChangeRecord> changes, Guid organization, Guid user, int status)
    {
        var (verb, entity) = Name(endpoint.Metadata.GetMetadata<IEndpointNameMetadata>()?.EndpointName, action, context.Request.Method);
        var routeIds = context.Request.RouteValues
            .Where(v => Guid.TryParse(v.Value?.ToString(), out _))
            .ToDictionary(v => v.Key, v => Guid.Parse(v.Value!.ToString()!), StringComparer.OrdinalIgnoreCase);

        var main = changes.FirstOrDefault(c => c.EntityType == entity) ?? changes.FirstOrDefault();
        var entityId = routeIds.TryGetValue("id", out var id) ? id.ToString()
            : routeIds.TryGetValue(Camel(entity) + "Id", out var named) ? named.ToString()
            : main?.EntityId ?? routeIds.Where(v => !v.Key.Equals("siteId", StringComparison.OrdinalIgnoreCase))
                .Select(v => v.Value.ToString()).LastOrDefault();
        var named2 = changes.FirstOrDefault(c => c.EntityId == entityId && c.DisplayName is not null) ?? main;

        Guid? siteId = routeIds.TryGetValue("siteId", out var site) ? site
            : changes.Select(c => c.SiteId).FirstOrDefault(s => s is not null)
            ?? (entity == "site" && Guid.TryParse(entityId, out var own) ? own : null);

        return new OperationRecord(organization, user, siteId, entity, entityId, named2?.DisplayName, verb, status,
            CorrelationId.Current,
            [.. changes.Select(c => new AuditChangeDto(c.EntityType, c.EntityId, c.Kind, c.DisplayName,
                [.. c.Fields.Select(f => new AuditFieldDto(f.Name, f.Before, f.After, f.Personal))]))]);
    }

    /// <summary>
    /// Acción y tipo de elemento a partir del nombre de la operación del contrato ("updateSpace" → update, space;
    /// "approveReservation" → approve, reservation). Sin nombre, del método HTTP y del controller.
    /// </summary>
    internal static (string Verb, string Entity) Name(string? endpointName, ControllerActionDescriptor action, string method)
    {
        if (!string.IsNullOrEmpty(endpointName))
        {
            var words = Words(endpointName);
            if (words.Count > 1)
            {
                return (words[0], string.Join('_', words.Skip(1)));
            }
        }

        var verb = method switch
        {
            "POST" => AuditActions.Create,
            "DELETE" => AuditActions.Delete,
            _ => AuditActions.Update
        };
        var controller = string.Join('_', Words(action.ControllerName));
        return (verb, controller.EndsWith('s') ? controller[..^1] : controller);
    }

    private static List<string> Words(string name)
    {
        var words = new List<string>();
        var current = new System.Text.StringBuilder();
        foreach (var c in name)
        {
            if (char.IsUpper(c) && current.Length > 0)
            {
                words.Add(current.ToString());
                current.Clear();
            }

            current.Append(char.ToLowerInvariant(c));
        }

        if (current.Length > 0)
        {
            words.Add(current.ToString());
        }

        return words;
    }

    private static string Camel(string snake)
    {
        var parts = snake.Split('_');
        return parts[0] + string.Concat(parts.Skip(1).Select(p => p.Length == 0 ? p : char.ToUpperInvariant(p[0]) + p[1..]));
    }
}
