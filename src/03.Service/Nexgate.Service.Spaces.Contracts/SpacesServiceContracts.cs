namespace Nexgate.Service.Spaces.Contracts;

public enum SpacesErrorKind
{
    Validation,
    NotFound,
    Conflict,
    Forbidden
}

/// <summary>Error esperado de un caso de uso. <see cref="Code"/> es el código estable de los conflictos.</summary>
public sealed record SpacesError(SpacesErrorKind Kind, string? Field = null, string? Message = null, string? Code = null);

/// <summary>Resultado de un caso de uso: un valor o un error esperado (los errores de programación son excepciones).</summary>
public sealed record SpacesResult<T>(T? Value, SpacesError? Error)
{
    public static SpacesResult<T> Ok(T value) => new(value, null);

    public static SpacesResult<T> Fail(SpacesError error) => new(default, error);

    public static SpacesResult<T> NotFound() => new(default, new SpacesError(SpacesErrorKind.NotFound));
}

/// <summary>Alta de un espacio debajo de <see cref="ParentId"/>, que es obligatorio: la raíz se crea con la propiedad (D-38).</summary>
public sealed record SpaceInput(string Name, string Type, Guid? ParentId, bool IsCommon, Guid? CategoryId = null, int? Position = null);

/// <summary>Sin <see cref="CategoryId"/> se conserva la categoría; <see cref="Position"/> reemplaza la actual (nula la quita).</summary>
public sealed record SpaceUpdate(string Name, string Type, bool IsCommon, Guid? CategoryId = null, int? Position = null);

/// <summary>
/// Si el espacio común requiere reserva, a quién alcanza (guests o everyone) y sus reglas de tiempo (D-46): la unidad
/// (hours o days), el máximo y, por horas, el horario habilitado en la hora de la propiedad. Sin reserva, todo es nulo.
/// </summary>
public sealed record SpaceReservationUpdate(
    bool Required,
    string? Scope,
    string? Unit = null,
    int? Max = null,
    TimeOnly? OpensAt = null,
    TimeOnly? ClosesAt = null);

public sealed record AccessPointInput(string Name, string Type, Guid ToSpaceId, Guid? FromSpaceId, string FailMode,
    Guid? CategoryId = null, int? Position = null);

public sealed record SpaceCategoryInput(string Name, int Weight);

/// <summary>Árbol de espacios de los sitios de la organización activa.</summary>
public interface ISpaceService
{
    /// <summary>Espacios del sitio en orden de árbol; NotFound si el sitio no existe en la organización activa.</summary>
    Task<SpacesResult<IReadOnlyList<SpaceDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken);

    Task<SpacesResult<SpaceDto>> GetAsync(Guid id, CancellationToken cancellationToken);

    Task<SpacesResult<SpaceDto>> CreateAsync(Guid siteId, SpaceInput input, CancellationToken cancellationToken);

    Task<SpacesResult<SpaceDto>> UpdateAsync(Guid id, SpaceUpdate update, CancellationToken cancellationToken);

    /// <summary>Marca o desmarca un espacio común como espacio con reserva (D-43). Solo espacios comunes.</summary>
    Task<SpacesResult<SpaceDto>> SetReservationAsync(Guid id, SpaceReservationUpdate update, CancellationToken cancellationToken);

    Task<SpacesResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>
    /// Cuánto borraría <see cref="DeleteWithContentsAsync"/> (D-52). Forbidden sin el rol administrador de la organización o
    /// de la propiedad; Conflict para la raíz.
    /// </summary>
    Task<SpacesResult<SpaceDeletionPreviewDto>> PreviewDeletionAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Borra el espacio con todo lo que contiene, en una transacción (D-52). Mismas condiciones que la vista previa.</summary>
    Task<SpacesResult<SpaceDeletionPreviewDto>> DeleteWithContentsAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Puntos del camino al espacio, desde la raíz.</summary>
    Task<SpacesResult<IReadOnlyList<AccessPathEntryDto>>> GetAccessPathAsync(Guid spaceId, CancellationToken cancellationToken);
}

/// <summary>Puntos de acceso de los sitios de la organización activa.</summary>
public interface IAccessPointService
{
    /// <summary>Puntos del sitio ordenados por peso de su categoría, posición y nombre; NotFound si el sitio no existe en la organización activa.</summary>
    Task<SpacesResult<IReadOnlyList<AccessPointDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken);

    Task<SpacesResult<AccessPointDto>> GetAsync(Guid id, CancellationToken cancellationToken);

    Task<SpacesResult<AccessPointDto>> CreateAsync(Guid siteId, AccessPointInput input, CancellationToken cancellationToken);

    Task<SpacesResult<AccessPointDto>> UpdateAsync(Guid id, AccessPointInput input, CancellationToken cancellationToken);

    Task<SpacesResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken);
}

/// <summary>Categorías del árbol de la organización activa (D-50).</summary>
public interface ISpaceCategoryService
{
    /// <summary>Categorías ordenadas por peso y nombre; crea antes las por omisión que falten.</summary>
    Task<IReadOnlyList<SpaceCategoryDto>> ListAsync(CancellationToken cancellationToken);

    Task<SpacesResult<SpaceCategoryDto>> CreateAsync(SpaceCategoryInput input, CancellationToken cancellationToken);

    Task<SpacesResult<SpaceCategoryDto>> UpdateAsync(Guid id, SpaceCategoryInput input, CancellationToken cancellationToken);

    Task<SpacesResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken);
}
