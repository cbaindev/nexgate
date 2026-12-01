using Nexgate.Domain.Occupancy;

namespace Nexgate.Test.Api;

/// <summary>Reglas de la reserva (add-common-space-reservations), sin base de datos.</summary>
public class ReservationsUnitTests
{
    private static readonly DateTimeOffset Now = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset Start = Now.AddDays(2).AddHours(18);

    private static Reservation NewReservation(DateTimeOffset? end = null) =>
        Reservation.Request(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Start, end ?? Start.AddHours(2), Now);

    [Fact]
    public void A_reservation_ends_after_it_starts_and_lasts_at_most_a_day()
    {
        Assert.Equal(ReservationStatus.Pending, NewReservation().Status);
        Assert.Throws<DomainValidationException>(() => NewReservation(Start));
        Assert.Throws<DomainValidationException>(() => NewReservation(Start.AddHours(24).AddMinutes(1)));
        Assert.Equal(Start.AddHours(24), NewReservation(Start.AddHours(24)).EndsAt);
    }

    [Fact]
    public void Only_a_pending_reservation_is_decided_and_a_closed_one_is_not_cancelled()
    {
        var approved = NewReservation();
        approved.Approve(Guid.NewGuid(), Now);
        var rejected = NewReservation();
        rejected.Reject(Guid.NewGuid(), "No", Now);

        Assert.Throws<ReservationConflictException>(() => approved.Reject(Guid.NewGuid(), null, Now));
        approved.Cancel(Guid.NewGuid(), Now);
        Assert.Equal(ReservationStatus.Cancelled, approved.Status);
        Assert.Throws<ReservationConflictException>(() => rejected.Cancel(Guid.NewGuid(), Now));
        Assert.Throws<ReservationConflictException>(() => rejected.Approve(Guid.NewGuid(), Now));
    }

    [Fact]
    public void A_guest_is_authorized_once()
    {
        var reservation = NewReservation();
        var guest = Guid.NewGuid();
        reservation.AddGuest(guest, Now);

        Assert.Throws<ReservationConflictException>(() => reservation.AddGuest(guest, Now));
        reservation.RemoveGuest(guest);
        Assert.Empty(reservation.Guests);
    }
}
