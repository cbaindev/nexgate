using Nexgate.Domain.Occupancy;
using NodaTime;

namespace Nexgate.Service.Occupancy;

/// <summary>
/// Reglas de tiempo del espacio que se reserva (D-46): por horas, con un máximo de horas y un horario habilitado en la hora
/// de la propiedad (si el cierre no es posterior a la apertura, pasa la medianoche; igual, es todo el día), o por días.
/// </summary>
internal sealed record ReservationRules(bool ByDays, int Max, TimeOnly? OpensAt, TimeOnly? ClosesAt)
{
    /// <summary>Lo que valía antes de D-46: por horas, como mucho 24 y todo el día.</summary>
    public static readonly ReservationRules AllDay = new(false, 24, TimeOnly.MinValue, TimeOnly.MinValue);
}

/// <summary>
/// Franja de una reserva calculada desde el día, la hora de inicio y la cantidad (refine-reservation-requests, design
/// decisión 2). Los campos de los errores son los de la solicitud.
/// </summary>
internal static class ReservationSlot
{
    public const string DateField = "Date";
    public const string StartHourField = "StartHour";
    public const string QuantityField = "Quantity";

    public static (DateTimeOffset StartsAt, DateTimeOffset EndsAt) Compute(ReservationRules rules, DateTimeZone zone, DateOnly date,
        int? startHour, int quantity, DateTimeOffset now)
    {
        if (quantity < 1 || quantity > rules.Max)
        {
            throw new DomainValidationException(QuantityField, rules.ByDays
                ? $"El espacio se reserva por hasta {rules.Max} {(rules.Max == 1 ? "día" : "días")}."
                : $"El espacio se reserva por hasta {rules.Max} {(rules.Max == 1 ? "hora" : "horas")}.");
        }

        var day = LocalDate.FromDateOnly(date);
        Instant start, end;
        if (rules.ByDays)
        {
            if (startHour is not null)
            {
                throw new DomainValidationException(StartHourField, "Por días no se indica la hora: cada día va de 00:00 a 00:00.");
            }

            start = zone.AtStartOfDay(day).ToInstant();
            end = zone.AtStartOfDay(day.PlusDays(quantity)).ToInstant();
        }
        else
        {
            if (startHour is not { } hour || hour < 0 || hour > 23)
            {
                throw new DomainValidationException(StartHourField, "Por horas, la hora de inicio es obligatoria (de 0 a 23).");
            }

            var mapping = zone.MapLocal(day.At(new LocalTime(hour, 0)));
            if (mapping.Count == 0)
            {
                throw new DomainValidationException(StartHourField, "Esa hora no existe ese día en la propiedad por el cambio de horario.");
            }

            // Ambigua (se repite al atrasar el reloj): el primer instante. La duración es tiempo transcurrido.
            start = mapping.First().ToInstant();
            end = start + Duration.FromHours(quantity);
            CheckSchedule(rules, zone, day, hour, start, end);
        }

        if (start < Instant.FromDateTimeOffset(now))
        {
            throw new DomainValidationException(DateField, "La reserva no puede empezar en el pasado.");
        }

        return (start.ToDateTimeOffset(), end.ToDateTimeOffset());
    }

    private static void CheckSchedule(ReservationRules rules, DateTimeZone zone, LocalDate day, int hour, Instant start, Instant end)
    {
        var opens = rules.OpensAt ?? TimeOnly.MinValue;
        var closes = rules.ClosesAt ?? TimeOnly.MinValue;
        if (opens == closes)
        {
            return;
        }

        var crossesMidnight = closes < opens;
        // En un horario que pasa la medianoche, una hora anterior a la apertura es la madrugada del día elegido: cuenta
        // contra la apertura del día anterior.
        var openDay = crossesMidnight && hour < opens.Hour ? day.PlusDays(-1) : day;
        var closeDay = crossesMidnight ? openDay.PlusDays(1) : openDay;
        var openAt = zone.AtLeniently(openDay.At(LocalTime.FromTimeOnly(opens))).ToInstant();
        var closeAt = zone.AtLeniently(closeDay.At(LocalTime.FromTimeOnly(closes))).ToInstant();
        if (start < openAt || end > closeAt)
        {
            throw new DomainValidationException(StartHourField,
                $"La reserva tiene que entrar en el horario del espacio, de {opens:HH:mm} a {closes:HH:mm}.");
        }
    }
}
