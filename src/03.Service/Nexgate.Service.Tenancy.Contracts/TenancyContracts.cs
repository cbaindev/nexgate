using System.Text.Json;

namespace Nexgate.Service.Tenancy.Contracts;

/// <summary>Organización tal como la ven la API y los demás módulos. No contiene datos personales.</summary>
public sealed record OrganizationDto(Guid Id, string Name, string Status);

/// <summary>Sitio tal como lo ven la API y los demás módulos.</summary>
public sealed record SiteDto(
    Guid Id,
    Guid OrganizationId,
    string Name,
    string Type,
    string TimeZone,
    JsonElement Configuration,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

/// <summary>Valores públicos del tipo de sitio.</summary>
public static class SiteTypeNames
{
    public const string Building = "building";
    public const string GatedCommunity = "gated_community";
    public const string Company = "company";
    public const string House = "house";

    public static readonly IReadOnlyList<string> All = [Building, GatedCommunity, Company, House];
}

/// <summary>Organización activa del alcance actual, para otros módulos. Pasa por RLS: solo ve la organización activa.</summary>
public interface IOrganizationDirectory
{
    Task<OrganizationDto?> GetActiveOrganizationAsync(CancellationToken cancellationToken);
}

/// <summary>Sitios de la organización activa, para otros módulos. Pasa por RLS: un sitio ajeno no existe.</summary>
public interface ISiteDirectory
{
    Task<bool> ExistsAsync(Guid siteId, CancellationToken cancellationToken);

    /// <summary>Zona horaria IANA del sitio; null si el sitio no existe en la organización activa.</summary>
    Task<string?> GetTimeZoneAsync(Guid siteId, CancellationToken cancellationToken);
}

/// <summary>
/// Lo que otros módulos hacen cuando nace, se renombra o se elimina una propiedad (D-38: Spaces mantiene su raíz). Tenancy
/// llama a todas las implementaciones registradas con la organización activa, después de validar y sin transacción
/// compartida: si un gancho falla, Tenancy compensa lo que ya hizo.
/// </summary>
public interface ISiteLifecycle
{
    /// <summary>La propiedad ya está guardada. Si falla, Tenancy la elimina.</summary>
    Task SiteCreatedAsync(SiteDto site, CancellationToken cancellationToken);

    /// <summary>Se llama antes de guardar el nombre nuevo; si no se guarda, se vuelve a llamar con el anterior.</summary>
    Task SiteRenamedAsync(SiteDto site, CancellationToken cancellationToken);

    /// <summary>La propiedad está vacía y se va a eliminar a continuación.</summary>
    Task SiteDeletingAsync(Guid siteId, CancellationToken cancellationToken);

    /// <summary>
    /// Deja lo del módulo como si la propiedad se hubiera creado y renombrado con los ganchos (reparación de datos
    /// anteriores, idempotente). Devuelve true si cambió algo.
    /// </summary>
    Task<bool> SiteRepairedAsync(SiteDto site, CancellationToken cancellationToken);
}

/// <summary>
/// Lo que un módulo tiene en una propiedad, para no eliminar una que no está vacía. Cada módulo con datos por propiedad
/// lo implementa y lo registra. Se evalúa con la organización activa (RLS).
/// </summary>
public interface ISiteUsage
{
    /// <summary>Lo que el módulo tiene, en plural y en español ("espacios", "dispositivos"); vacío si no tiene nada.</summary>
    Task<IReadOnlyList<string>> GetUsageAsync(Guid siteId, CancellationToken cancellationToken);
}

/// <summary>Códigos de error estables del módulo.</summary>
public static class TenancyErrorCodes
{
    public const string SiteNameConflict = "site_name_conflict";
    public const string SiteNotEmpty = "site_not_empty";
}
