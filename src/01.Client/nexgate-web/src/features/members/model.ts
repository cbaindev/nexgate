import { useQueries } from '@tanstack/react-query'
import type { TFunction } from 'i18next'
import { useMemo } from 'react'
import { api } from '@/api/client'
import { unwrap } from '@/api/errors'
import type { components } from '@/api/schema'
import { type Site, useSites } from '@/components/property/property'
import { SpaceTree, spacesKey } from '@/features/spaces/model'
import { InvitationPath } from '@/features/invitations/path'
import { useSession } from '@/session/session'

export type Member = components['schemas']['MemberResponse']
export type RoleAssignment = components['schemas']['RoleAssignmentResponse']
export type IssuedInvitation = components['schemas']['IssuedInvitation']

/** Roles de la organización (D-05), en el orden en que se ofrecen. */
export const roles = ['administrator', 'guard', 'resident', 'employee'] as const
export type RoleName = (typeof roles)[number]

/** Alcance de un rol (D-03): la organización, una propiedad o un espacio con su subárbol. */
export const scopeTypes = ['organization', 'site', 'space'] as const
export type ScopeType = (typeof scopeTypes)[number]

export const membersKey = (organizationId: string | null) => ['org', organizationId, 'members'] as const


/** Enlace que se comparte con la persona invitada. */
export function invitationLink(token: string, origin = window.location.origin): string {
  return `${origin}${InvitationPath}#token=${encodeURIComponent(token)}`
}

/**
 * Propiedades de la organización y sus árboles de espacios, para decir el alcance en palabras (design, decisión 2). Los
 * árboles se piden solo si hace falta (algún rol con alcance de espacio, o el formulario lo necesita).
 */
export function useScopeDirectory(withSpaces: boolean) {
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const sites = useSites()
  const list = useMemo(() => sites.data ?? [], [sites.data])
  const structures = useQueries({
    queries: list.map((site) => ({
      queryKey: spacesKey(organizationId, site.id),
      queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/spaces', { params: { path: { siteId: site.id } } })),
      enabled: withSpaces,
    })),
  })
  // Pocas propiedades y árboles chicos: armarlos en cada render es más simple que memorizar una lista de consultas.
  const trees = new Map<string, SpaceTree>()
  list.forEach((site, i) => trees.set(site.id, new SpaceTree(structures[i]?.data ?? [])))
  return { sites: list, trees, loading: sites.isPending || (withSpaces && structures.some((s) => s.isPending)) }
}

export type ScopeDirectory = ReturnType<typeof useScopeDirectory>

/** La propiedad a la que pertenece un espacio, buscándolo en los árboles. */
export function siteOfSpace(directory: ScopeDirectory, spaceId: string): Site | undefined {
  return directory.sites.find((site) => directory.trees.get(site.id)?.byId.has(spaceId))
}

/** "Toda la organización", "Propiedad Torre Norte" o "Espacio Torre Norte › Piso 5". */
export function scopeLabel(assignment: Pick<RoleAssignment, 'scopeType' | 'siteId' | 'spaceId'>, directory: ScopeDirectory, t: TFunction): string {
  if (assignment.scopeType === 'organization') return t('members.scope.organization')
  if (assignment.scopeType === 'site') {
    const site = directory.sites.find((s) => s.id === assignment.siteId)
    return site ? t('members.scope.site', { name: site.name }) : t('members.scope.unavailable')
  }

  const site = assignment.spaceId ? siteOfSpace(directory, assignment.spaceId) : undefined
  if (!site || !assignment.spaceId) return directory.loading ? '…' : t('members.scope.unavailable')
  const tree = directory.trees.get(site.id)!
  const space = tree.byId.get(assignment.spaceId)
  return t('members.scope.space', { site: site.name, path: space?.parentId === null ? site.name : `${site.name} › ${tree.path(assignment.spaceId)}` })
}

const validityFormat = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'numeric',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
})

/** Vigencia en palabras, en la hora del navegador con la zona a la vista; null si no tiene. */
export function validityLabel(assignment: Pick<RoleAssignment, 'validFrom' | 'validUntil'>, t: TFunction): string | null {
  const from = assignment.validFrom ? validityFormat.format(new Date(assignment.validFrom)) : null
  const until = assignment.validUntil ? validityFormat.format(new Date(assignment.validUntil)) : null
  if (from && until) return t('members.validity.between', { from, until })
  if (from) return t('members.validity.from', { from })
  if (until) return t('members.validity.until', { until })
  return null
}

/** Administrador con alcance de organización: el último no se puede quitar (409 last_administrator). */
export function isOrganizationAdministrator(assignment: RoleAssignment) {
  return assignment.role === 'administrator' && assignment.scopeType === 'organization'
}
