import { Building2, CalendarCheck, CalendarClock, DoorOpen, History, KeyRound, LayoutDashboard, ListOrdered, type LucideIcon, Router, ShieldCheck, Users } from 'lucide-react'
import { hasPermissionOnSite, type Session } from '@/session/session'

/** Qué hace falta para ver una sección: un permiso (con cualquier alcance) o ser operador de plataforma. */
export type Requirement = { permission: string } | { platformOperator: true } | null

export type SectionGroup = 'main' | 'operation' | 'administration'

export const sectionGroups: { id: SectionGroup; labelKey: string | null }[] = [
  { id: 'main', labelKey: null },
  { id: 'operation', labelKey: 'sections.groups.operation' },
  { id: 'administration', labelKey: 'sections.groups.administration' },
]

export interface Section {
  id: string
  path: string
  labelKey: string
  /** Texto de la tarjeta de acceso rápido del inicio. */
  descriptionKey: string
  icon: LucideIcon
  /** Grupo de la barra lateral (design de refine-admin-panel-design, decisión 4). */
  group: SectionGroup
  requirement: Requirement
  /** La sección ya tiene pantallas; si no, muestra que llega en un próximo cambio. */
  built: boolean
}

/**
 * Secciones de la organización (design de add-admin-panel-shell, decisión 6, y de add-property-navigation, decisión 2):
 * de acá salen la navegación y las rutas de fuera de una propiedad. Es solo presentación: el servidor verifica cada
 * operación.
 */
export const sections: Section[] = [
  { id: 'home', group: 'main', descriptionKey: 'sections.descriptions.home', path: '/', labelKey: 'sections.home', icon: LayoutDashboard, requirement: null, built: true },
  { id: 'sites', group: 'operation', descriptionKey: 'sections.descriptions.sites', path: '/propiedades', labelKey: 'sections.sites', icon: Building2, requirement: { permission: 'sites.read' }, built: true },
  { id: 'members', group: 'administration', descriptionKey: 'sections.descriptions.members', path: '/miembros', labelKey: 'sections.members', icon: Users, requirement: { permission: 'members.read' }, built: true },
  { id: 'categories', group: 'administration', descriptionKey: 'sections.descriptions.categories', path: '/categorias-del-arbol', labelKey: 'sections.categories', icon: ListOrdered, requirement: { permission: 'spaces.read' }, built: true },
  // Todo integrante ve sus propias operaciones; con audit.read, las de toda la organización (D-53).
  { id: 'operations', group: 'administration', descriptionKey: 'sections.descriptions.operations', path: '/registro-de-operaciones', labelKey: 'sections.operations', icon: History, requirement: { permission: 'organization.read' }, built: true },
  { id: 'platform', group: 'administration', descriptionKey: 'sections.descriptions.platform', path: '/plataforma', labelKey: 'sections.platform', icon: ShieldCheck, requirement: { platformOperator: true }, built: true },
]

export interface PropertySection {
  id: 'spaces' | 'reservations' | 'access' | 'devices' | 'events'
  /** Tramo de la dirección debajo de `/propiedades/{id}/`. */
  path: string
  /** Dirección vieja de la sección, con la propiedad en `?propiedad=` (se redirige). */
  oldPath: string
  /**
   * Nombre anterior de la sección dentro de la propiedad y de sus parámetros (D-45): la dirección vieja redirige a la
   * nueva, con los parámetros traducidos.
   */
  renamedFrom?: { path: string; params?: Record<string, string> }
  labelKey: string
  descriptionKey: string
  icon: LucideIcon
  permission: string
  /**
   * El permiso tiene que cubrir la propiedad entera (organización o propiedad). Sin esta marca alcanza también un alcance
   * de espacio dentro de ella (espacios y puertas).
   */
  whole: boolean
}

/** Secciones de una propiedad, en el orden de la navegación (design de add-property-navigation, decisión 2). */
export const propertySections: PropertySection[] = [
  { id: 'spaces', path: 'espacios', oldPath: '/espacios', labelKey: 'sections.spaces', descriptionKey: 'sections.descriptions.spaces', icon: DoorOpen, permission: 'spaces.read', whole: false },
  { id: 'reservations', path: 'reservas', oldPath: '/reservas', labelKey: 'sections.reservations', descriptionKey: 'sections.descriptions.reservations', icon: CalendarCheck, permission: 'access.read', whole: true },
  { id: 'access', path: 'permisos', oldPath: '/accesos', renamedFrom: { path: 'accesos' }, labelKey: 'sections.access', descriptionKey: 'sections.descriptions.access', icon: KeyRound, permission: 'access.read', whole: true },
  { id: 'devices', path: 'dispositivos', oldPath: '/dispositivos', labelKey: 'sections.devices', descriptionKey: 'sections.descriptions.devices', icon: Router, permission: 'devices.read', whole: true },
  { id: 'events', path: 'eventos', oldPath: '/eventos', labelKey: 'sections.events', descriptionKey: 'sections.descriptions.events', icon: CalendarClock, permission: 'events.read', whole: true },
]

/**
 * Si la sección de una propiedad se ve: con el permiso sobre la propiedad entera o, si la sección lo admite, con un
 * alcance de espacio dentro de ella. La misma regla decide la barra, la redirección de entrada y "sin permiso".
 */
export function allowsInSite(session: Session, section: PropertySection, siteId: string): boolean {
  if (session.status !== 'active') {
    return false
  }

  if (hasPermissionOnSite(session, section.permission, siteId)) {
    return true
  }

  const grant = session.permissions.find((p) => p.name === section.permission)
  return !section.whole && !!grant && grant.spaces.some((s) => s.siteId === siteId)
}

export function allows(session: Session, requirement: Requirement): boolean {
  if (session.status !== 'active') {
    return false
  }

  if (requirement === null) {
    return true
  }

  return 'permission' in requirement
    ? session.permissions.some((p) => p.name === requirement.permission)
    : session.user.platformOperator
}
