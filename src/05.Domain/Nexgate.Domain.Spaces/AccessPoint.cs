using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Domain.Spaces;

/// <summary>
/// Puerta, portón, barrera, molinete o ascensor de un sitio. Su atributo espacial importante es el espacio hacia el
/// que da acceso; el espacio desde el que se entra es opcional. El modo de fallo se elige siempre de forma explícita.
/// </summary>
public sealed class AccessPoint
{
    // Para la materialización desde la base.
    private AccessPoint()
    {
        Name = string.Empty;
    }

    private AccessPoint(Guid id, Guid siteId, DateTimeOffset now)
    {
        Id = id;
        SiteId = siteId;
        Name = string.Empty;
        CreatedAt = now;
    }

    public Guid Id { get; private set; }

    /// <summary>Organización dueña. La asigna la persistencia con la organización activa y no cambia nunca.</summary>
    public Guid OrganizationId { get; private set; }

    public Guid SiteId { get; private set; }

    public string Name { get; private set; }

    public AccessPointType Type { get; private set; }

    public Guid ToSpaceId { get; private set; }

    public Guid? FromSpaceId { get; private set; }

    public FailMode FailMode { get; private set; }

    /// <summary>Categoría del árbol (D-50), que ordena al punto entre lo que cuelga del espacio al que da acceso.</summary>
    public Guid CategoryId { get; private set; }

    /// <summary>Posición opcional de 1 a 99 dentro de la categoría.</summary>
    public int? SortPosition { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>Peso con el que se ordena: el de su categoría.</summary>
    public int WeightIn(IReadOnlyDictionary<Guid, int> categoryWeights) =>
        categoryWeights.GetValueOrDefault(CategoryId, SpaceCategoryLimits.MaxWeight + 1);

    public static AccessPoint Create(Guid siteId, string name, AccessPointType type, Space to, Space? from, FailMode failMode, DateTimeOffset now,
        Guid categoryId, int? position = null)
    {
        if (siteId == Guid.Empty)
        {
            throw new DomainValidationException(nameof(SiteId), "El punto de acceso debe pertenecer a una propiedad.");
        }

        var point = new AccessPoint(Guid.CreateVersion7(now), siteId, now);
        point.Update(name, type, to, from, failMode, now, categoryId, position);
        return point;
    }

    /// <summary>
    /// Cambia todos los atributos salvo la propiedad. Sin categoría, se conserva la actual aunque cambie el tipo; la posición
    /// se reemplaza siempre (D-50).
    /// </summary>
    public void Update(string name, AccessPointType type, Space to, Space? from, FailMode failMode, DateTimeOffset now,
        Guid? categoryId = null, int? position = null)
    {
        var validName = Space.RequiredName(name);
        if (!Enum.IsDefined(type))
        {
            throw new DomainValidationException(nameof(Type), "Tipo de punto de acceso inválido.");
        }

        if (!Enum.IsDefined(failMode))
        {
            throw new DomainValidationException(nameof(FailMode), "Modo de fallo inválido.");
        }

        if (to.SiteId != SiteId)
        {
            throw new DomainValidationException(nameof(ToSpaceId), "El espacio no existe en la propiedad.");
        }

        if (from is not null && from.SiteId != SiteId)
        {
            throw new DomainValidationException(nameof(FromSpaceId), "El espacio no existe en la propiedad.");
        }

        if (from is not null && from.Id == to.Id)
        {
            throw new DomainValidationException(nameof(FromSpaceId), "El espacio de origen no puede ser el mismo al que da acceso.");
        }

        var sortPosition = TreeOrder.CheckPosition(position);
        if (categoryId is null && CategoryId == Guid.Empty)
        {
            throw new DomainValidationException(nameof(CategoryId), "La categoría es obligatoria.");
        }

        Name = validName;
        Type = type;
        CategoryId = categoryId ?? CategoryId;
        SortPosition = sortPosition;
        ToSpaceId = to.Id;
        FromSpaceId = from?.Id;
        FailMode = failMode;
        UpdatedAt = now;
    }

    /// <summary>
    /// Pasa a entrarse desde <paramref name="from"/>: cuando se borra con contenido el espacio desde el que se entraba, el
    /// punto se conserva y se entra desde el padre de ese espacio (D-52).
    /// </summary>
    public void EnterFrom(Space from, DateTimeOffset now)
    {
        if (from.SiteId != SiteId || from.Id == ToSpaceId)
        {
            throw new DomainValidationException(nameof(FromSpaceId), "El espacio de origen no puede ser el mismo al que da acceso.");
        }

        FromSpaceId = from.Id;
        UpdatedAt = now;
    }
}
