using Nexgate.Service.Audit.Contracts;

namespace Nexgate.Domain.Audit;

/// <summary>
/// Una operación de un usuario en una organización (D-53). Es inmutable: se inserta una vez y solo la purga la borra.
/// <see cref="Changes"/> es el JSON de los elementos cambiados, sin valores de campos personales.
/// </summary>
public sealed class OperationEntry
{
    public const int EntityTypeMaxLength = 60;
    public const int EntityIdMaxLength = 64;
    public const int EntityNameMaxLength = 200;
    public const int ActionMaxLength = 60;

    private OperationEntry()
    {
    }

    public Guid Id { get; private set; }

    public Guid OrganizationId { get; private set; }

    public DateTimeOffset At { get; private set; }

    public Guid? UserId { get; private set; }

    public Guid? SiteId { get; private set; }

    public string EntityType { get; private set; } = string.Empty;

    public string? EntityId { get; private set; }

    public string? EntityName { get; private set; }

    public string Action { get; private set; } = string.Empty;

    public int Result { get; private set; }

    public string? CorrelationId { get; private set; }

    public string Changes { get; private set; } = "[]";

    public static OperationEntry Create(OperationRecord record, string changes, DateTimeOffset now) => new()
    {
        Id = Guid.CreateVersion7(now),
        OrganizationId = record.OrganizationId,
        At = now,
        UserId = record.UserId,
        SiteId = record.SiteId,
        EntityType = Cut(record.EntityType, EntityTypeMaxLength)!,
        EntityId = Cut(record.EntityId, EntityIdMaxLength),
        EntityName = Cut(record.EntityName, EntityNameMaxLength),
        Action = Cut(record.Action, ActionMaxLength)!,
        Result = record.Result,
        CorrelationId = Cut(record.CorrelationId, 64),
        Changes = changes
    };

    internal static string? Cut(string? value, int max) => value is { Length: > 0 } && value.Length > max ? value[..max] : value;
}

/// <summary>Una advertencia o un error de la plataforma (D-53). Nunca lleva datos personales.</summary>
public sealed class SystemEntry
{
    public const int CategoryMaxLength = 200;
    public const int MessageMaxLength = 4000;
    public const int ExceptionMaxLength = 16000;

    private SystemEntry()
    {
    }

    public Guid Id { get; private set; }

    public DateTimeOffset At { get; private set; }

    public string Level { get; private set; } = string.Empty;

    public string Process { get; private set; } = string.Empty;

    public string Category { get; private set; } = string.Empty;

    public string Message { get; private set; } = string.Empty;

    public string? Exception { get; private set; }

    public string? CorrelationId { get; private set; }

    public Guid? OrganizationId { get; private set; }

    public static SystemEntry Create(DateTimeOffset at, string level, string process, string category, string message,
        string? exception, string? correlationId, Guid? organizationId) => new()
    {
        Id = Guid.CreateVersion7(at),
        At = at,
        Level = level,
        Process = OperationEntry.Cut(process, 40)!,
        Category = OperationEntry.Cut(category, CategoryMaxLength)!,
        Message = OperationEntry.Cut(message, MessageMaxLength)!,
        Exception = OperationEntry.Cut(exception, ExceptionMaxLength),
        CorrelationId = OperationEntry.Cut(correlationId, 64),
        OrganizationId = organizationId
    };
}

/// <summary>Retención del registro de operaciones de una organización (D-26 y D-53).</summary>
public sealed class AuditRetention
{
    private AuditRetention()
    {
    }

    public Guid OrganizationId { get; private set; }

    public int OperationDays { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static bool IsValid(int days) => days is >= AuditRetentionLimits.MinDays and <= AuditRetentionLimits.MaxDays;

    public static AuditRetention Create(int days, DateTimeOffset now) => new() { OperationDays = Checked(days), UpdatedAt = now };

    public void Change(int days, DateTimeOffset now)
    {
        OperationDays = Checked(days);
        UpdatedAt = now;
    }

    private static int Checked(int days) =>
        IsValid(days) ? days : throw new ArgumentOutOfRangeException(nameof(days), "La retención va de 30 a 3650 días.");
}
