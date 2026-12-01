using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Domain.Spaces;

/// <summary>Una regla del dominio no se cumple. El campo usa el nombre de la propiedad pública de la solicitud.</summary>
public sealed class DomainValidationException(string field, string message) : Exception(message)
{
    public string Field { get; } = field;
}

/// <summary>
/// Nodo del árbol físico de un sitio (D-06). La raíz es de tipo sitio, no tiene padre y nace, se renombra y se elimina
/// con su propiedad (D-38); todo otro espacio tiene un padre del mismo sitio. <see cref="Path"/> es la secuencia de identificadores desde la raíz (formato <c>ltree</c>) y
/// no cambia: no se mueven espacios.
/// </summary>
public sealed class Space
{
    // Para la materialización desde la base.
    private Space()
    {
        Name = Path = string.Empty;
    }

    private Space(Guid id, Guid siteId, Guid? parentId, string path, SpaceType type, string name, bool isCommon, DateTimeOffset now)
    {
        Id = id;
        SiteId = siteId;
        ParentId = parentId;
        Path = path;
        Type = type;
        Name = name;
        IsCommon = isCommon;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public Guid Id { get; private set; }

    /// <summary>Organización dueña. La asigna la persistencia con la organización activa y no cambia nunca.</summary>
    public Guid OrganizationId { get; private set; }

    public Guid SiteId { get; private set; }

    public Guid? ParentId { get; private set; }

    public string Path { get; private set; }

    public SpaceType Type { get; private set; }

    public string Name { get; private set; }

    public bool IsCommon { get; private set; }

    /// <summary>El espacio común requiere reserva (D-43).</summary>
    public bool ReservationRequired { get; private set; }

    /// <summary><c>guests</c> o <c>everyone</c> cuando requiere reserva; si no, nulo.</summary>
    public string? ReservationScope { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public bool IsRoot => ParentId is null;

    /// <summary>Niveles debajo de la raíz (la raíz tiene 0).</summary>
    public int Depth => Path.Count(c => c == '.');

    /// <summary>Identificadores desde la raíz hasta este espacio inclusive.</summary>
    public IReadOnlyList<Guid> PathIds => Path.Split('.').Select(label => Guid.ParseExact(label, "N")).ToList();

    /// <summary>
    /// Mensaje al intentar renombrar la raíz desde espacios: su nombre es el de la propiedad (D-38).
    /// </summary>
    public const string RootNameMessage = "El nombre de la raíz es el de la propiedad: cambialo desde la propiedad.";

    /// <summary>
    /// Crea la raíz del árbol de una propiedad, de tipo sitio y con el nombre de la propiedad. Solo la usa el alta de la
    /// propiedad (D-38): desde espacios no se crean raíces.
    /// </summary>
    public static Space CreateRoot(Guid siteId, string name, DateTimeOffset now)
    {
        CheckSite(siteId);
        var id = Guid.CreateVersion7(now);
        return new Space(id, siteId, null, Label(id), SpaceType.Site, RequiredName(name), isCommon: false, now);
    }

    /// <summary>Crea un espacio debajo de <paramref name="parent"/>, del mismo sitio.</summary>
    public static Space Create(Guid siteId, Space parent, SpaceType type, string name, bool isCommon, DateTimeOffset now)
    {
        CheckSite(siteId);
        CheckType(type, isRoot: false);
        if (parent.SiteId != siteId)
        {
            throw new DomainValidationException(nameof(ParentId), "El padre no existe en la propiedad.");
        }

        if (parent.Depth + 1 > SpaceLimits.MaxDepth)
        {
            throw new DomainValidationException(nameof(ParentId), $"El árbol no puede tener más de {SpaceLimits.MaxDepth} niveles debajo de la raíz.");
        }

        var id = Guid.CreateVersion7(now);
        return new Space(id, siteId, parent.Id, parent.Path + "." + Label(id), type, RequiredName(name), isCommon, now);
    }

    /// <summary>Cambia nombre, tipo y marca de área común. De la raíz solo cambia la marca: nombre y tipo son de la propiedad.</summary>
    public void Update(string name, SpaceType type, bool isCommon, DateTimeOffset now)
    {
        CheckType(type, IsRoot);
        var newName = RequiredName(name);
        if (IsRoot && newName != Name)
        {
            throw new DomainValidationException(nameof(Name), RootNameMessage);
        }

        Name = newName;
        Type = type;
        IsCommon = isCommon;
        if (!isCommon)
        {
            // Solo un espacio común requiere reserva.
            ReservationRequired = false;
            ReservationScope = null;
        }

        UpdatedAt = now;
    }

    /// <summary>Marca o desmarca el espacio como espacio con reserva (D-43). Solo un espacio común puede requerirla.</summary>
    public void SetReservation(bool required, string? scope, DateTimeOffset now)
    {
        if (required && !IsCommon)
        {
            throw new DomainValidationException(nameof(ReservationRequired), "Solo un espacio común puede requerir reserva.");
        }

        if (required && !ReservationScopeNames.All.Contains(scope))
        {
            throw new DomainValidationException(nameof(ReservationScope), "Alcance inválido: guests o everyone.");
        }

        ReservationRequired = required;
        ReservationScope = required ? scope : null;
        UpdatedAt = now;
    }

    /// <summary>Le pone a la raíz el nombre de su propiedad. Solo lo usa el cambio de nombre de la propiedad (D-38).</summary>
    public void RenameRoot(string name, DateTimeOffset now)
    {
        if (!IsRoot)
        {
            throw new InvalidOperationException("Solo la raíz toma el nombre de la propiedad.");
        }

        Name = RequiredName(name);
        UpdatedAt = now;
    }

    /// <summary>Etiqueta <c>ltree</c> de un espacio: su identificador en hexadecimal sin guiones.</summary>
    public static string Label(Guid id) => id.ToString("N");

    /// <summary>
    /// Orden de árbol: cada espacio después de su padre y los hermanos por nombre (sin distinguir mayúsculas).
    /// </summary>
    public static IReadOnlyList<Space> InTreeOrder(IEnumerable<Space> spaces)
    {
        var all = spaces.ToList();
        var children = all.ToLookup(s => s.ParentId);
        var ordered = new List<Space>(all.Count);

        void Visit(Guid? parentId)
        {
            foreach (var child in children[parentId]
                         .OrderBy(s => s.Name, StringComparer.InvariantCultureIgnoreCase)
                         .ThenBy(s => s.Id))
            {
                ordered.Add(child);
                Visit(child.Id);
            }
        }

        Visit(null);
        return ordered;
    }

    private static void CheckSite(Guid siteId)
    {
        if (siteId == Guid.Empty)
        {
            throw new DomainValidationException(nameof(SiteId), "El espacio debe pertenecer a una propiedad.");
        }
    }

    private static void CheckType(SpaceType type, bool isRoot)
    {
        if (!Enum.IsDefined(type))
        {
            throw new DomainValidationException(nameof(Type), "Tipo de espacio inválido.");
        }

        if (isRoot && type != SpaceType.Site)
        {
            throw new DomainValidationException(nameof(Type), "La raíz de la propiedad debe ser de tipo site.");
        }

        if (!isRoot && type == SpaceType.Site)
        {
            throw new DomainValidationException(nameof(Type), "Solo la raíz de la propiedad puede ser de tipo site.");
        }
    }

    internal static string RequiredName(string? value)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            throw new DomainValidationException(nameof(Name), "El nombre es obligatorio.");
        }

        if (trimmed.Length > SpaceLimits.NameMaxLength)
        {
            throw new DomainValidationException(nameof(Name), $"El nombre no puede superar {SpaceLimits.NameMaxLength} caracteres.");
        }

        return trimmed;
    }
}
