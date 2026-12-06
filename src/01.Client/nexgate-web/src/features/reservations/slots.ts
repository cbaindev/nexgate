import type { TFunction } from 'i18next'
import { toSiteInstant } from '@/lib/zoned-time'

/**
 * Reglas de tiempo de un espacio con reserva (refine-reservation-requests, D-46), las mismas que aplica la API: por horas,
 * con un máximo y un horario habilitado en la hora de la propiedad que puede pasar la medianoche, o por días.
 */
export interface ReservationRules {
  unit: 'hours' | 'days'
  max: number
  /** Hora entera de apertura y de cierre (0 a 23). Iguales, es todo el día; cierre menor, pasa la medianoche. */
  opens: number
  closes: number
}

const hourMs = 3_600_000

/** Hora entera de un `TimeOnly` de la API (`10:00:00`). */
function hourOf(value: string | null | undefined): number {
  return value ? Number(value.slice(0, 2)) : 0
}

/** Reglas del espacio; sin unidad (anterior a D-46), por horas, 24 y todo el día, como la API. */
export function rulesOf(space: {
  reservationUnit?: string | null
  reservationMax?: number | null
  reservationOpensAt?: string | null
  reservationClosesAt?: string | null
}): ReservationRules {
  if (space.reservationUnit === 'days') {
    return { unit: 'days', max: space.reservationMax ?? 1, opens: 0, closes: 0 }
  }

  return {
    unit: 'hours',
    max: space.reservationMax ?? 24,
    opens: hourOf(space.reservationOpensAt),
    closes: hourOf(space.reservationClosesAt),
  }
}

/** Horas que dura el horario habilitado (24 si es todo el día). */
function windowLength(rules: ReservationRules): number {
  return rules.opens === rules.closes ? 24 : (rules.closes - rules.opens + 24) % 24
}

/** Horas de inicio posibles, en el orden del horario (de 10 a 02: 10, 11, …, 23, 0, 1). */
export function startHours(rules: ReservationRules): number[] {
  return Array.from({ length: windowLength(rules) }, (_, k) => (rules.opens + k) % 24)
}

/** Cuántas horas se pueden pedir desde esa hora: hasta el cierre, sin pasar el máximo. */
export function maxHoursFrom(rules: ReservationRules, hour: number): number {
  if (rules.opens === rules.closes) return rules.max
  return Math.max(0, Math.min(rules.max, windowLength(rules) - ((hour - rules.opens + 24) % 24)))
}

const pad = (n: number) => String(n).padStart(2, '0')

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * Franja que va a calcular la API: por horas, desde el día a esa hora y la cantidad en tiempo transcurrido; por días, de
 * 00:00 a 00:00. Una hora de la madrugada en un horario que pasa la medianoche es la del día elegido.
 */
export function slotOf(rules: ReservationRules, date: string, hour: number | null, quantity: number, timeZone: string) {
  if (rules.unit === 'days') {
    return { startsAt: toSiteInstant(`${date}T00:00`, timeZone), endsAt: toSiteInstant(`${addDays(date, quantity)}T00:00`, timeZone) }
  }

  const startsAt = toSiteInstant(`${date}T${pad(hour ?? 0)}:00`, timeZone)
  return { startsAt, endsAt: new Date(Date.parse(startsAt) + quantity * hourMs).toISOString().replace('.000Z', 'Z') }
}

/** `10:00` */
export function hourLabel(hour: number): string {
  return `${pad(hour)}:00`
}

/** "Por horas, hasta 8, de 10:00 a 02:00" o "Por días, hasta 2". */
export function rulesText(rules: ReservationRules, t: TFunction): string {
  if (rules.unit === 'days') return t('reservations.rules.days', { count: rules.max })
  return rules.opens === rules.closes
    ? t('reservations.rules.hoursAllDay', { count: rules.max })
    : t('reservations.rules.hours', { count: rules.max, from: hourLabel(rules.opens), to: hourLabel(rules.closes) })
}
