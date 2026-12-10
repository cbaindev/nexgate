using Nexgate.Data.Occupancy;
using Nexgate.Domain.Occupancy;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.Spaces.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Service.Occupancy;

/// <summary>
/// Ocupaciones (add-occupancy-model y define-occupancies-in-spaces, D-42 y D-47). Después de cada cambio de integrantes u ocupaciones avisa a los
/// <see cref="IGroupAccessListener"/> con el conjunto completo de lo que da el grupo; no hay transacción compartida, y un
/// paso de <c>migrate</c> lo vuelve a aplicar (design, decisión 2).
/// </summary>
internal sealed class UnitService(
    IUnitStore store,
    ISubjectStore subjects,
    ISiteReferences sites,
    ISpaceDirectory spaces,
    IEnumerable<IGroupAccessListener> listeners,
    IReservationStore reservations,
    ReservationAccessPublisher reservationAccess,
    TimeProvider clock) : IUnitService
{
    public async Task<OccupancyResult<IReadOnlyList<UnitDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken) =>
        await sites.SiteExistsAsync(siteId, cancellationToken)
            ? OccupancyResult<IReadOnlyList<UnitDto>>.Ok((await store.ListBySiteAsync(siteId, cancellationToken)).Select(ToDto).ToList())
            : OccupancyResult<IReadOnlyList<UnitDto>>.NotFound();

    public async Task<OccupancyResult<UnitDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } unit ? OccupancyResult<UnitDto>.Ok(ToDto(unit)) : OccupancyResult<UnitDto>.NotFound();

    public async Task<OccupancyResult<UnitDto>> CreateAsync(Guid siteId, UnitInput input, CancellationToken cancellationToken)
    {
        if (!await sites.SiteExistsAsync(siteId, cancellationToken))
        {
            return OccupancyResult<UnitDto>.NotFound();
        }

        if (!await SubjectOfSiteAsync(input.HolderSubjectId, siteId, cancellationToken))
        {
            return Invalid<UnitDto>(nameof(UnitInput.HolderSubjectId), "La persona no existe en la propiedad.");
        }

        if (await OccupiableSpaceErrorAsync(input.SpaceId, siteId, cancellationToken) is { } spaceError)
        {
            return Invalid<UnitDto>(nameof(UnitInput.SpaceId), spaceError);
        }

        Unit unit;
        try
        {
            unit = Unit.Create(siteId, input.HolderSubjectId, input.SpaceId, input.ValidFrom, input.ValidUntil, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return Invalid<UnitDto>(e.Field, e.Message);
        }

        store.Add(unit);
        return await SaveAsync(unit, cancellationToken);
    }

    public async Task<OccupancyResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } unit)
        {
            return OccupancyResult<Guid>.NotFound();
        }

        if (unit.Members.Count > 1 || unit.Occupancies.Count > 0 || unit.Delegations.Count > 0
            || await reservations.UnitHasReservationsAsync(id, cancellationToken))
        {
            return OccupancyResult<Guid>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null,
                "La ocupación tiene integrantes, espacios ocupados o delegaciones: quitalos antes de eliminarla.", UnitErrorCodes.UnitInUse));
        }

        var siteId = unit.SiteId;
        store.Remove(unit);
        await store.SaveChangesAsync(cancellationToken);
        await NotifyAsync(siteId, id, [], cancellationToken);
        return OccupancyResult<Guid>.Ok(id);
    }

    public async Task<OccupancyResult<UnitDto>> AddMemberAsync(Guid id, MemberInput input, CancellationToken cancellationToken) =>
        await ChangeAsync(id, async unit =>
        {
            if (!await SubjectOfSiteAsync(input.SubjectId, unit.SiteId, cancellationToken))
            {
                throw new DomainValidationException(nameof(MemberInput.SubjectId), "La persona no existe en la propiedad.");
            }

            if (!UnitNames.TryParseRole(input.Role ?? MembershipRoleNames.Member, out var role))
            {
                throw new DomainValidationException(nameof(MemberInput.Role), "Rol inválido: co_holder o member.");
            }

            unit.AddMember(input.SubjectId, role, input.ValidFrom, input.ValidUntil, clock.GetUtcNow());
        }, cancellationToken);

    public async Task<OccupancyResult<UnitDto>> ChangeRoleAsync(Guid id, Guid membershipId, string? role, CancellationToken cancellationToken) =>
        await ChangeAsync(id, unit =>
        {
            if (!UnitNames.TryParseRole(role, out var parsed))
            {
                throw new DomainValidationException("Role", "Rol inválido: co_holder o member.");
            }

            unit.ChangeRole(membershipId, parsed, clock.GetUtcNow());
            return Task.CompletedTask;
        }, cancellationToken, notify: false);

    public async Task<OccupancyResult<UnitDto>> TransferHolderAsync(Guid id, Guid membershipId, CancellationToken cancellationToken) =>
        await ChangeAsync(id, unit =>
        {
            unit.TransferHolder(membershipId, clock.GetUtcNow());
            return Task.CompletedTask;
        }, cancellationToken, notify: false);

    public async Task<OccupancyResult<UnitDto>> RemoveMemberAsync(Guid id, Guid membershipId, CancellationToken cancellationToken) =>
        await ChangeAsync(id, unit =>
        {
            unit.RemoveMember(membershipId, clock.GetUtcNow());
            return Task.CompletedTask;
        }, cancellationToken);

    public async Task<OccupancyResult<UnitDto>> OccupyAsync(Guid id, OccupancyInput input, CancellationToken cancellationToken) =>
        await ChangeAsync(id, async unit =>
        {
            if (await OccupiableSpaceErrorAsync(input.SpaceId, unit.SiteId, cancellationToken) is { } spaceError)
            {
                throw new DomainValidationException(nameof(OccupancyInput.SpaceId), spaceError);
            }

            unit.Occupy(input.SpaceId, input.ValidFrom, input.ValidUntil, clock.GetUtcNow());
        }, cancellationToken);

    public async Task<OccupancyResult<UnitDto?>> VacateAsync(Guid id, Guid occupancyId, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } unit)
        {
            return OccupancyResult<UnitDto?>.NotFound();
        }

        if (!unit.IsLastOccupancy(occupancyId))
        {
            var changed = await ChangeAsync(id, u =>
            {
                u.Vacate(occupancyId);
                return Task.CompletedTask;
            }, cancellationToken);
            return changed.Error is null ? OccupancyResult<UnitDto?>.Ok(changed.Value) : OccupancyResult<UnitDto?>.Fail(changed.Error);
        }

        // El último espacio se lleva la ocupación, con sus integrantes y delegaciones (D-47), salvo que esté en uso.
        if (await reservations.UnitHasReservationsAsync(id, cancellationToken))
        {
            return OccupancyResult<UnitDto?>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null,
                "La ocupación tiene reservas: no se le puede quitar su último espacio.", UnitErrorCodes.UnitInUse));
        }

        var siteId = unit.SiteId;
        store.Remove(unit);
        await store.SaveChangesAsync(cancellationToken);
        await NotifyAsync(siteId, id, [], cancellationToken);
        return OccupancyResult<UnitDto?>.Ok(null);
    }

    public async Task<OccupancyResult<UnitDto>> DelegateAsync(Guid id, DelegationInput input, CancellationToken cancellationToken) =>
        await ChangeAsync(id, unit =>
        {
            unit.Delegate(input.SubjectId, input.GrantedBy, input.ValidFrom, input.ValidUntil, clock.GetUtcNow());
            return Task.CompletedTask;
        }, cancellationToken, notify: false);

    public async Task<OccupancyResult<UnitDto>> RevokeDelegationAsync(Guid id, Guid delegationId, CancellationToken cancellationToken) =>
        await ChangeAsync(id, unit =>
        {
            unit.RevokeDelegation(delegationId, clock.GetUtcNow());
            return Task.CompletedTask;
        }, cancellationToken, notify: false);

    public async Task<OccupancyResult<UnitManagersDto>> ManagersAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } unit
            ? OccupancyResult<UnitManagersDto>.Ok(new UnitManagersDto(unit.Managers(clock.GetUtcNow()), unit.FullViewers()))
            : OccupancyResult<UnitManagersDto>.NotFound();

    public async Task<IReadOnlyList<SubjectUnitDto>> UnitsOfSubjectAsync(Guid subjectId, CancellationToken cancellationToken) =>
        (await store.UnitsOfSubjectAsync(subjectId, cancellationToken))
        .Select(u => new SubjectUnitDto(u.Id, UnitNames.ToName(u.Members.Single(m => m.SubjectId == subjectId).Role), u.Holder.SubjectId,
            u.Occupancies.OrderBy(o => o.CreatedAt).Select(o => o.SpaceId).ToList()))
        .ToList();

    public async Task<int> RepublishAccessAsync(CancellationToken cancellationToken)
    {
        var units = await store.ListAllAsync(cancellationToken);
        foreach (var unit in units)
        {
            await NotifyAsync(unit.SiteId, unit.Id, unit.Access(), cancellationToken);
        }

        return units.Count;
    }

    private async Task<OccupancyResult<UnitDto>> ChangeAsync(Guid id, Func<Unit, Task> change, CancellationToken cancellationToken, bool notify = true)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } unit)
        {
            return OccupancyResult<UnitDto>.NotFound();
        }

        try
        {
            await change(unit);
        }
        catch (DomainValidationException e)
        {
            return Invalid<UnitDto>(e.Field, e.Message);
        }
        catch (UnitConflictException e)
        {
            return OccupancyResult<UnitDto>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null, e.Message, e.Code));
        }
        catch (UnitNotFoundException)
        {
            return OccupancyResult<UnitDto>.NotFound();
        }

        return await SaveAsync(unit, cancellationToken, notify);
    }

    private async Task<OccupancyResult<UnitDto>> SaveAsync(Unit unit, CancellationToken cancellationToken, bool notify = true)
    {
        switch (await store.SaveChangesAsync(cancellationToken))
        {
            case UnitSaveOutcome.MembershipConflict:
                return OccupancyResult<UnitDto>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null, "La persona ya integra la ocupación.",
                    UnitErrorCodes.MembershipConflict));
            case UnitSaveOutcome.OccupancyConflict:
                return OccupancyResult<UnitDto>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null, "La ocupación ya ocupa ese espacio.",
                    UnitErrorCodes.OccupancyConflict));
        }

        if (notify)
        {
            await NotifyAsync(unit.SiteId, unit.Id, unit.Access(), cancellationToken);
            // Con alcance everyone, las reservas aprobadas del grupo dan acceso a sus integrantes vigentes.
            await reservationAccess.RepublishAsync(unit.Id, cancellationToken);
        }

        return OccupancyResult<UnitDto>.Ok(ToDto(unit));
    }

    private async Task NotifyAsync(Guid siteId, Guid unitId, IReadOnlyList<UnitAccess> access, CancellationToken cancellationToken)
    {
        var payload = access.Select(a => new GroupAccess(a.SubjectId, a.SpaceId, a.ValidFrom, a.ValidUntil)).ToList();
        foreach (var listener in listeners)
        {
            await listener.GroupAccessChangedAsync(siteId, unitId, payload, cancellationToken);
        }
    }

    private async Task<bool> SubjectOfSiteAsync(Guid subjectId, Guid siteId, CancellationToken cancellationToken) =>
        await subjects.FindAsync(subjectId, cancellationToken) is { } subject && subject.SiteId == siteId;

    private UnitDto ToDto(Unit unit)
    {
        var now = clock.GetUtcNow();
        return new UnitDto(unit.Id, unit.SiteId, unit.Holder.SubjectId,
            unit.Members.OrderBy(m => m.Role).ThenBy(m => m.CreatedAt)
                .Select(m => new UnitMemberDto(m.Id, m.SubjectId, UnitNames.ToName(m.Role), m.ValidFrom, m.ValidUntil)).ToList(),
            unit.Occupancies.OrderBy(o => o.CreatedAt).Select(o => new UnitOccupancyDto(o.Id, o.SpaceId, o.ValidFrom, o.ValidUntil)).ToList(),
            unit.Delegations.OrderBy(d => d.CreatedAt)
                .Select(d => new UnitDelegationDto(d.Id, d.SubjectId, d.GrantedBy, d.ValidFrom, d.ValidUntil, d.RevokedAt, d.InForceAt(now)))
                .ToList());
    }

    private static OccupancyResult<T> Invalid<T>(string field, string message) =>
        OccupancyResult<T>.Fail(new OccupancyError(OccupancyErrorKind.Validation, field, message));

    /// <summary>
    /// Una ocupación ocupa un espacio de su propiedad que no es común ni la raíz (D-47); null si se puede, o el motivo.
    /// </summary>
    private async Task<string?> OccupiableSpaceErrorAsync(Guid spaceId, Guid siteId, CancellationToken cancellationToken) =>
        await spaces.GetSpaceAsync(spaceId, cancellationToken) switch
        {
            null => "El espacio no existe en la propiedad.",
            { } space when space.SiteId != siteId => "El espacio no existe en la propiedad.",
            { IsCommon: true } => "Un espacio común no se ocupa: se usa con permisos o reservas.",
            { ParentId: null } => "La raíz de la propiedad no se ocupa: elegí un espacio dentro de ella.",
            _ => null
        };
}

/// <summary>Un espacio que ocupa un grupo no se elimina (D-38: lo de un módulo que otro usa queda protegido).</summary>
internal sealed class OccupiedSpaceUsage(IUnitStore units, IReservationStore reservations) : ISpaceUsage
{
    public async Task<bool> IsUsedAsync(Guid spaceId, CancellationToken cancellationToken) =>
        await units.SpaceIsOccupiedAsync(spaceId, cancellationToken) || await reservations.SpaceHasReservationsAsync(spaceId, cancellationToken);
}

/// <summary>
/// Borrado de espacios con contenido (D-52): quita los espacios borrados de las ocupaciones, elimina las que quedan sin
/// espacios (D-47) y las reservas de esos espacios o de esas ocupaciones, y avisa a los listeners para que quiten el
/// acceso que daban. Todo corre en la transacción compartida del borrado.
/// </summary>
internal sealed class OccupancySpaceDeletion(
    IUnitStore units,
    IReservationStore reservations,
    IEnumerable<IGroupAccessListener> groupListeners,
    IEnumerable<IReservationAccessListener> reservationListeners) : ISpaceDeletionParticipant
{
    public async Task<IReadOnlyDictionary<string, int>> CountAsync(SpaceDeletionSet set, CancellationToken cancellationToken)
    {
        var (affected, removed) = await UnitsAsync(set, cancellationToken);
        var reserved = await reservations.OfSpacesOrUnitsAsync(set.SpaceIds, removed.Select(u => u.Id).ToList(), cancellationToken);
        return new Dictionary<string, int>
        {
            [SpaceDeletionCounts.AffectedOccupancies] = affected.Count,
            [SpaceDeletionCounts.RemovedOccupancies] = removed.Count,
            [SpaceDeletionCounts.Reservations] = reserved.Count
        };
    }

    public async Task DeleteAsync(SpaceDeletionSet set, CancellationToken cancellationToken)
    {
        var (affected, removed) = await UnitsAsync(set, cancellationToken);
        var reserved = await reservations.OfSpacesOrUnitsAsync(set.SpaceIds, removed.Select(u => u.Id).ToList(), cancellationToken);
        foreach (var reservation in reserved)
        {
            reservations.Remove(reservation);
        }

        await reservations.SaveChangesAsync(cancellationToken);
        foreach (var reservation in reserved)
        {
            foreach (var listener in reservationListeners)
            {
                await listener.ReservationAccessChangedAsync(reservation.SiteId, reservation.Id, reservation.SpaceId, [],
                    reservation.StartsAt, reservation.EndsAt, cancellationToken);
            }
        }

        foreach (var unit in affected)
        {
            unit.RemoveSpaces(set.SpaceIds);
        }

        foreach (var unit in removed)
        {
            units.Remove(unit);
        }

        await units.SaveChangesAsync(cancellationToken);
        foreach (var unit in affected.Concat(removed))
        {
            var access = removed.Contains(unit)
                ? []
                : unit.Access().Select(a => new GroupAccess(a.SubjectId, a.SpaceId, a.ValidFrom, a.ValidUntil)).ToList();
            foreach (var listener in groupListeners)
            {
                await listener.GroupAccessChangedAsync(unit.SiteId, unit.Id, access, cancellationToken);
            }
        }
    }

    /// <summary>Las ocupaciones que conservan algún espacio y las que se quedan sin ninguno.</summary>
    private async Task<(List<Unit> Affected, List<Unit> Removed)> UnitsAsync(SpaceDeletionSet set, CancellationToken cancellationToken)
    {
        var occupying = await units.OccupyingAnyAsync(set.SpaceIds, cancellationToken);
        var deleted = set.SpaceIds.ToHashSet();
        var removed = occupying.Where(u => u.Occupancies.All(o => deleted.Contains(o.SpaceId))).ToList();
        return (occupying.Except(removed).ToList(), removed);
    }
}
