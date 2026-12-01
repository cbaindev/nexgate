using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Domain.Occupancy;

public enum ReservationStatus
{
    Pending,
    Approved,
    Rejected,
    Cancelled
}

public static class ReservationNames
{
    public static string ToName(ReservationStatus status) => status switch
    {
        ReservationStatus.Approved => ReservationStatusNames.Approved,
        ReservationStatus.Rejected => ReservationStatusNames.Rejected,
        ReservationStatus.Cancelled => ReservationStatusNames.Cancelled,
        _ => ReservationStatusNames.Pending
    };

    public static ReservationStatus Parse(string value) => value switch
    {
        ReservationStatusNames.Approved => ReservationStatus.Approved,
        ReservationStatusNames.Rejected => ReservationStatus.Rejected,
        ReservationStatusNames.Cancelled => ReservationStatus.Cancelled,
        _ => ReservationStatus.Pending
    };
}

/// <summary>Persona autorizada a ir a una reserva (un invitado, registrado en la propiedad).</summary>
public sealed class ReservationGuest
{
    private ReservationGuest()
    {
    }

    public Guid Id { get; private set; }

    public Guid OrganizationId { get; private set; }

    public Guid ReservationId { get; private set; }

    public Guid SubjectId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    internal static ReservationGuest Create(Guid reservationId, Guid subjectId, DateTimeOffset now) =>
        new() { Id = Guid.CreateVersion7(now), ReservationId = reservationId, SubjectId = subjectId, CreatedAt = now };
}

/// <summary>
/// Reserva de un espacio común que la requiere (D-43, D-44): un grupo la pide para un turno, queda pendiente hasta que
/// el administrador la aprueba o la rechaza, y se puede cancelar. Solo aprobada da acceso, y solo en su horario.
/// </summary>
public sealed class Reservation
{
    public static readonly TimeSpan MaxDuration = TimeSpan.FromHours(24);

    private readonly List<ReservationGuest> _guests = [];

    private Reservation()
    {
    }

    public Guid Id { get; private set; }

    public Guid OrganizationId { get; private set; }

    public Guid SiteId { get; private set; }

    public Guid SpaceId { get; private set; }

    public Guid UnitId { get; private set; }

    /// <summary>El integrante del grupo que la pidió.</summary>
    public Guid RequestedBy { get; private set; }

    public DateTimeOffset StartsAt { get; private set; }

    public DateTimeOffset EndsAt { get; private set; }

    public ReservationStatus Status { get; private set; }

    public Guid? DecidedBy { get; private set; }

    public DateTimeOffset? DecidedAt { get; private set; }

    public string? DecisionNote { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public IReadOnlyList<ReservationGuest> Guests => _guests;

    public bool Overlaps(DateTimeOffset start, DateTimeOffset end) => StartsAt < end && start < EndsAt;

    public static Reservation Request(Guid siteId, Guid spaceId, Guid unitId, Guid requestedBy, DateTimeOffset startsAt, DateTimeOffset endsAt,
        DateTimeOffset now)
    {
        if (endsAt <= startsAt)
        {
            throw new DomainValidationException(nameof(EndsAt), "El fin de la reserva tiene que ser posterior al inicio.");
        }

        if (endsAt - startsAt > MaxDuration)
        {
            throw new DomainValidationException(nameof(EndsAt), "Una reserva dura como mucho 24 horas.");
        }

        return new Reservation
        {
            Id = Guid.CreateVersion7(now),
            SiteId = siteId,
            SpaceId = spaceId,
            UnitId = unitId,
            RequestedBy = requestedBy,
            StartsAt = startsAt,
            EndsAt = endsAt,
            Status = ReservationStatus.Pending,
            CreatedAt = now
        };
    }

    public void Approve(Guid decidedBy, DateTimeOffset now) => Decide(ReservationStatus.Approved, decidedBy, null, now, ReservationStatus.Pending);

    public void Reject(Guid decidedBy, string? note, DateTimeOffset now)
    {
        var trimmed = note?.Trim();
        if (trimmed is { Length: > ReservationLimits.NoteMaxLength })
        {
            throw new DomainValidationException("Note", $"El motivo no puede superar {ReservationLimits.NoteMaxLength} caracteres.");
        }

        Decide(ReservationStatus.Rejected, decidedBy, string.IsNullOrEmpty(trimmed) ? null : trimmed, now, ReservationStatus.Pending);
    }

    public void Cancel(Guid decidedBy, DateTimeOffset now) =>
        Decide(ReservationStatus.Cancelled, decidedBy, null, now, ReservationStatus.Pending, ReservationStatus.Approved);

    public void AddGuest(Guid subjectId, DateTimeOffset now)
    {
        EnsureOpen();
        if (_guests.Any(g => g.SubjectId == subjectId))
        {
            throw new ReservationConflictException(ReservationErrorCodes.GuestConflict, "La persona ya está autorizada en la reserva.");
        }

        _guests.Add(ReservationGuest.Create(Id, subjectId, now));
    }

    public void RemoveGuest(Guid subjectId)
    {
        EnsureOpen();
        var guest = _guests.SingleOrDefault(g => g.SubjectId == subjectId) ?? throw new UnitNotFoundException();
        _guests.Remove(guest);
    }

    private void EnsureOpen()
    {
        if (Status is ReservationStatus.Rejected or ReservationStatus.Cancelled)
        {
            throw new ReservationConflictException(ReservationErrorCodes.State, "La reserva ya está rechazada o cancelada.");
        }
    }

    private void Decide(ReservationStatus to, Guid decidedBy, string? note, DateTimeOffset now, params ReservationStatus[] from)
    {
        if (!from.Contains(Status))
        {
            throw new ReservationConflictException(ReservationErrorCodes.State,
                $"Una reserva {ReservationNames.ToName(Status)} no se puede pasar a {ReservationNames.ToName(to)}.");
        }

        Status = to;
        DecidedBy = decidedBy;
        DecidedAt = now;
        DecisionNote = note;
    }
}

/// <summary>Un conflicto esperado de las reglas de la reserva, con su código estable.</summary>
public sealed class ReservationConflictException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}
