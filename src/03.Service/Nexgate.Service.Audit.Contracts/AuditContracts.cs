namespace Nexgate.Service.Audit.Contracts;

// --- Registro de operaciones y log de sistema (add-system-and-audit-logs, D-53). ---

/// <summary>Acciones de sesión que registra Identity. Las demás salen del nombre de cada operación de la API.</summary>
public static class AuditActions
{
    public const string Create = "create";
    public const string Update = "update";
    public const string Delete = "delete";
    public const string SignIn = "sign_in";
    public const string SignInFailed = "sign_in_failed";
    public const string SignOut = "sign_out";
    public const string SwitchOrganization = "switch_organization";
}

/// <summary>Tipos de elemento que no salen de una tabla (la sesión del usuario).</summary>
public static class AuditEntityTypes
{
    public const string Session = "session";
}

/// <summary>Límites de la retención del registro de operaciones de cada organización.</summary>
public static class AuditRetentionLimits
{
    public const int MinDays = 30;
    public const int MaxDays = 3650;
    public const int DefaultOperationDays = 365;
    public const int DefaultSystemDays = 30;
}

/// <summary>Niveles del log de sistema (solo advertencias y errores, D-53).</summary>
public static class SystemLogLevels
{
    public const string Warning = "warning";
    public const string Error = "error";
    public const string Critical = "critical";

    public static readonly IReadOnlyList<string> All = [Warning, Error, Critical];
}

/// <summary>Un campo cambiado. Si es personal, no tiene valores: solo su nombre.</summary>
public sealed record AuditFieldDto(string Name, string? Before, string? After, bool Personal);

/// <summary>Un elemento creado, modificado o borrado por la operación.</summary>
public sealed record AuditChangeDto(
    string EntityType,
    string? EntityId,
    string Kind,
    string? EntityName,
    IReadOnlyList<AuditFieldDto> Fields);

/// <summary>Una operación de un usuario, con su resultado y lo que cambió.</summary>
public sealed record OperationEntryDto(
    Guid Id,
    DateTimeOffset At,
    Guid? UserId,
    Guid? SiteId,
    string EntityType,
    string? EntityId,
    string? EntityName,
    string Action,
    int Result,
    string? CorrelationId,
    IReadOnlyList<AuditChangeDto> Changes);

/// <summary>Una página del registro: <see cref="NextCursor"/> nulo si no hay más.</summary>
public sealed record OperationPageDto(IReadOnlyList<OperationEntryDto> Items, string? NextCursor, bool OwnOnly);

/// <summary>Lo que se registra de una operación. Sin organización no se registra.</summary>
public sealed record OperationRecord(
    Guid OrganizationId,
    Guid? UserId,
    Guid? SiteId,
    string EntityType,
    string? EntityId,
    string? EntityName,
    string Action,
    int Result,
    string? CorrelationId,
    IReadOnlyList<AuditChangeDto> Changes);

public sealed record OperationQuery(
    Guid? UserId,
    DateTimeOffset? From,
    DateTimeOffset? To,
    Guid? SiteId,
    string? EntityType,
    string? Action,
    string? Cursor,
    int? Limit);

/// <summary>Una advertencia o un error de la API o de los procesos de fondo.</summary>
public sealed record SystemEntryDto(
    Guid Id,
    DateTimeOffset At,
    string Level,
    string Process,
    string Category,
    string Message,
    string? Exception,
    string? CorrelationId,
    Guid? OrganizationId);

public sealed record SystemPageDto(IReadOnlyList<SystemEntryDto> Items, string? NextCursor);

public sealed record SystemLogQuery(string? Level, DateTimeOffset? From, DateTimeOffset? To, string? CorrelationId, string? Cursor,
    int? Limit);

public sealed record AuditRetentionDto(int OperationDays);

/// <summary>Resultado de cambiar la retención: con error, el campo y el mensaje.</summary>
public sealed record AuditRetentionResult(AuditRetentionDto? Value, string? Field, string? Error);

/// <summary>Registra operaciones. Escribe aparte del negocio: queda aunque la operación se revierta.</summary>
public interface IOperationLog
{
    Task RecordAsync(OperationRecord record, CancellationToken cancellationToken);
}

/// <summary>
/// Lectura del registro de la organización activa: con <c>audit.read</c> de organización, todo; si no, solo las
/// operaciones del llamador (<see cref="OperationPageDto.OwnOnly"/>).
/// </summary>
public interface IOperationLogReader
{
    Task<OperationPageDto> ListAsync(OperationQuery query, CancellationToken cancellationToken);
}

/// <summary>Retención del registro de operaciones de la organización activa.</summary>
public interface IAuditRetentionService
{
    Task<AuditRetentionDto> GetAsync(CancellationToken cancellationToken);

    Task<AuditRetentionResult> SetAsync(int operationDays, CancellationToken cancellationToken);
}

/// <summary>Lectura del log de sistema (solo operadores de plataforma; lo verifica la API).</summary>
public interface ISystemLogReader
{
    Task<SystemPageDto> ListAsync(SystemLogQuery query, CancellationToken cancellationToken);
}

/// <summary>Purga lo vencido de los dos logs. La corre un proceso de fondo con el rol owner.</summary>
public interface IAuditPurge
{
    Task<AuditPurgeResult> PurgeAsync(CancellationToken cancellationToken);
}

public sealed record AuditPurgeResult(int Operations, int SystemEntries);
