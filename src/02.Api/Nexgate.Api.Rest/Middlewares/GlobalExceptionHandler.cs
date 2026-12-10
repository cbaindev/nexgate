using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Common.BuildingBlocks.Telemetry;

namespace Nexgate.Api.Rest.Middlewares;

/// <summary>Convierte excepciones no controladas en un 500 sin detalles internos.</summary>
public sealed class GlobalExceptionHandler(
    IProblemDetailsService problemDetails,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        // El manejador corre fuera del alcance de TelemetryEnrichmentMiddleware: la organización se agrega acá para que el
        // log de sistema la tenga (D-53). Solo el identificador, nunca datos personales.
        using (httpContext.RequestServices.GetService<RequestContext>()?.OrganizationId is { } organization
                   ? logger.BeginScope(new LogScope("OrganizationId", organization))
                   : null)
        {
            logger.LogError(exception, "Excepción no controlada");
        }

        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = new ProblemDetails
            {
                Status = StatusCodes.Status500InternalServerError,
                Title = "Error interno del servidor"
            }
        });
    }
}
