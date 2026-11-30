import { useQuery } from '@tanstack/react-query'
import { Building2 } from 'lucide-react'
import { createContext, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useMatch, useParams } from 'react-router'
import { api } from '@/api/client'
import { unwrap } from '@/api/errors'
import type { components } from '@/api/schema'
import { ErrorNotice } from '@/app/ErrorNotice'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { sitesKey } from '@/features/sites/SitesPage'
import { useSession } from '@/session/session'

export type Site = components['schemas']['SiteDto']

/** Propiedades visibles de la organización activa. Es la misma consulta de la lista de propiedades: no suma pedidos. */
export function useSites() {
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  return useQuery({
    queryKey: sitesKey(organizationId),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites')),
    enabled: organizationId !== null,
  })
}

/** Dirección de una propiedad o de una de sus secciones (design de add-property-navigation, decisión 1). */
export function propertyPath(siteId: string, section?: string) {
  return section ? `/propiedades/${siteId}/${section}` : `/propiedades/${siteId}`
}

const CurrentSite = createContext<Site | null>(null)

/** La propiedad en la que se está (la de la ruta). Solo dentro de <see cref="PropertyLayout"/>. */
export function useCurrentSite(): Site {
  const site = useContext(CurrentSite)
  if (!site) {
    throw new Error('useCurrentSite se usa solo dentro de una propiedad.')
  }

  return site
}

/**
 * La propiedad de la dirección (`/propiedades/{id}/...`) para el marco, que está por encima de las rutas de la propiedad:
 * su identificador, la sección abierta y la propiedad si está entre las visibles.
 */
export function useRouteSite(): { siteId: string | null; sectionPath: string | null; site: Site | null; sites: Site[] } {
  const match = useMatch('/propiedades/:siteId/*')
  const sites = useSites()
  const siteId = match?.params.siteId ?? null
  const sectionPath = match?.params['*']?.split('/')[0] || null
  return { siteId, sectionPath, site: (siteId && sites.data?.find((s) => s.id === siteId)) || null, sites: sites.data ?? [] }
}

/**
 * Marco de las secciones de una propiedad (design de add-property-navigation, decisiones 1 y 4): resuelve la propiedad
 * de la ruta una sola vez y la entrega a sus secciones. Una propiedad que no se ve, o que no existe, no monta ninguna
 * sección: no se piden sus datos.
 */
export function PropertyLayout() {
  const { t } = useTranslation()
  const { siteId } = useParams()
  const sites = useSites()
  if (sites.isPending) {
    return (
      <div aria-busy="true" className="space-y-3">
        <span role="status" className="sr-only">
          {t('app.loading')}
        </span>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (sites.isError) {
    return <ErrorNotice error={sites.error} onRetry={() => void sites.refetch()} />
  }

  const site = sites.data.find((s) => s.id === siteId)
  if (!site) {
    return (
      <div className="rounded-2xl border border-dashed bg-card/50">
        <EmptyState
          icon={Building2}
          headingLevel={1}
          title={t('property.unavailable')}
          action={
            <Button asChild variant="outline">
              <Link to="/propiedades">{t('property.allProperties')}</Link>
            </Button>
          }
        >
          {t('property.unavailableDescription')}
        </EmptyState>
      </div>
    )
  }

  return (
    <CurrentSite.Provider value={site}>
      <Outlet />
    </CurrentSite.Provider>
  )
}
