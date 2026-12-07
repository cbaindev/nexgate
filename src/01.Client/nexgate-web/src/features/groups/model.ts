import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { unwrap } from '@/api/errors'
import type { components } from '@/api/schema'
import type { Space, SpaceTree } from '@/features/spaces/model'
import { useSession } from '@/session/session'

/** Una ocupación (la Unidad de D-06; "Ocupación" en la interfaz, D-45). Sin nombre ni tipo (D-47). */
export type Group = components['schemas']['UnitDto']
export type GroupGrant = components['schemas']['GroupGrantDto']

export const groupParam = 'ocupacion'
export const siteKey = (o: string | null, s: string) => ['org', o, 'sites', s] as const
export const groupsKey = (o: string | null, s: string) => [...siteKey(o, s), 'groups'] as const
export const groupGrantsKey = (o: string | null, s: string, g: string) => [...groupsKey(o, s), g, 'grants'] as const

/** Ocupaciones de la propiedad, con la misma clave en el espacio, las reservas y las direcciones viejas. */
export function useGroups(siteId: string, enabled = true) {
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  return useQuery({
    queryKey: groupsKey(organizationId, siteId),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/groups', { params: { path: { siteId } } })),
    enabled,
  })
}

/** Un espacio que una ocupación puede ocupar: no común ni la raíz (D-47). */
export function occupiable(space: Pick<Space, 'isCommon' | 'parentId'>) {
  return !space.isCommon && space.parentId !== null
}

/** Nombre corto de un espacio ocupado: su camino sin la raíz ("Torre A › 5B"). */
function spaceLabel(tree: SpaceTree, spaceId: string) {
  return tree.path(spaceId) || '…'
}

/**
 * Cómo se reconoce una ocupación sin nombre (D-47): sus espacios ocupados y su titular, "5B, Cochera 12 · García, Laura".
 * La comparten el espacio, las reservas y la ficha de la persona.
 */
export function groupLabel(
  group: { holderSubjectId: string; spaceIds: readonly string[] },
  tree: SpaceTree,
  nameOf: (subjectId: string) => string,
): string {
  const spaces = group.spaceIds.map((id) => spaceLabel(tree, id)).join(', ')
  return spaces ? `${spaces} · ${nameOf(group.holderSubjectId)}` : nameOf(group.holderSubjectId)
}

/** Los espacios ocupados de una ocupación, en orden de alta. */
export function spaceIdsOf(group: Pick<Group, 'occupancies'>): string[] {
  return group.occupancies.map((o) => o.spaceId)
}

/** Dirección del espacio con el panel de la ocupación abierto (la ficha de la persona y las direcciones viejas). */
export function groupAddress(siteId: string, spaceId: string, groupId: string) {
  return `/propiedades/${siteId}/espacios?espacio=${spaceId}&${groupParam}=${groupId}`
}
