using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Nexgate.Common.BuildingBlocks.Security;
using Nexgate.Data.Audit;
using Nexgate.Domain.Audit;
using Nexgate.Service.Audit.Contracts;
using Nexgate.Service.Identity.Contracts;

namespace Nexgate.Service.Audit;

internal static class AuditJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    public static string Serialize(IReadOnlyList<AuditChangeDto> changes) => JsonSerializer.Serialize(changes, Options);

    public static IReadOnlyList<AuditChangeDto> Deserialize(string json) =>
        JsonSerializer.Deserialize<List<AuditChangeDto>>(json, Options) ?? [];
}

/// <summary>Cursor opaco de las listas: instante e identificador de la última entrada de la página.</summary>
internal static class AuditCursor
{
    public const int DefaultLimit = 50;
    public const int MaxLimit = 200;

    public static string Encode(DateTimeOffset at, Guid id) =>
        Convert.ToBase64String(Encoding.UTF8.GetBytes($"{at.UtcTicks.ToString(CultureInfo.InvariantCulture)}|{id:N}"))
            .TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static (DateTimeOffset? At, Guid? Id) Decode(string? cursor)
    {
        if (string.IsNullOrEmpty(cursor))
        {
            return (null, null);
        }

        try
        {
            var padded = cursor.Replace('-', '+').Replace('_', '/');
            padded += new string('=', (4 - padded.Length % 4) % 4);
            var parts = Encoding.UTF8.GetString(Convert.FromBase64String(padded)).Split('|');
            return (new DateTimeOffset(long.Parse(parts[0], CultureInfo.InvariantCulture), TimeSpan.Zero), Guid.Parse(parts[1]));
        }
        catch (Exception e) when (e is FormatException or IndexOutOfRangeException or ArgumentOutOfRangeException)
        {
            return (null, null);
        }
    }

    public static int Take(int? limit) => Math.Clamp(limit ?? DefaultLimit, 1, MaxLimit);
}

/// <summary>Escribe las operaciones (D-53). Un error al registrar no tumba la operación: queda en el log de sistema.</summary>
internal sealed class OperationLog(IOperationEntryStore store, TimeProvider clock, ILogger<OperationLog> logger) : IOperationLog
{
    public async Task RecordAsync(OperationRecord record, CancellationToken cancellationToken)
    {
        try
        {
            await store.InsertAsync(OperationEntry.Create(record, AuditJson.Serialize(record.Changes), clock.GetUtcNow()),
                CancellationToken.None);
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            logger.LogError(e, "No se pudo registrar la operación {Action} sobre {EntityType}", record.Action, record.EntityType);
        }
    }
}

internal sealed class OperationLogReader(IOperationEntryStore store, RequestContext context, ICurrentPermissions permissions)
    : IOperationLogReader
{
    public async Task<OperationPageDto> ListAsync(OperationQuery query, CancellationToken cancellationToken)
    {
        // Sin audit.read de organización, cada usuario ve solo sus operaciones, pida lo que pida.
        var ownOnly = !permissions.HasAtOrganization(Permissions.AuditRead);
        var take = AuditCursor.Take(query.Limit);
        var (afterAt, afterId) = AuditCursor.Decode(query.Cursor);
        // Npgsql solo escribe instantes en UTC: una fecha con otra zona se normaliza (no es un error del cliente).
        var items = await store.ListAsync(new OperationFilter(ownOnly ? context.UserId : query.UserId, query.From?.ToUniversalTime(),
            query.To?.ToUniversalTime(),
            query.SiteId, query.EntityType, query.Action, afterAt, afterId, take + 1), cancellationToken);

        var page = items.Take(take).Select(ToDto).ToList();
        var next = items.Count > take ? AuditCursor.Encode(page[^1].At, page[^1].Id) : null;
        return new OperationPageDto(page, next, ownOnly);
    }

    private static OperationEntryDto ToDto(OperationEntry e) => new(e.Id, e.At, e.UserId, e.SiteId, e.EntityType, e.EntityId,
        e.EntityName, e.Action, e.Result, e.CorrelationId, AuditJson.Deserialize(e.Changes));
}

internal sealed class AuditRetentionService(IAuditRetentionStore store, TimeProvider clock) : IAuditRetentionService
{
    public async Task<AuditRetentionDto> GetAsync(CancellationToken cancellationToken) =>
        new((await store.FindAsync(cancellationToken))?.OperationDays ?? AuditRetentionLimits.DefaultOperationDays);

    public async Task<AuditRetentionResult> SetAsync(int operationDays, CancellationToken cancellationToken)
    {
        if (!AuditRetention.IsValid(operationDays))
        {
            return new AuditRetentionResult(null, "OperationDays",
                $"La retención va de {AuditRetentionLimits.MinDays} a {AuditRetentionLimits.MaxDays} días.");
        }

        var now = clock.GetUtcNow();
        if (await store.FindAsync(cancellationToken) is { } current)
        {
            current.Change(operationDays, now);
        }
        else
        {
            store.Add(AuditRetention.Create(operationDays, now));
        }

        await store.SaveChangesAsync(cancellationToken);
        return new AuditRetentionResult(new AuditRetentionDto(operationDays), null, null);
    }
}

internal sealed class SystemLogReader(ISystemEntryStore store) : ISystemLogReader
{
    public async Task<SystemPageDto> ListAsync(SystemLogQuery query, CancellationToken cancellationToken)
    {
        var take = AuditCursor.Take(query.Limit);
        var (afterAt, afterId) = AuditCursor.Decode(query.Cursor);
        var items = await store.ListAsync(new SystemFilter(query.Level, query.From?.ToUniversalTime(), query.To?.ToUniversalTime(),
            query.CorrelationId, afterAt, afterId,
            take + 1), cancellationToken);
        var page = items.Take(take)
            .Select(e => new SystemEntryDto(e.Id, e.At, e.Level, e.Process, e.Category, e.Message, e.Exception, e.CorrelationId,
                e.OrganizationId))
            .ToList();
        return new SystemPageDto(page, items.Count > take ? AuditCursor.Encode(page[^1].At, page[^1].Id) : null);
    }
}

/// <summary>Opciones de la plataforma para el log de sistema (<c>Audit:SystemRetentionDays</c>).</summary>
public sealed class AuditOptions
{
    public const string Section = "Audit";

    public int SystemRetentionDays { get; set; } = AuditRetentionLimits.DefaultSystemDays;
}

internal sealed class AuditPurge(IAuditMaintenanceStore store, AuditOptions options, TimeProvider clock) : IAuditPurge
{
    public async Task<AuditPurgeResult> PurgeAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var operations = await store.PurgeOperationsAsync(now, AuditRetentionLimits.DefaultOperationDays, cancellationToken);
        var system = await store.PurgeSystemAsync(now.AddDays(-Math.Max(1, options.SystemRetentionDays)), cancellationToken);
        return new AuditPurgeResult(operations, system);
    }
}
