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

    /// <summary>Categoría del árbol (D-50), que con su peso ordena a los hermanos; nula solo en la raíz.</summary>
    public Guid? CategoryId { get; private set; }

    /// <summary>Posición opcional de 1 a 99 dentro de la categoría; sin posición va después de los que tienen.</summary>
    public int? SortPosition { get; private set; }

    /// <summary>El espacio común requiere reserva (D-43).</summary>
    public bool ReservationRequired { get; private set; }

    /// <summary><c>guests</c> o <c>everyone</c> cuando requiere reserva; si no, nulo.</summary>
    public string? ReservationScope { get; private set; }

    /// <summary><c>hours</c> o <c>days</c> cuando requiere reserva (D-46); si no, nulo.</summary>
    public string? ReservationUnit { get; private set; }

    /// <summary>Máximo de horas o de días de una reserva; nulo sin reserva.</summary>
    public int? ReservationMax { get; private set; }

    /// <summary>Por horas, apertura del horario habilitado en la hora de la propiedad; nulo por días o sin reserva.</summary>
    public TimeOnly? ReservationOpensAt { get; private set; }

    /// <summary>
    /// Por horas, cierre del horario habilitado. Si no es posterior a la apertura, el horario pasa la medianoche; igual a la
    /// apertura, es todo el día.
    /// </summary>
    public TimeOnly? ReservationClosesAt { get; private set; }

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
    public static Space Create(Guid siteId, Space parent, SpaceType type, string name, bool isCommon, DateTimeOffset now,
        Guid categoryId, int? position = null)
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

        var sortPosition = TreeOrder.CheckPosition(position);
        var id = Guid.CreateVersion7(now);
        return new Space(id, siteId, parent.Id, parent.Path + "." + Label(id), type, RequiredName(name), isCommon, now)
        {
            CategoryId = categoryId,
            SortPosition = sortPosition
        };
    }

    /// <summary>
    /// Cambia nombre, tipo, marca de área común, categoría y posición. De la raíz solo cambia la marca: nombre y tipo son de
    /// la propiedad, y no tiene categoría ni posición. Sin categoría, se conserva la actual aunque cambie el tipo; la
    /// posición se reemplaza siempre (D-50).
    /// </summary>
    public void Update(string name, SpaceType type, bool isCommon, DateTimeOffset now, Guid? categoryId = null, int? position = null)
    {
        CheckType(type, IsRoot);
        if (IsRoot && categoryId is not null)
        {
            throw new DomainValidationException(nameof(CategoryId), "La raíz de la propiedad no tiene categoría: va siempre primera.");
        }

        if (IsRoot && position is not null)
        {
            throw new DomainValidationException("Position", "La raíz de la propiedad no tiene posición: va siempre primera.");
        }

        var sortPosition = TreeOrder.CheckPosition(position);

        var newName = RequiredName(name);
        if (IsRoot && newName != Name)
        {
            throw new DomainValidationException(nameof(Name), RootNameMessage);
        }

        Name = newName;
        Type = type;
        IsCommon = isCommon;
        CategoryId = IsRoot ? null : categoryId ?? CategoryId;
        SortPosition = sortPosition;
        if (!isCommon)
        {
            // Solo un espacio común requiere reserva.
            ClearReservation();
        }

        UpdatedAt = now;
    }

    /// <summary>
    /// Marca o desmarca el espacio como espacio con reserva (D-43), con sus reglas de tiempo (D-46). Solo un espacio común
    /// puede requerirla. Por horas, el máximo va de 1 a 24 y el horario es obligatorio y en horas enteras; por días, de 1 a
    /// 30 y sin horario.
    /// </summary>
    public void SetReservation(bool required, string? scope, string? unit, int? max, TimeOnly? opensAt, TimeOnly? closesAt,
        DateTimeOffset now)
    {
        if (!required)
        {
            ClearReservation();
            UpdatedAt = now;
            return;
        }

        if (!IsCommon)
        {
            throw new DomainValidationException(nameof(ReservationRequired), "Solo un espacio común puede requerir reserva.");
        }

        if (!ReservationScopeNames.All.Contains(scope))
        {
            throw new DomainValidationException(nameof(ReservationScope), "Alcance inválido: guests o everyone.");
        }

        if (!ReservationUnitNames.All.Contains(unit))
        {
            throw new DomainValidationException("Unit", "Unidad inválida: hours o days.");
        }

        var byHours = unit == ReservationUnitNames.Hours;
        var limit = byHours ? ReservationRuleLimits.MaxHours : ReservationRuleLimits.MaxDays;
        if (max is not { } maximum || maximum < 1 || maximum > limit)
        {
            throw new DomainValidationException("MaxQuantity",
                byHours ? $"El máximo va de 1 a {limit} horas." : $"El máximo va de 1 a {limit} días.");
        }

        if (byHours)
        {
            CheckWholeHour(opensAt, "OpensAt", "la apertura");
            CheckWholeHour(closesAt, "ClosesAt", "el cierre");
        }
        else if (opensAt is not null || closesAt is not null)
        {
            throw new DomainValidationException("OpensAt", "Por días no hay horario habilitado: cada día va de 00:00 a 00:00.");
        }

        ReservationRequired = true;
        ReservationScope = scope;
        ReservationUnit = unit;
        ReservationMax = maximum;
        ReservationOpensAt = byHours ? opensAt : null;
        ReservationClosesAt = byHours ? closesAt : null;
        UpdatedAt = now;
    }

    private static void CheckWholeHour(TimeOnly? value, string field, string what)
    {
        if (value is not { } time)
        {
            throw new DomainValidationException(field, $"Por horas, {what} del horario es obligatorio.");
        }

        if (time.Minute != 0 || time.Second != 0 || time.Millisecond != 0 || time.Microsecond != 0)
        {
            throw new DomainValidationException(field, $"Por horas, {what} del horario va en horas enteras.");
        }
    }

    private void ClearReservation()
    {
        ReservationRequired = false;
        ReservationScope = null;
        ReservationUnit = null;
        ReservationMax = null;
        ReservationOpensAt = null;
        ReservationClosesAt = null;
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

    /// <summary>Peso con el que se ordena: 0 en la raíz y, en el resto, el de su categoría.</summary>
    public int WeightIn(IReadOnlyDictionary<Guid, int> categoryWeights) =>
        CategoryId is { } id ? categoryWeights.GetValueOrDefault(id, SpaceCategoryLimits.MaxWeight + 1) : TreeOrder.RootWeight;

    /// <summary>Etiqueta <c>ltree</c> de un espacio: su identificador en hexadecimal sin guiones.</summary>
    public static string Label(Guid id) => id.ToString("N");

    /// <summary>
    /// Orden de árbol: cada espacio después de su padre y los hermanos por el peso de su categoría, después por posición
    /// (sin posición, al final) y por nombre sin distinguir mayúsculas (D-50). <paramref name="categoryWeights"/> tiene el
    /// peso de cada categoría de la organización.
    /// </summary>
    public static IReadOnlyList<Space> InTreeOrder(IEnumerable<Space> spaces, IReadOnlyDictionary<Guid, int> categoryWeights)
    {
        var all = spaces.ToList();
        var children = all.ToLookup(s => s.ParentId);
        var ordered = new List<Space>(all.Count);

        void Visit(Guid? parentId)
        {
            foreach (var child in children[parentId]
                         .OrderBy(s => s.WeightIn(categoryWeights))
                         .ThenBy(s => s.SortPosition ?? TreeOrder.NoPosition)
                         .ThenBy(s => s.Name, StringComparer.InvariantCultureIgnoreCase)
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
