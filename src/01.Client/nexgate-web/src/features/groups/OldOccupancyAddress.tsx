import { Navigate, useLocation } from 'react-router'
import { propertyPath, useCurrentSite } from '@/components/property/property'
import { groupAddress, useGroups } from './model'

/**
 * Direcciones de la sección de ocupaciones, que ya no existe (D-47): `ocupaciones?ocupacion=X` y `grupos?grupo=X` llevan
 * al detalle del primer espacio de la ocupación, con su panel abierto. Sin ocupación o sin espacios, a los espacios.
 */
export function OldOccupancyAddress() {
  const site = useCurrentSite()
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const groupId = params.get('ocupacion') ?? params.get('grupo')
  const groups = useGroups(site.id, groupId !== null)

  if (groupId && groups.isPending) {
    return null
  }

  const first = groups.data?.find((g) => g.id === groupId)?.occupancies[0]
  return <Navigate replace to={first && groupId ? groupAddress(site.id, first.spaceId, groupId) : propertyPath(site.id, 'espacios')} />
}
