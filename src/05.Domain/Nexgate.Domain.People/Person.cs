namespace Nexgate.Domain.People;

/// <summary>
/// Persona del padrón global (sin RLS, la excepción de CLAUDE.md). Solo guarda en claro el tipo y el país del documento;
/// la ficha va cifrada en <see cref="Record"/> y se busca por el HMAC de su clave (<see cref="KeyHash"/>).
/// </summary>
public sealed class Person
{
    private Person()
    {
        KeyHash = [];
        DocumentType = string.Empty;
        IssuingCountry = string.Empty;
        Record = [];
    }

    public Guid Id { get; private set; }

    public byte[] KeyHash { get; private set; }

    public string DocumentType { get; private set; }

    public string IssuingCountry { get; private set; }

    /// <summary>Ficha cifrada (versión de clave, nonce, tag y texto cifrado).</summary>
    public byte[] Record { get; private set; }

    public short KeyVersion { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static Person Create(DateTimeOffset now) =>
        new() { Id = Guid.CreateVersion7(now), CreatedAt = now, UpdatedAt = now };

    public void Store(DocumentKey key, byte[] keyHash, byte[] record, short keyVersion, DateTimeOffset now)
    {
        DocumentType = key.DocumentType;
        IssuingCountry = key.IssuingCountry;
        KeyHash = keyHash;
        Record = record;
        KeyVersion = keyVersion;
        UpdatedAt = now;
    }
}

/// <summary>Vínculo de un sujeto (de una organización y un sitio) con su persona. Es dato de negocio: lleva RLS.</summary>
public sealed class SubjectLink
{
    private SubjectLink()
    {
    }

    public Guid SubjectId { get; private set; }

    public Guid PersonId { get; private set; }

    /// <summary>Organización dueña. La asigna la persistencia con la organización activa.</summary>
    public Guid OrganizationId { get; private set; }

    public Guid SiteId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public static SubjectLink Create(Guid subjectId, Guid personId, Guid siteId, DateTimeOffset now) =>
        new() { SubjectId = subjectId, PersonId = personId, SiteId = siteId, CreatedAt = now };
}

public static class AuditOperations
{
    public const string Lookup = "lookup";
    public const string Read = "read";
    public const string Create = "create";
    public const string Correct = "correct";
}

/// <summary>
/// Registro de auditoría de un acceso a una ficha. Sin RLS y nunca expuesto por la API. <see cref="Fields"/> tiene solo los
/// nombres de los campos cambiados, nunca sus valores.
/// </summary>
public sealed class PersonAudit
{
    private PersonAudit()
    {
        Operation = string.Empty;
    }

    public Guid Id { get; private set; }

    public Guid PersonId { get; private set; }

    public Guid? UserId { get; private set; }

    public Guid? OrganizationId { get; private set; }

    public string Operation { get; private set; }

    public string? Fields { get; private set; }

    public DateTimeOffset At { get; private set; }

    public static PersonAudit Create(Guid personId, Guid? userId, Guid? organizationId, string operation, IReadOnlyList<string>? fields, DateTimeOffset now) =>
        new()
        {
            Id = Guid.CreateVersion7(now),
            PersonId = personId,
            UserId = userId,
            OrganizationId = organizationId,
            Operation = operation,
            Fields = fields is { Count: > 0 } ? string.Join(",", fields) : null,
            At = now
        };
}
