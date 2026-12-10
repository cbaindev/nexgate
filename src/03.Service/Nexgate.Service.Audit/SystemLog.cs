using System.Diagnostics.Metrics;
using System.Threading.Channels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Nexgate.Common.BuildingBlocks.Correlation;
using Nexgate.Data.Audit;
using Nexgate.Domain.Audit;
using Nexgate.Service.Audit.Contracts;

namespace Nexgate.Service.Audit;

/// <summary>
/// Cola acotada entre los loggers y el escritor del log de sistema (D-53). Si está llena o la base no responde, la
/// entrada se descarta y se cuenta: el log de sistema nunca demora ni hace fallar una solicitud.
/// </summary>
public sealed class SystemLogQueue
{
    public const int Capacity = 2000;

    internal static readonly Meter Meter = new("Nexgate.Audit");
    private static readonly Counter<long> Dropped = Meter.CreateCounter<long>("nexgate.system_log.dropped",
        description: "Entradas del log de sistema descartadas (cola llena o base no disponible).");

    private readonly Channel<SystemEntry> _channel = Channel.CreateBounded<SystemEntry>(
        new BoundedChannelOptions(Capacity) { FullMode = BoundedChannelFullMode.DropWrite });

    internal ChannelReader<SystemEntry> Reader => _channel.Reader;

    internal void Enqueue(SystemEntry entry)
    {
        if (!_channel.Writer.TryWrite(entry))
        {
            Dropped.Add(1);
        }
    }

    internal static void CountDropped(int count) => Dropped.Add(count);

    /// <summary>Mientras escribe, el propio escritor no vuelve a registrar lo que loguea (evita bucles).</summary>
    internal static readonly AsyncLocal<bool> Writing = new();
}

/// <summary>Proveedor de <see cref="ILogger"/> que manda advertencias y errores al log de sistema.</summary>
[ProviderAlias("NexgateSystemLog")]
public sealed class SystemLogLoggerProvider(SystemLogQueue queue, string process, TimeProvider clock)
    : ILoggerProvider, ISupportExternalScope
{
    private IExternalScopeProvider _scopes = new LoggerExternalScopeProvider();

    public ILogger CreateLogger(string categoryName) => new SystemLogLogger(this, categoryName);

    public void SetScopeProvider(IExternalScopeProvider scopeProvider) => _scopes = scopeProvider;

    public void Dispose()
    {
    }

    private void Write(string category, LogLevel level, string message, Exception? exception)
    {
        string? correlation = null;
        Guid? organization = null;
        _scopes.ForEachScope((scope, _) =>
        {
            if (scope is IEnumerable<KeyValuePair<string, object>> pairs)
            {
                foreach (var (key, value) in pairs)
                {
                    if (key == "CorrelationId" && value is string c)
                    {
                        correlation = c;
                    }
                    else if (key == "OrganizationId" && Guid.TryParse(value?.ToString(), out var o))
                    {
                        organization = o;
                    }
                }
            }
        }, (object?)null);

        var levelName = level switch
        {
            LogLevel.Critical => SystemLogLevels.Critical,
            LogLevel.Error => SystemLogLevels.Error,
            _ => SystemLogLevels.Warning
        };
        queue.Enqueue(SystemEntry.Create(clock.GetUtcNow(), levelName, process, category, message, exception?.ToString(),
            correlation ?? CorrelationId.Current, organization));
    }

    private sealed class SystemLogLogger(SystemLogLoggerProvider provider, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => provider._scopes.Push(state);

        public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Warning && logLevel != LogLevel.None;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            if (!IsEnabled(logLevel) || SystemLogQueue.Writing.Value || category.StartsWith(typeof(SystemLogWriter).FullName!, StringComparison.Ordinal))
            {
                return;
            }

            provider.Write(category, logLevel, formatter(state, exception), exception);
        }
    }
}

/// <summary>Vacía la cola en lotes hacia <c>audit.system_entry</c>.</summary>
internal sealed class SystemLogWriter(SystemLogQueue queue, IServiceScopeFactory scopes) : BackgroundService
{
    private const int BatchSize = 100;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        SystemLogQueue.Writing.Value = true;
        var batch = new List<SystemEntry>(BatchSize);
        try
        {
            while (await queue.Reader.WaitToReadAsync(stoppingToken))
            {
                while (batch.Count < BatchSize && queue.Reader.TryRead(out var entry))
                {
                    batch.Add(entry);
                }

                await WriteAsync(batch, stoppingToken);
                batch.Clear();
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Al apagar se intenta guardar lo que quedó.
            while (queue.Reader.TryRead(out var entry))
            {
                batch.Add(entry);
            }

            await WriteAsync(batch, CancellationToken.None);
        }
    }

    /// <summary>Escribe lo que haya en la cola (lo usan las pruebas para no esperar al proceso de fondo).</summary>
    internal async Task FlushAsync(CancellationToken cancellationToken)
    {
        var batch = new List<SystemEntry>();
        while (queue.Reader.TryRead(out var entry))
        {
            batch.Add(entry);
        }

        await WriteAsync(batch, cancellationToken);
    }

    private async Task WriteAsync(List<SystemEntry> batch, CancellationToken cancellationToken)
    {
        if (batch.Count == 0)
        {
            return;
        }

        var previous = SystemLogQueue.Writing.Value;
        SystemLogQueue.Writing.Value = true;
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<ISystemEntryStore>().InsertAsync(batch, cancellationToken);
        }
        catch (Exception e) when (e is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            SystemLogQueue.CountDropped(batch.Count);
        }
        finally
        {
            SystemLogQueue.Writing.Value = previous;
        }
    }
}
