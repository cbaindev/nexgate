using Nexgate.Domain.Occupancy;
using Nexgate.Service.Occupancy;
using NodaTime;

namespace Nexgate.Test.Api;

/// <summary>Reglas de la reserva (add-common-space-reservations y refine-reservation-requests), sin base de datos.</summary>
public class ReservationsUnitTests
{
    private static readonly DateTimeOffset Now = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset Start = Now.AddDays(2).AddHours(18);

    private static readonly DateTimeZone Cordoba = DateTimeZoneProviders.Tzdb["America/Argentina/Cordoba"];
    private static readonly DateTimeZone NewYork = DateTimeZoneProviders.Tzdb["America/New_York"];

    // El SUM: por horas, como mucho 8, de 10:00 a 02:00.
    private static readonly ReservationRules Sum = new(false, 8, new TimeOnly(10, 0), new TimeOnly(2, 0));
    private static readonly DateOnly Saturday = new(2030, 1, 5);

    private static Reservation NewReservation(DateTimeOffset? end = null) =>
        Reservation.Request(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Start, end ?? Start.AddHours(2), Now);

    private static (DateTimeOffset StartsAt, DateTimeOffset EndsAt) SumSlot(int startHour, int hours, DateOnly? date = null) =>
        ReservationSlot.Compute(Sum, Cordoba, date ?? Saturday, startHour, hours, Now);

    private static string RejectedField(Action compute) => Assert.Throws<DomainValidationException>(compute).Field;

    [Fact]
    public void A_reservation_ends_after_it_starts_and_its_length_is_limited_by_the_space()
    {
        Assert.Equal(ReservationStatus.Pending, NewReservation().Status);
        Assert.Throws<DomainValidationException>(() => NewReservation(Start));
        Assert.Equal(Start.AddDays(3), NewReservation(Start.AddDays(3)).EndsAt);
    }

    [Fact]
    public void The_slot_is_computed_in_the_site_time_zone_and_may_cross_midnight()
    {
        var (startsAt, endsAt) = SumSlot(20, 6);

        Assert.Equal(new DateTimeOffset(2030, 1, 5, 20, 0, 0, TimeSpan.FromHours(-3)), startsAt);
        Assert.Equal(new DateTimeOffset(2030, 1, 6, 2, 0, 0, TimeSpan.FromHours(-3)), endsAt);
    }

    [Fact]
    public void The_slot_ends_at_most_at_the_closing_hour()
    {
        Assert.Equal(new DateTimeOffset(2030, 1, 6, 2, 0, 0, TimeSpan.FromHours(-3)), SumSlot(22, 4).EndsAt);
        Assert.Equal("StartHour", RejectedField(() => SumSlot(23, 4)));
        Assert.Equal("StartHour", RejectedField(() => SumSlot(9, 1)));
        Assert.Equal("Quantity", RejectedField(() => SumSlot(10, 9)));
        Assert.Equal("Quantity", RejectedField(() => SumSlot(10, 0)));
    }

    [Fact]
    public void Early_hours_count_as_the_small_hours_of_the_chosen_day()
    {
        // "El sábado a la 1" es la madrugada del sábado, contra la apertura del viernes a las 10.
        Assert.Equal(new DateTimeOffset(2030, 1, 5, 1, 0, 0, TimeSpan.FromHours(-3)), SumSlot(1, 1).StartsAt);
        Assert.Equal("StartHour", RejectedField(() => SumSlot(2, 1)));
        Assert.Equal("StartHour", RejectedField(() => SumSlot(1, 2)));
    }

    [Fact]
    public void A_schedule_that_does_not_cross_midnight_ends_the_same_day()
    {
        var office = new ReservationRules(false, 4, new TimeOnly(10, 0), new TimeOnly(18, 0));

        Assert.Equal(new DateTimeOffset(2030, 1, 5, 18, 0, 0, TimeSpan.FromHours(-3)),
            ReservationSlot.Compute(office, Cordoba, Saturday, 16, 2, Now).EndsAt);
        Assert.Throws<DomainValidationException>(() => ReservationSlot.Compute(office, Cordoba, Saturday, 17, 2, Now));
        Assert.Throws<DomainValidationException>(() => ReservationSlot.Compute(office, Cordoba, Saturday, 8, 2, Now));
    }

    [Fact]
    public void A_daylight_saving_change_keeps_the_duration_and_a_missing_hour_is_rejected()
    {
        var allDay = ReservationRules.AllDay;
        var springForward = new DateOnly(2030, 3, 10);
        var fallBack = new DateOnly(2030, 11, 3);

        var (startsAt, endsAt) = ReservationSlot.Compute(allDay, NewYork, springForward, 1, 3, Now);

        Assert.Equal(TimeSpan.FromHours(3), endsAt - startsAt);
        Assert.Equal(new DateTimeOffset(2030, 3, 10, 5, 0, 0, TimeSpan.FromHours(-4)), endsAt);
        Assert.Equal("StartHour", RejectedField(() => ReservationSlot.Compute(allDay, NewYork, springForward, 2, 1, Now)));
        // La 1 se repite al atrasar el reloj: se toma el primer instante.
        Assert.Equal(new DateTimeOffset(2030, 11, 3, 1, 0, 0, TimeSpan.FromHours(-4)),
            ReservationSlot.Compute(allDay, NewYork, fallBack, 1, 1, Now).StartsAt);
    }

    [Fact]
    public void By_days_each_day_goes_from_midnight_to_midnight()
    {
        var quincho = new ReservationRules(true, 2, null, null);

        var (startsAt, endsAt) = ReservationSlot.Compute(quincho, Cordoba, Saturday, null, 2, Now);

        Assert.Equal(new DateTimeOffset(2030, 1, 5, 0, 0, 0, TimeSpan.FromHours(-3)), startsAt);
        Assert.Equal(new DateTimeOffset(2030, 1, 7, 0, 0, 0, TimeSpan.FromHours(-3)), endsAt);
        Assert.Equal("Quantity", RejectedField(() => ReservationSlot.Compute(quincho, Cordoba, Saturday, null, 3, Now)));
        Assert.Equal("StartHour", RejectedField(() => ReservationSlot.Compute(quincho, Cordoba, Saturday, 10, 1, Now)));
    }

    [Fact]
    public void A_slot_cannot_start_in_the_past()
    {
        var later = new DateTimeOffset(2030, 1, 5, 21, 0, 0, TimeSpan.FromHours(-3));

        Assert.Equal("Date", RejectedField(() => ReservationSlot.Compute(Sum, Cordoba, Saturday, 20, 2, later)));
        Assert.Equal("StartHour", RejectedField(() => ReservationSlot.Compute(Sum, Cordoba, Saturday, null, 2, Now)));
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
