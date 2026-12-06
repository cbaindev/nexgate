using NodaTime;
using Nexgate.Data.Occupancy;
using Nexgate.Domain.Occupancy;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Service.Occupancy;

/// <summary>
/// Publica el acceso que da cada reserva (add-common-space-reservations, design decisión 3): en una aprobada, los
/// autorizados y, si el espacio es de alcance everyone, los integrantes vigentes del grupo; en cualquier otro estado,
/// nada. Lo usan las reservas y los grupos (al cambiar integrantes de un grupo con reservas aprobadas).
/// </summary>
internal sealed class ReservationAccessPublisher(
    IReservationStore reservations,
    IUnitStore units,
    ISpaceDirectory spaces,
    IEnumerable<IReservationAccessListener> listeners,
    TimeProvider clock)
{
    public async Task PublishAsync(Reservation reservation, CancellationToken cancellationToken)
    {
        var subjects = new HashSet<Guid>();
        if (reservation.Status == ReservationStatus.Approved)
        {
            subjects.UnionWith(reservation.Guests.Select(g => g.SubjectId));
            var space = await spaces.GetSpaceAsync(reservation.SpaceId, cancellationToken);
            if (space?.ReservationScope == ReservationScopeNames.Everyone && await units.FindAsync(reservation.UnitId, cancellationToken) is { } unit)
            {
                var now = clock.GetUtcNow();
                subjects.UnionWith(unit.Members.Where(m => m.CurrentAt(now) || m.ValidFrom > now).Select(m => m.SubjectId));
            }
        }

        foreach (var listener in listeners)
        {
            await listener.ReservationAccessChangedAsync(reservation.SiteId, reservation.Id, reservation.SpaceId, subjects.ToList(),
                reservation.StartsAt, reservation.EndsAt, cancellationToken);
        }
    }

    /// <summary>Vuelve a publicar las reservas aprobadas que no terminaron; con <paramref name="unitId"/>, solo las de ese grupo.</summary>
    public async Task<int> RepublishAsync(Guid? unitId, CancellationToken cancellationToken)
    {
        var current = await reservations.ApprovedCurrentAsync(unitId, clock.GetUtcNow(), cancellationToken);
        foreach (var reservation in current)
        {
            await PublishAsync(reservation, cancellationToken);
        }

        return current.Count;
    }
}

/// <summary>Reservas de espacios comunes (D-43 y D-44). Las aprueba el administrador; solo aprobadas dan acceso.</summary>
internal sealed class ReservationService(
    IReservationStore store,
    IUnitStore units,
    ISiteReferences sites,
    ISpaceDirectory spaces,
    ISubjectStore subjects,
    ReservationAccessPublisher publisher,
    TimeProvider clock) : IReservationService
{
    public async Task<OccupancyResult<IReadOnlyList<ReservationDto>>> ListAsync(Guid siteId, Guid? spaceId, DateTimeOffset? from,
        DateTimeOffset? to, CancellationToken cancellationToken) =>
        await sites.SiteExistsAsync(siteId, cancellationToken)
            ? OccupancyResult<IReadOnlyList<ReservationDto>>.Ok((await store.ListAsync(siteId, spaceId, from, to, cancellationToken)).Select(ToDto).ToList())
            : OccupancyResult<IReadOnlyList<ReservationDto>>.NotFound();

    public async Task<OccupancyResult<ReservationDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } r ? OccupancyResult<ReservationDto>.Ok(ToDto(r)) : OccupancyResult<ReservationDto>.NotFound();

    public async Task<OccupancyResult<ReservationDto>> RequestAsync(Guid siteId, ReservationInput input, CancellationToken cancellationToken)
    {
        if (await sites.GetTimeZoneAsync(siteId, cancellationToken) is not { } timeZone)
        {
            return OccupancyResult<ReservationDto>.NotFound();
        }

        if (await spaces.GetSpaceAsync(input.SpaceId, cancellationToken) is not { } space || space.SiteId != siteId || !space.ReservationRequired)
        {
            return Invalid(nameof(ReservationInput.SpaceId), "El espacio no requiere reserva en esta propiedad.");
        }

        var now = clock.GetUtcNow();

        // La ocupación sale de la persona (design decisión 3): solo cuentan las vigentes de esta propiedad.
        var unitsOfRequester = (await units.UnitsOfSubjectAsync(input.RequestedBy, cancellationToken))
            .Where(u => u.SiteId == siteId && u.Members.Any(m => m.SubjectId == input.RequestedBy && m.CurrentAt(now)))
            .Select(u => u.Id)
            .ToList();
        Guid unitId;
        switch (unitsOfRequester.Count)
        {
            case 0:
                return Invalid(nameof(ReservationInput.RequestedBy), "La persona no integra ninguna ocupación vigente de la propiedad.",
                    ReservationErrorCodes.RequesterWithoutUnit);
            case 1 when input.UnitId is null || input.UnitId == unitsOfRequester[0]:
                unitId = unitsOfRequester[0];
                break;
            case 1:
                return Invalid(nameof(ReservationInput.UnitId), "La persona no integra esa ocupación.");
            default:
                if (input.UnitId is not { } chosen || !unitsOfRequester.Contains(chosen))
                {
                    return Invalid(nameof(ReservationInput.UnitId), "La persona integra varias ocupaciones: hay que elegir una de ellas.",
                        ReservationErrorCodes.UnitRequired);
                }

                unitId = chosen;
                break;
        }

        Reservation reservation;
        try
        {
            var (startsAt, endsAt) = ReservationSlot.Compute(RulesOf(space), DateTimeZoneProviders.Tzdb[timeZone], input.Date,
                input.StartHour, input.Quantity, now);
            reservation = Reservation.Request(siteId, input.SpaceId, unitId, input.RequestedBy, startsAt, endsAt, now);
        }
        catch (DomainValidationException e)
        {
            return Invalid(e.Field, e.Message);
        }

        store.Add(reservation);
        await store.SaveChangesAsync(cancellationToken);
        return OccupancyResult<ReservationDto>.Ok(ToDto(reservation));
    }

    /// <summary>Reglas de tiempo del espacio; sin unidad (anterior a D-46), por horas, 24 y todo el día.</summary>
    private static ReservationRules RulesOf(SpaceDto space) => space.ReservationUnit switch
    {
        ReservationUnitNames.Days => new ReservationRules(true, space.ReservationMax ?? 1, null, null),
        ReservationUnitNames.Hours => new ReservationRules(false, space.ReservationMax ?? ReservationRuleLimits.MaxHours,
            space.ReservationOpensAt, space.ReservationClosesAt),
        _ => ReservationRules.AllDay
    };

    public Task<OccupancyResult<ReservationDto>> ApproveAsync(Guid id, Guid decidedBy, CancellationToken cancellationToken) =>
        ChangeAsync(id, async r =>
        {
            if (await store.ApprovedOverlapsAsync(r.SpaceId, r.StartsAt, r.EndsAt, r.Id, cancellationToken))
            {
                throw new ReservationConflictException(ReservationErrorCodes.Overlap, "Se pisa con otra reserva aprobada del mismo espacio.");
            }

            r.Approve(decidedBy, clock.GetUtcNow());
        }, cancellationToken);

    public Task<OccupancyResult<ReservationDto>> RejectAsync(Guid id, Guid decidedBy, string? note, CancellationToken cancellationToken) =>
        ChangeAsync(id, r =>
        {
            r.Reject(decidedBy, note, clock.GetUtcNow());
            return Task.CompletedTask;
        }, cancellationToken);

    public Task<OccupancyResult<ReservationDto>> CancelAsync(Guid id, Guid decidedBy, CancellationToken cancellationToken) =>
        ChangeAsync(id, r =>
        {
            r.Cancel(decidedBy, clock.GetUtcNow());
            return Task.CompletedTask;
        }, cancellationToken);

    public Task<OccupancyResult<ReservationDto>> AddGuestAsync(Guid id, Guid subjectId, CancellationToken cancellationToken) =>
        ChangeAsync(id, async r =>
        {
            if (await subjects.FindAsync(subjectId, cancellationToken) is not { } subject || subject.SiteId != r.SiteId)
            {
                throw new DomainValidationException("SubjectId", "La persona no existe en la propiedad.");
            }

            r.AddGuest(subjectId, clock.GetUtcNow());
        }, cancellationToken);

    public Task<OccupancyResult<ReservationDto>> RemoveGuestAsync(Guid id, Guid subjectId, CancellationToken cancellationToken) =>
        ChangeAsync(id, r =>
        {
            r.RemoveGuest(subjectId);
            return Task.CompletedTask;
        }, cancellationToken);

    public Task<int> RepublishAccessAsync(CancellationToken cancellationToken) => publisher.RepublishAsync(null, cancellationToken);

    private async Task<OccupancyResult<ReservationDto>> ChangeAsync(Guid id, Func<Reservation, Task> change, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } reservation)
        {
            return OccupancyResult<ReservationDto>.NotFound();
        }

        try
        {
            await change(reservation);
        }
        catch (DomainValidationException e)
        {
            return Invalid(e.Field, e.Message);
        }
        catch (ReservationConflictException e)
        {
            return OccupancyResult<ReservationDto>.Fail(new OccupancyError(OccupancyErrorKind.Conflict, null, e.Message, e.Code));
        }
        catch (UnitNotFoundException)
        {
            return OccupancyResult<ReservationDto>.NotFound();
        }

        await store.SaveChangesAsync(cancellationToken);
        await publisher.PublishAsync(reservation, cancellationToken);
        return OccupancyResult<ReservationDto>.Ok(ToDto(reservation));
    }

    private static ReservationDto ToDto(Reservation r) =>
        new(r.Id, r.SiteId, r.SpaceId, r.UnitId, r.RequestedBy, r.StartsAt, r.EndsAt, ReservationNames.ToName(r.Status), r.DecidedBy, r.DecidedAt,
            r.DecisionNote, r.Guests.Select(g => g.SubjectId).ToList());

    private static OccupancyResult<ReservationDto> Invalid(string field, string message, string? code = null) =>
        OccupancyResult<ReservationDto>.Fail(new OccupancyError(OccupancyErrorKind.Validation, field, message, code));
}

/// <summary>Grupos para otros módulos: quién integra un grupo (lo usa Access con los espacios con reserva).</summary>
internal sealed class UnitDirectory(IUnitStore units, TimeProvider clock) : IUnitDirectory
{
    public async Task<bool> IsMemberOfAnyUnitAsync(Guid subjectId, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        return (await units.UnitsOfSubjectAsync(subjectId, cancellationToken))
            .Any(u => u.Members.Any(m => m.SubjectId == subjectId && m.CurrentAt(now)));
    }

    public async Task<IReadOnlySet<Guid>> MemberSubjectIdsAsync(Guid siteId, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        return (await units.ListBySiteAsync(siteId, cancellationToken))
            .SelectMany(u => u.Members.Where(m => m.CurrentAt(now)).Select(m => m.SubjectId))
            .ToHashSet();
    }
}
