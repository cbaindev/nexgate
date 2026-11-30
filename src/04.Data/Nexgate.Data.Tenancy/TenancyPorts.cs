using Nexgate.Domain.Tenancy;

namespace Nexgate.Data.Tenancy;

/// <summary>Persistencia de organizaciones. Toda lectura está acotada a la organización activa.</summary>
public interface IOrganizationStore
{
    /// <summary>Alta de una organización como operación de plataforma (no hay organización activa).</summary>
    Task AddAsPlatformOperationAsync(Organization organization, CancellationToken cancellationToken);

    /// <summary>
    /// Identificadores de todas las organizaciones, con el rol owner (<c>ConnectionStrings:Migrations</c>). Solo para
    /// tareas de mantenimiento del host: el rol de la aplicación no puede listarlas.
    /// </summary>
    Task<IReadOnlyList<Guid>> ListIdsForMaintenanceAsync(CancellationToken cancellationToken);

    /// <summary>La organización activa, o null si no existe o no es visible.</summary>
    Task<Organization?> FindActiveAsync(CancellationToken cancellationToken);
}

/// <summary>Persistencia de sitios. Toda lectura y escritura está acotada a la organización activa.</summary>
public interface ISiteStore
{
    /// <summary>Sitios de la organización activa; con <paramref name="onlySites"/>, solo esos (alcance de sitio).</summary>
    Task<IReadOnlyList<Site>> ListAsync(IReadOnlyCollection<Guid>? onlySites, CancellationToken cancellationToken);

    Task<bool> ExistsAsync(Guid id, CancellationToken cancellationToken);

    Task<Site?> FindAsync(Guid id, CancellationToken cancellationToken);

    Task<bool> NameInUseAsync(string name, Guid? exceptSiteId, CancellationToken cancellationToken);

    void Add(Site site);

    void Remove(Site site);

    /// <summary>Guarda los cambios. Devuelve false si el nombre del sitio ya está en uso (carrera con otra solicitud).</summary>
    Task<bool> SaveChangesAsync(CancellationToken cancellationToken);
}
