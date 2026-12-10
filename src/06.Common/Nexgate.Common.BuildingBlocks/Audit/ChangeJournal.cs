using System.Collections;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Nexgate.Common.BuildingBlocks.Persistence;

namespace Nexgate.Common.BuildingBlocks.Audit;

/// <summary>Un campo de un elemento que cambió. Si es personal, solo se conoce su nombre (D-53).</summary>
public sealed record FieldChange(string Name, string? Before, string? After, bool Personal);

/// <summary>Un elemento creado, modificado o borrado en una solicitud, con sus campos.</summary>
public sealed record ChangeRecord(
    string EntityType,
    string? EntityId,
    string Kind,
    string? DisplayName,
    Guid? SiteId,
    IReadOnlyList<FieldChange> Fields);

/// <summary>Tipos de cambio de un <see cref="ChangeRecord"/>.</summary>
public static class ChangeKinds
{
    public const string Create = "create";
    public const string Update = "update";
    public const string Delete = "delete";
}

/// <summary>
/// Cambios guardados durante una solicitud (o un alcance de DI), en todos los módulos. Los anota
/// <see cref="ChangeJournalInterceptor"/> cuando EF guarda con éxito; el registro de operaciones los lee al final.
/// </summary>
public interface IChangeJournal
{
    IReadOnlyList<ChangeRecord> Records { get; }

    void Add(IEnumerable<ChangeRecord> records);

    /// <summary>Descarta lo anotado (una transacción compartida que se revierte, <see cref="Persistence.ISharedTransaction"/>).</summary>
    void Clear();
}

internal sealed class ChangeJournal : IChangeJournal
{
    private readonly List<ChangeRecord> _records = [];

    public IReadOnlyList<ChangeRecord> Records
    {
        get
        {
            lock (_records)
            {
                return [.. _records];
            }
        }
    }

    public void Clear()
    {
        lock (_records)
        {
            _records.Clear();
        }
    }

    public void Add(IEnumerable<ChangeRecord> records)
    {
        lock (_records)
        {
            _records.AddRange(records);
        }
    }
}

/// <summary>Marcas del modelo para el registro de operaciones.</summary>
public static class AuditModelExtensions
{
    internal const string PersonalAnnotation = "Nexgate:Audit:Personal";
    internal const string IgnoredAnnotation = "Nexgate:Audit:Ignored";

    /// <summary>Todos los campos de la entidad son datos personales o secretos: se registran solo sus nombres.</summary>
    public static EntityTypeBuilder<T> HasPersonalData<T>(this EntityTypeBuilder<T> builder) where T : class
    {
        builder.HasAnnotation(PersonalAnnotation, true);
        return builder;
    }

    /// <summary>El campo es un dato personal o un secreto: se registra solo su nombre.</summary>
    public static PropertyBuilder<T> IsPersonalData<T>(this PropertyBuilder<T> builder)
    {
        builder.HasAnnotation(PersonalAnnotation, true);
        return builder;
    }

    /// <summary>La entidad no se registra (tokens, datos técnicos o el propio registro).</summary>
    public static EntityTypeBuilder<T> IsNotAudited<T>(this EntityTypeBuilder<T> builder) where T : class
    {
        builder.HasAnnotation(IgnoredAnnotation, true);
        return builder;
    }
}

/// <summary>
/// Anota en <see cref="IChangeJournal"/> los elementos que cada DbContext guarda: al guardar arma los cambios y,
/// si el guardado sale bien, los pasa al diario; si falla, los descarta.
/// </summary>
public sealed class ChangeJournalInterceptor(IChangeJournal journal) : SaveChangesInterceptor
{
    private const int MaxValueLength = 500;
    private static readonly string[] DisplayProperties = ["Name", "Alias", "Title"];
    private static readonly HashSet<string> Skipped = [NexgateDbContext.OrganizationIdProperty, "CreatedAt", "UpdatedAt", "CreatedBy"];

    private readonly Dictionary<DbContext, List<ChangeRecord>> _pending = [];

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Capture(eventData.Context);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        Capture(eventData.Context);
        return ValueTask.FromResult(result);
    }

    public override int SavedChanges(SaveChangesCompletedEventData eventData, int result)
    {
        Flush(eventData.Context, true);
        return result;
    }

    public override ValueTask<int> SavedChangesAsync(SaveChangesCompletedEventData eventData, int result,
        CancellationToken cancellationToken = default)
    {
        Flush(eventData.Context, true);
        return ValueTask.FromResult(result);
    }

    public override void SaveChangesFailed(DbContextErrorEventData eventData) => Flush(eventData.Context, false);

    public override Task SaveChangesFailedAsync(DbContextErrorEventData eventData, CancellationToken cancellationToken = default)
    {
        Flush(eventData.Context, false);
        return Task.CompletedTask;
    }

    private void Capture(DbContext? context)
    {
        if (context is null)
        {
            return;
        }

        var records = context.ChangeTracker.Entries()
            .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .Where(e => e.Metadata.FindAnnotation(AuditModelExtensions.IgnoredAnnotation) is null)
            .Select(ToRecord)
            .Where(r => r is not null)
            .Select(r => r!)
            .ToList();
        lock (_pending)
        {
            _pending[context] = records;
        }
    }

    private void Flush(DbContext? context, bool saved)
    {
        if (context is null)
        {
            return;
        }

        List<ChangeRecord>? records;
        lock (_pending)
        {
            _pending.Remove(context, out records);
        }

        if (saved && records is { Count: > 0 })
        {
            journal.Add(records);
        }
    }

    private static ChangeRecord? ToRecord(EntityEntry entry)
    {
        var entityPersonal = entry.Metadata.FindAnnotation(AuditModelExtensions.PersonalAnnotation) is not null;
        var kind = entry.State switch
        {
            EntityState.Added => ChangeKinds.Create,
            EntityState.Deleted => ChangeKinds.Delete,
            _ => ChangeKinds.Update
        };

        var fields = new List<FieldChange>();
        foreach (var property in entry.Properties)
        {
            var metadata = property.Metadata;
            if (Skipped.Contains(metadata.Name) || metadata.IsShadowProperty() && metadata.IsForeignKey())
            {
                continue;
            }

            if (kind == ChangeKinds.Update && (!property.IsModified || Equals(property.OriginalValue, property.CurrentValue)))
            {
                continue;
            }

            var personal = entityPersonal || metadata.FindAnnotation(AuditModelExtensions.PersonalAnnotation) is not null;
            var name = CamelCase(metadata.Name);
            fields.Add(personal
                ? new FieldChange(name, null, null, true)
                : new FieldChange(name,
                    kind == ChangeKinds.Create ? null : Format(property.OriginalValue),
                    kind == ChangeKinds.Delete ? null : Format(property.CurrentValue),
                    false));
        }

        if (kind == ChangeKinds.Update && fields.Count == 0)
        {
            return null;
        }

        var key = entry.Metadata.FindPrimaryKey();
        var id = key is { Properties.Count: 1 } ? Format(entry.Property(key.Properties[0].Name).CurrentValue) : null;
        return new ChangeRecord(EntityTypeOf(entry.Metadata), id, kind, entityPersonal ? null : DisplayNameOf(entry, kind),
            SiteOf(entry), fields);
    }

    private static string EntityTypeOf(IEntityType type) => type.GetTableName() ?? SnakeCase(type.ClrType.Name);

    private static string? DisplayNameOf(EntityEntry entry, string kind)
    {
        foreach (var name in DisplayProperties)
        {
            var property = entry.Metadata.FindProperty(name);
            if (property is not null && property.ClrType == typeof(string)
                && property.FindAnnotation(AuditModelExtensions.PersonalAnnotation) is null)
            {
                var value = kind == ChangeKinds.Delete ? entry.Property(name).OriginalValue : entry.Property(name).CurrentValue;
                return value as string;
            }
        }

        return null;
    }

    private static Guid? SiteOf(EntityEntry entry)
    {
        var property = entry.Metadata.FindProperty("SiteId");
        return property is null ? null : entry.Property("SiteId").CurrentValue as Guid? ?? entry.Property("SiteId").OriginalValue as Guid?;
    }

    internal static string? Format(object? value)
    {
        var text = value switch
        {
            null => null,
            string s => s,
            DateTimeOffset d => d.ToString("O", CultureInfo.InvariantCulture),
            DateTime d => d.ToString("O", CultureInfo.InvariantCulture),
            TimeOnly t => t.ToString("HH:mm", CultureInfo.InvariantCulture),
            DateOnly d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            bool b => b ? "true" : "false",
            Enum e => SnakeCase(e.ToString()),
            IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
            // Colecciones guardadas como JSON (franjas de un horario): cada elemento con su texto, separados por "; ".
            IEnumerable e => string.Join("; ", e.Cast<object?>().Select(Format)),
            _ => value.ToString()
        };
        return text is { Length: > MaxValueLength } ? text[..MaxValueLength] + "…" : text;
    }

    private static string CamelCase(string name) => name.Length == 0 ? name : char.ToLowerInvariant(name[0]) + name[1..];

    internal static string SnakeCase(string name) =>
        string.Concat(name.Select((c, i) => char.IsUpper(c) ? (i > 0 ? "_" : "") + char.ToLowerInvariant(c) : c.ToString()));
}
