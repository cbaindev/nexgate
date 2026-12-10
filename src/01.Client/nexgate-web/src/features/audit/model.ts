import type { TFunction } from 'i18next'

/** Acciones que ofrece el filtro: las de sesión y las genéricas (el registro puede tener otras, como `approve`). */
export const auditActions = ['create', 'update', 'delete', 'sign_in', 'sign_in_failed', 'sign_out', 'switch_organization'] as const

export const systemLevels = ['warning', 'error', 'critical'] as const

/** Nombre en español del tipo de elemento; si no se conoce, el del servidor. */
export function entityLabel(type: string, t: TFunction): string {
  return t(`audit.entities.${type}`, { defaultValue: type })
}

export function resultVariant(result: number): 'success' | 'warning' | 'destructive' {
  return result < 300 ? 'success' : result < 500 ? 'warning' : 'destructive'
}

const instantFormat = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'medium' })

/** Instante en la hora del navegador: el registro es de toda la organización, no de una propiedad. */
export function formatInstant(iso: string): string {
  return instantFormat.format(new Date(iso))
}

/** Comienzo de un día local (`YYYY-MM-DD`) más `days` días, como instante ISO. */
export function fromLocalDate(day: string, days = 0): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y!, m! - 1, d! + days).toISOString()
}
