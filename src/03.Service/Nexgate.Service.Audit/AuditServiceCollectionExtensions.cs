using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Nexgate.Data.Audit;
using Nexgate.Service.Audit.Contracts;

namespace Nexgate.Service.Audit;

public static class AuditServiceCollectionExtensions
{
    /// <summary>Registro de operaciones, log de sistema (lectura) y retención (D-53).</summary>
    public static IServiceCollection AddAuditService(this IServiceCollection services)
    {
        services.AddAuditData();
        services.TryAddSingleton(TimeProvider.System);
        services.TryAddSingleton(sp =>
            sp.GetRequiredService<IConfiguration>().GetSection(AuditOptions.Section).Get<AuditOptions>() ?? new AuditOptions());
        services.AddScoped<IOperationLog, OperationLog>();
        services.AddScoped<IOperationLogReader, OperationLogReader>();
        services.AddScoped<IAuditRetentionService, AuditRetentionService>();
        services.AddScoped<ISystemLogReader, SystemLogReader>();
        services.AddScoped<IAuditPurge, AuditPurge>();
        return services;
    }

    /// <summary>
    /// Manda las advertencias y los errores del proceso al log de sistema, con un escritor en segundo plano. Requiere
    /// <see cref="AddAuditService"/>.
    /// </summary>
    public static ILoggingBuilder AddNexgateSystemLog(this ILoggingBuilder logging, string process)
    {
        logging.Services.TryAddSingleton<SystemLogQueue>();
        logging.Services.TryAddSingleton(TimeProvider.System);
        logging.Services.AddSingleton<ILoggerProvider>(sp =>
            new SystemLogLoggerProvider(sp.GetRequiredService<SystemLogQueue>(), process, sp.GetRequiredService<TimeProvider>()));
        logging.Services.TryAddSingleton<SystemLogWriter>();
        logging.Services.AddHostedService(sp => sp.GetRequiredService<SystemLogWriter>());
        return logging;
    }

    /// <summary>Purga diaria de lo vencido (la usa el proceso de fondo).</summary>
    public static IServiceCollection AddAuditPurgeSchedule(this IServiceCollection services)
    {
        services.AddHostedService<AuditPurgeSchedule>();
        return services;
    }
}

/// <summary>Corre la purga al arrancar y después una vez por día.</summary>
internal sealed class AuditPurgeSchedule(IServiceScopeFactory scopes, ILogger<AuditPurgeSchedule> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromDays(1));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var result = await scope.ServiceProvider.GetRequiredService<IAuditPurge>().PurgeAsync(stoppingToken);
                logger.LogInformation("Purga de los logs: {Operations} operaciones y {System} entradas de sistema",
                    result.Operations, result.SystemEntries);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError(e, "Falló la purga de los logs");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
