using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Common.BuildingBlocks.Audit;
using Nexgate.Common.BuildingBlocks.Persistence;
using Nexgate.Common.BuildingBlocks.Tenancy;
using Nexgate.Domain.Audit;
using Npgsql;

namespace Nexgate.Data.Audit;

/// <summary>Schema <c>audit</c>: registro de operaciones, log de sistema y retención (D-53).</summary>
public sealed class AuditDbContext(DbContextOptions<AuditDbContext> options, ICurrentOrganization currentOrganization)
    : NexgateDbContext(options, currentOrganization)
{
    public const string Schema = "audit";

    public DbSet<OperationEntry> Operations => Set<OperationEntry>();

    public DbSet<SystemEntry> SystemEntries => Set<SystemEntry>();

    public DbSet<AuditRetention> Retentions => Set<AuditRetention>();

    protected override void ConfigureModel(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);

        modelBuilder.Entity<OperationEntry>(e =>
        {
            e.ToTable("operation_entry");
            e.IsNotAudited();
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
            e.IsTenantOwned();
            e.Property(x => x.At).HasColumnName("at");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.SiteId).HasColumnName("site_id");
            e.Property(x => x.EntityType).HasColumnName("entity_type").HasMaxLength(OperationEntry.EntityTypeMaxLength).IsRequired();
            e.Property(x => x.EntityId).HasColumnName("entity_id").HasMaxLength(OperationEntry.EntityIdMaxLength);
            e.Property(x => x.EntityName).HasColumnName("entity_name").HasMaxLength(OperationEntry.EntityNameMaxLength);
            e.Property(x => x.Action).HasColumnName("action").HasMaxLength(OperationEntry.ActionMaxLength).IsRequired();
            e.Property(x => x.Result).HasColumnName("result");
            e.Property(x => x.CorrelationId).HasColumnName("correlation_id").HasMaxLength(64);
            e.Property(x => x.Changes).HasColumnName("changes").HasColumnType("jsonb").IsRequired();
            e.HasIndex(x => new { x.OrganizationId, x.At, x.Id }).IsDescending(false, true, true)
                .HasDatabaseName("ix_operation_entry_organization_at");
            e.HasIndex(x => new { x.OrganizationId, x.UserId, x.At }).IsDescending(false, false, true)
                .HasDatabaseName("ix_operation_entry_user_at");
        });

        modelBuilder.Entity<SystemEntry>(e =>
        {
            e.ToTable("system_entry");
            e.IsNotAudited();
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
            e.Property(x => x.At).HasColumnName("at");
            e.Property(x => x.Level).HasColumnName("level").HasMaxLength(20).IsRequired();
            e.Property(x => x.Process).HasColumnName("process").HasMaxLength(40).IsRequired();
            e.Property(x => x.Category).HasColumnName("category").HasMaxLength(SystemEntry.CategoryMaxLength).IsRequired();
            e.Property(x => x.Message).HasColumnName("message").HasMaxLength(SystemEntry.MessageMaxLength).IsRequired();
            e.Property(x => x.Exception).HasColumnName("exception").HasMaxLength(SystemEntry.ExceptionMaxLength);
            e.Property(x => x.CorrelationId).HasColumnName("correlation_id").HasMaxLength(64);
            e.Property(x => x.OrganizationId).HasColumnName("organization_id");
            e.HasIndex(x => new { x.At, x.Id }).IsDescending(true, true).HasDatabaseName("ix_system_entry_at");
            e.HasIndex(x => x.CorrelationId).HasDatabaseName("ix_system_entry_correlation_id");
        });

        modelBuilder.Entity<AuditRetention>(e =>
        {
            e.ToTable("retention", t => t.HasCheckConstraint("ck_retention_operation_days",
                "operation_days BETWEEN 30 AND 3650"));
            e.HasKey(x => x.OrganizationId);
            e.IsTenantOwned();
            // La organización la asigna el contexto al guardar: EF no debe generar la clave.
            e.Property(x => x.OrganizationId).ValueGeneratedNever();
            e.Property(x => x.OperationDays).HasColumnName("operation_days");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });
    }
}

/// <summary>
/// Políticas del schema <c>audit</c>. El registro de operaciones usa la política estándar por organización, y el rol de la
/// aplicación solo inserta y lee. El log de sistema es de plataforma: la aplicación inserta sin organización y solo lee
/// como operación de plataforma. La purga corre con el rol owner, que necesita sus propias políticas (RLS forzada).
/// </summary>
public static class AuditIsolationSql
{
    private const string Owner = DatabaseRoles.Owner;
    private const string App = DatabaseRoles.App;

    public static readonly IReadOnlyList<string> Statements =
    [
        $"REVOKE UPDATE, DELETE ON audit.operation_entry FROM {App};",
        $"CREATE POLICY owner_purge_select ON audit.operation_entry FOR SELECT TO {Owner} USING (true);",
        $"CREATE POLICY owner_purge_delete ON audit.operation_entry FOR DELETE TO {Owner} USING (true);",
        $"CREATE POLICY owner_select ON audit.retention FOR SELECT TO {Owner} USING (true);",
        "ALTER TABLE audit.system_entry ENABLE ROW LEVEL SECURITY;",
        "ALTER TABLE audit.system_entry FORCE ROW LEVEL SECURITY;",
        $"CREATE POLICY system_insert ON audit.system_entry FOR INSERT TO {App} WITH CHECK (true);",
        $"CREATE POLICY system_platform_select ON audit.system_entry FOR SELECT TO {App} " +
            $"USING (current_setting('{DatabaseRoles.PlatformOperationSetting}', true) = 'on');",
        $"CREATE POLICY owner_purge_select ON audit.system_entry FOR SELECT TO {Owner} USING (true);",
        $"CREATE POLICY owner_purge_delete ON audit.system_entry FOR DELETE TO {Owner} USING (true);",
        $"REVOKE UPDATE, DELETE ON audit.system_entry FROM {App};"
    ];
}

public sealed record OperationFilter(Guid? UserId, DateTimeOffset? From, DateTimeOffset? To, Guid? SiteId, string? EntityType,
    string? Action, DateTimeOffset? AfterAt, Guid? AfterId, int Take);

public sealed record SystemFilter(string? Level, DateTimeOffset? From, DateTimeOffset? To, string? CorrelationId,
    DateTimeOffset? AfterAt, Guid? AfterId, int Take);

/// <summary>Registro de operaciones. Inserta con la organización y el usuario de la entrada, no los del alcance.</summary>
public interface IOperationEntryStore
{
    Task InsertAsync(OperationEntry entry, CancellationToken cancellationToken);

    /// <summary>De la más reciente a la más antigua por (instante, id), a partir del cursor; acotado a la organización activa.</summary>
    Task<IReadOnlyList<OperationEntry>> ListAsync(OperationFilter filter, CancellationToken cancellationToken);
}

public interface ISystemEntryStore
{
    Task InsertAsync(IReadOnlyCollection<SystemEntry> entries, CancellationToken cancellationToken);

    /// <summary>Lectura como operación de plataforma (la API ya verificó que el llamador es operador).</summary>
    Task<IReadOnlyList<SystemEntry>> ListAsync(SystemFilter filter, CancellationToken cancellationToken);
}

public interface IAuditRetentionStore
{
    Task<AuditRetention?> FindAsync(CancellationToken cancellationToken);

    void Add(AuditRetention retention);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}

/// <summary>Purga con el rol owner (cadena <c>Migrations</c>): fuera de cualquier organización.</summary>
public interface IAuditMaintenanceStore
{
    Task<int> PurgeOperationsAsync(DateTimeOffset now, int defaultDays, CancellationToken cancellationToken);

    Task<int> PurgeSystemAsync(DateTimeOffset before, CancellationToken cancellationToken);
}

internal sealed class OperationEntryStore(AuditDbContext db) : IOperationEntryStore
{
    public async Task InsertAsync(OperationEntry e, CancellationToken cancellationToken)
    {
        // Transacción propia: fija la organización de la entrada (puede no ser la activa, como al iniciar sesión) y
        // queda escrita aunque la operación de negocio se haya revertido.
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT set_config({DatabaseRoles.OrganizationSetting}, {e.OrganizationId.ToString()}, true)", cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO audit.operation_entry (id, organization_id, at, user_id, site_id, entity_type, entity_id, entity_name,
                action, result, correlation_id, changes)
            VALUES ({e.Id}, {e.OrganizationId}, {e.At}, {e.UserId}, {e.SiteId}, {e.EntityType}, {e.EntityId}, {e.EntityName},
                {e.Action}, {e.Result}, {e.CorrelationId}, CAST({e.Changes} AS jsonb))
            """, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<OperationEntry>> ListAsync(OperationFilter f, CancellationToken cancellationToken)
    {
        var query = db.Operations.AsNoTracking();
        if (f.UserId is { } user)
        {
            query = query.Where(x => x.UserId == user);
        }

        if (f.SiteId is { } site)
        {
            query = query.Where(x => x.SiteId == site);
        }

        if (f.From is { } from)
        {
            query = query.Where(x => x.At >= from);
        }

        if (f.To is { } to)
        {
            query = query.Where(x => x.At < to);
        }

        if (!string.IsNullOrEmpty(f.EntityType))
        {
            query = query.Where(x => x.EntityType == f.EntityType);
        }

        if (!string.IsNullOrEmpty(f.Action))
        {
            query = query.Where(x => x.Action == f.Action);
        }

        if (f.AfterAt is { } afterAt && f.AfterId is { } afterId)
        {
            query = query.Where(x => x.At < afterAt || (x.At == afterAt && x.Id.CompareTo(afterId) < 0));
        }

        return await query.OrderByDescending(x => x.At).ThenByDescending(x => x.Id).Take(f.Take).ToListAsync(cancellationToken);
    }
}

internal sealed class SystemEntryStore(AuditDbContext db) : ISystemEntryStore
{
    public async Task InsertAsync(IReadOnlyCollection<SystemEntry> entries, CancellationToken cancellationToken)
    {
        if (entries.Count == 0)
        {
            return;
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        foreach (var e in entries)
        {
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO audit.system_entry (id, at, level, process, category, message, exception, correlation_id, organization_id)
                VALUES ({e.Id}, {e.At}, {e.Level}, {e.Process}, {e.Category}, {e.Message}, {e.Exception}, {e.CorrelationId},
                    {e.OrganizationId})
                """, cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<SystemEntry>> ListAsync(SystemFilter f, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlRawAsync($"SELECT set_config('{DatabaseRoles.PlatformOperationSetting}', 'on', true)",
            cancellationToken);
        var query = db.SystemEntries.AsNoTracking();
        if (!string.IsNullOrEmpty(f.Level))
        {
            query = query.Where(x => x.Level == f.Level);
        }

        if (f.From is { } from)
        {
            query = query.Where(x => x.At >= from);
        }

        if (f.To is { } to)
        {
            query = query.Where(x => x.At < to);
        }

        if (!string.IsNullOrEmpty(f.CorrelationId))
        {
            query = query.Where(x => x.CorrelationId == f.CorrelationId);
        }

        if (f.AfterAt is { } afterAt && f.AfterId is { } afterId)
        {
            query = query.Where(x => x.At < afterAt || (x.At == afterAt && x.Id.CompareTo(afterId) < 0));
        }

        var items = await query.OrderByDescending(x => x.At).ThenByDescending(x => x.Id).Take(f.Take).ToListAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return items;
    }
}

internal sealed class AuditRetentionStore(AuditDbContext db) : IAuditRetentionStore
{
    public Task<AuditRetention?> FindAsync(CancellationToken cancellationToken) =>
        db.Retentions.SingleOrDefaultAsync(cancellationToken);

    public void Add(AuditRetention retention) => db.Retentions.Add(retention);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);
}

internal sealed class AuditMaintenanceStore(IConfiguration configuration) : IAuditMaintenanceStore
{
    public async Task<int> PurgeOperationsAsync(DateTimeOffset now, int defaultDays, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            DELETE FROM audit.operation_entry o
            WHERE o.at < @now - make_interval(days => COALESCE(
                (SELECT r.operation_days FROM audit.retention r WHERE r.organization_id = o.organization_id), @defaultDays))
            """, connection);
        command.Parameters.AddWithValue("now", now);
        command.Parameters.AddWithValue("defaultDays", defaultDays);
        return await command.ExecuteNonQueryAsync(cancellationToken);
    }

    public async Task<int> PurgeSystemAsync(DateTimeOffset before, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("DELETE FROM audit.system_entry WHERE at < @before", connection);
        command.Parameters.AddWithValue("before", before);
        return await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private async Task<NpgsqlConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var connectionString = configuration.GetConnectionString(PersistenceExtensions.MigrationsConnectionName)
            ?? throw new InvalidOperationException($"Falta la cadena de conexión '{PersistenceExtensions.MigrationsConnectionName}'.");
        var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        return connection;
    }
}

public static class AuditDataServiceCollectionExtensions
{
    /// <summary>Persistencia de Audit (schema <c>audit</c>). La registra <c>AddAuditService</c>.</summary>
    public static IServiceCollection AddAuditData(this IServiceCollection services)
    {
        services.AddModuleDbContext<AuditDbContext>(AuditDbContext.Schema, sharedTransactions: false);
        services.AddScoped<IOperationEntryStore, OperationEntryStore>();
        services.AddScoped<ISystemEntryStore, SystemEntryStore>();
        services.AddScoped<IAuditRetentionStore, AuditRetentionStore>();
        services.AddSingleton<IAuditMaintenanceStore, AuditMaintenanceStore>();
        return services;
    }
}
