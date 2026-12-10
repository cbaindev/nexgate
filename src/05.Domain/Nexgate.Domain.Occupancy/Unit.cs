using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Domain.Occupancy;

public enum MembershipRole
{
    Holder,
    CoHolder,
    Member
}

/// <summary>Conversión entre los valores del dominio de grupos y sus valores públicos.</summary>
public static class UnitNames
{
    public static bool TryParseRole(string? value, out MembershipRole role)
    {
        (var ok, role) = value switch
        {
            MembershipRoleNames.Holder => (true, MembershipRole.Holder),
            MembershipRoleNames.CoHolder => (true, MembershipRole.CoHolder),
            MembershipRoleNames.Member => (true, MembershipRole.Member),
            _ => (false, default)
        };
        return ok;
    }

    public static string ToName(MembershipRole role) => role switch
    {
        MembershipRole.Holder => MembershipRoleNames.Holder,
        MembershipRole.CoHolder => MembershipRoleNames.CoHolder,
        _ => MembershipRoleNames.Member
    };
}

/// <summary>Vigencia opcional [from, until).</summary>
public static class Period
{
    public static void Check(DateTimeOffset? from, DateTimeOffset? until, string field = "ValidUntil")
    {
        if (from is { } f && until is { } u && u <= f)
        {
            throw new DomainValidationException(field, "La vigencia debe terminar después de empezar.");
        }
    }

    public static bool Contains(DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset at) =>
        (from is null || from <= at) && (until is null || at < until);

    /// <summary>Intersección de dos vigencias; null si no se cruzan.</summary>
    public static (DateTimeOffset? From, DateTimeOffset? Until)? Intersect(
        DateTimeOffset? fromA, DateTimeOffset? untilA, DateTimeOffset? fromB, DateTimeOffset? untilB)
    {
        var from = fromA is null ? fromB : fromB is null ? fromA : fromA > fromB ? fromA : fromB;
        var until = untilA is null ? untilB : untilB is null ? untilA : untilA < untilB ? untilA : untilB;
        return from is { } f && until is { } u && u <= f ? null : (from, until);
    }
}

/// <summary>Integrante de un grupo: un sujeto de la misma propiedad con su rol y vigencia.</summary>
public sealed class Membership
{
    private Membership()
    {
    }

    public Guid Id { get; private set; }

    public Guid OrganizationId { get; private set; }

    public Guid UnitId { get; private set; }

    public Guid SubjectId { get; private set; }

    public MembershipRole Role { get; internal set; }

    public DateTimeOffset? ValidFrom { get; private set; }

    public DateTimeOffset? ValidUntil { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public bool CurrentAt(DateTimeOffset at) => Period.Contains(ValidFrom, ValidUntil, at);

    internal static Membership Create(Guid unitId, Guid subjectId, MembershipRole role, DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset now)
    {
        Period.Check(from, until);
        return new Membership
        {
            Id = Guid.CreateVersion7(now), UnitId = unitId, SubjectId = subjectId, Role = role, ValidFrom = from, ValidUntil = until, CreatedAt = now
        };
    }
}

/// <summary>Espacio que ocupa un grupo (el departamento, la oficina, el lote), con vigencia.</summary>
public sealed class UnitOccupancy
{
    private UnitOccupancy()
    {
    }

    public Guid Id { get; private set; }

    public Guid OrganizationId { get; private set; }

    public Guid UnitId { get; private set; }

    public Guid SpaceId { get; private set; }

    public DateTimeOffset? ValidFrom { get; private set; }

    public DateTimeOffset? ValidUntil { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    internal static UnitOccupancy Create(Guid unitId, Guid spaceId, DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset now)
    {
        Period.Check(from, until);
        return new UnitOccupancy { Id = Guid.CreateVersion7(now), UnitId = unitId, SpaceId = spaceId, ValidFrom = from, ValidUntil = until, CreatedAt = now };
    }
}

/// <summary>Delegación de la gestión de los permisos del grupo en un integrante (D-42).</summary>
public sealed class Delegation
{
    private Delegation()
    {
    }

    public Guid Id { get; private set; }

    public Guid OrganizationId { get; private set; }

    public Guid UnitId { get; private set; }

    public Guid SubjectId { get; private set; }

    public Guid GrantedBy { get; private set; }

    public DateTimeOffset? ValidFrom { get; private set; }

    public DateTimeOffset? ValidUntil { get; private set; }

    public DateTimeOffset? RevokedAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public bool InForceAt(DateTimeOffset at) => RevokedAt is null && Period.Contains(ValidFrom, ValidUntil, at);

    internal void Revoke(DateTimeOffset now) => RevokedAt ??= now;

    internal static Delegation Create(Guid unitId, Guid subjectId, Guid grantedBy, DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset now)
    {
        Period.Check(from, until);
        return new Delegation
        {
            Id = Guid.CreateVersion7(now), UnitId = unitId, SubjectId = subjectId, GrantedBy = grantedBy, ValidFrom = from, ValidUntil = until, CreatedAt = now
        };
    }
}

/// <summary>Qué da el grupo: un integrante, un espacio ocupado y la intersección de las dos vigencias.</summary>
public sealed record UnitAccess(Guid SubjectId, Guid SpaceId, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);

/// <summary>
/// Ocupación (la Unidad de D-06; en la interfaz "Ocupación", D-45): en una vivienda, la familia; en una oficina, el equipo. Tiene
/// exactamente un titular y como mucho un co-titular (D-42). Titular y co-titular ven los permisos de todo el grupo y,
/// junto con los delegados vigentes, los gestionan. Los sujetos y los espacios son de la misma propiedad (lo verifica el
/// servicio, que conoce los demás módulos).
/// </summary>
public sealed class Unit
{
    private readonly List<Membership> _members = [];
    private readonly List<UnitOccupancy> _occupancies = [];
    private readonly List<Delegation> _delegations = [];

    private Unit()
    {
    }

    public Guid Id { get; private set; }

    public Guid OrganizationId { get; private set; }

    public Guid SiteId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public IReadOnlyList<Membership> Members => _members;

    public IReadOnlyList<UnitOccupancy> Occupancies => _occupancies;

    public IReadOnlyList<Delegation> Delegations => _delegations;

    public Membership Holder => _members.Single(m => m.Role == MembershipRole.Holder);

    public Membership? CoHolder => _members.SingleOrDefault(m => m.Role == MembershipRole.CoHolder);

    /// <summary>
    /// Crea la ocupación en un espacio, con su titular (D-47): nace ocupando ese espacio y nunca queda sin espacios. No
    /// tiene nombre ni tipo: se la reconoce por sus espacios y su titular.
    /// </summary>
    public static Unit Create(Guid siteId, Guid holderSubjectId, Guid spaceId, DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset now)
    {
        Period.Check(from, until);
        var unit = new Unit { Id = Guid.CreateVersion7(now), SiteId = siteId, CreatedAt = now };
        unit._members.Add(Membership.Create(unit.Id, holderSubjectId, MembershipRole.Holder, null, null, now));
        unit._occupancies.Add(UnitOccupancy.Create(unit.Id, spaceId, from, until, now));
        return unit;
    }

    /// <summary>Suma un integrante o un co-titular. El titular se cambia solo con <see cref="TransferHolder"/>.</summary>
    public Membership AddMember(Guid subjectId, MembershipRole role, DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset now)
    {
        if (role == MembershipRole.Holder)
        {
            throw new DomainValidationException("Role", "El titular se cambia pasando la titularidad.");
        }

        if (_members.Any(m => m.SubjectId == subjectId))
        {
            throw new UnitConflictException(UnitErrorCodes.MembershipConflict, "La persona ya integra la ocupación.");
        }

        if (role == MembershipRole.CoHolder && CoHolder is not null)
        {
            throw new UnitConflictException(UnitErrorCodes.CoHolderTaken, "La ocupación ya tiene co-titular.");
        }

        var membership = Membership.Create(Id, subjectId, role, from, until, now);
        _members.Add(membership);
        return membership;
    }

    /// <summary>Cambia entre integrante y co-titular.</summary>
    public void ChangeRole(Guid membershipId, MembershipRole role, DateTimeOffset now)
    {
        var membership = Find(membershipId);
        if (membership.Role == MembershipRole.Holder || role == MembershipRole.Holder)
        {
            throw new DomainValidationException("Role", "El titular se cambia pasando la titularidad.");
        }

        if (role == MembershipRole.CoHolder && CoHolder is { } current && current.Id != membershipId)
        {
            throw new UnitConflictException(UnitErrorCodes.CoHolderTaken, "La ocupación ya tiene co-titular.");
        }

        membership.Role = role;
        if (role == MembershipRole.CoHolder)
        {
            // Titular y co-titular ya gestionan: no hace falta delegarles.
            foreach (var delegation in _delegations.Where(d => d.SubjectId == membership.SubjectId))
            {
                delegation.Revoke(now);
            }
        }
    }

    /// <summary>Pasa la titularidad a otro integrante en una sola operación: el titular anterior queda como integrante.</summary>
    public void TransferHolder(Guid membershipId, DateTimeOffset now)
    {
        var target = Find(membershipId);
        if (target.Role == MembershipRole.Holder)
        {
            return;
        }

        Holder.Role = MembershipRole.Member;
        target.Role = MembershipRole.Holder;
        foreach (var delegation in _delegations.Where(d => d.SubjectId == target.SubjectId))
        {
            delegation.Revoke(now);
        }
    }

    /// <summary>Quita un integrante (nunca al titular) y revoca sus delegaciones.</summary>
    public void RemoveMember(Guid membershipId, DateTimeOffset now)
    {
        var membership = Find(membershipId);
        if (membership.Role == MembershipRole.Holder)
        {
            throw new UnitConflictException(UnitErrorCodes.HolderRequired, "Pasá la titularidad antes de quitar al titular.");
        }

        _members.Remove(membership);
        _delegations.RemoveAll(d => d.SubjectId == membership.SubjectId);
    }

    public UnitOccupancy Occupy(Guid spaceId, DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset now)
    {
        if (_occupancies.Any(o => o.SpaceId == spaceId))
        {
            throw new UnitConflictException(UnitErrorCodes.OccupancyConflict, "La ocupación ya ocupa ese espacio.");
        }

        var occupancy = UnitOccupancy.Create(Id, spaceId, from, until, now);
        _occupancies.Add(occupancy);
        return occupancy;
    }

    /// <summary>
    /// Deja un espacio. El último no se deja así: la ocupación siempre ocupa al menos uno, y quitarle el último es
    /// eliminarla (lo decide el servicio, que sabe si está en uso).
    /// </summary>
    public void Vacate(Guid occupancyId)
    {
        var occupancy = _occupancies.SingleOrDefault(o => o.Id == occupancyId)
            ?? throw new UnitNotFoundException();
        if (_occupancies.Count == 1)
        {
            throw new InvalidOperationException("El último espacio se quita eliminando la ocupación.");
        }

        _occupancies.Remove(occupancy);
    }

    /// <summary>
    /// Quita los espacios ocupados de esos espacios, aunque sean todos (borrado de espacios con contenido, D-52): sin
    /// espacios, quien llama elimina la ocupación.
    /// </summary>
    public void RemoveSpaces(IReadOnlyCollection<Guid> spaceIds) => _occupancies.RemoveAll(o => spaceIds.Contains(o.SpaceId));

    /// <summary>Si ese espacio ocupado es el único de la ocupación.</summary>
    public bool IsLastOccupancy(Guid occupancyId) => _occupancies.Count == 1 && _occupancies[0].Id == occupancyId;

    /// <summary>
    /// El titular o el co-titular delegan la gestión en un integrante común (D-42). A ellos dos no se les delega: ya
    /// gestionan el grupo.
    /// </summary>
    public Delegation Delegate(Guid subjectId, Guid grantedBy, DateTimeOffset? from, DateTimeOffset? until, DateTimeOffset now)
    {
        if (!_members.Any(m => m.SubjectId == grantedBy && m.Role is MembershipRole.Holder or MembershipRole.CoHolder))
        {
            throw new DomainValidationException("GrantedBy", "Solo el titular o el co-titular delegan la gestión de la ocupación.");
        }

        var delegate_ = _members.SingleOrDefault(m => m.SubjectId == subjectId)
            ?? throw new DomainValidationException("SubjectId", "Solo se delega en un integrante de la ocupación.");
        if (delegate_.Role != MembershipRole.Member)
        {
            throw new DomainValidationException("SubjectId", "El titular y el co-titular ya gestionan la ocupación.");
        }

        var delegation = Delegation.Create(Id, subjectId, grantedBy, from, until, now);
        _delegations.Add(delegation);
        return delegation;
    }

    public void RevokeDelegation(Guid delegationId, DateTimeOffset now) =>
        (_delegations.SingleOrDefault(d => d.Id == delegationId) ?? throw new UnitNotFoundException()).Revoke(now);

    /// <summary>Quién gestiona los permisos del grupo en ese instante: titular, co-titular y delegados vigentes.</summary>
    public IReadOnlyList<Guid> Managers(DateTimeOffset at)
    {
        var managers = _members.Where(m => m.Role is MembershipRole.Holder or MembershipRole.CoHolder).Select(m => m.SubjectId).ToList();
        managers.AddRange(_delegations
            .Where(d => d.InForceAt(at) && _members.Any(m => m.SubjectId == d.SubjectId && m.CurrentAt(at)))
            .Select(d => d.SubjectId));
        return managers.Distinct().ToList();
    }

    /// <summary>Quién ve los permisos de todo el grupo: solo el titular y el co-titular (D-42), no los delegados.</summary>
    public IReadOnlyList<Guid> FullViewers() =>
        _members.Where(m => m.Role is MembershipRole.Holder or MembershipRole.CoHolder).Select(m => m.SubjectId).ToList();

    public bool CanManage(Guid subjectId, DateTimeOffset at) => Managers(at).Contains(subjectId);

    public bool CanSeeAll(Guid subjectId) => FullViewers().Contains(subjectId);

    /// <summary>Lo que el grupo da: cada integrante por cada espacio ocupado, con la intersección de las vigencias.</summary>
    public IReadOnlyList<UnitAccess> Access() =>
        (from member in _members
         from occupancy in _occupancies
         let period = Period.Intersect(member.ValidFrom, member.ValidUntil, occupancy.ValidFrom, occupancy.ValidUntil)
         where period is not null
         select new UnitAccess(member.SubjectId, occupancy.SpaceId, period.Value.From, period.Value.Until)).ToList();

    private Membership Find(Guid membershipId) => _members.SingleOrDefault(m => m.Id == membershipId) ?? throw new UnitNotFoundException();
}

/// <summary>Un conflicto esperado de las reglas del grupo, con su código estable.</summary>
public sealed class UnitConflictException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}

/// <summary>El integrante, la ocupación o la delegación no existe en el grupo.</summary>
public sealed class UnitNotFoundException() : Exception("No existe en la ocupación.");
