import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, type ReactNode, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router'
import { ApiError } from '@/api/errors'
import { propertyPath, PropertyLayout, useCurrentSite } from '@/components/property/property'
import { Skeleton } from '@/components/ui/skeleton'
import { InvitationPath } from '@/features/invitations/path'
import { SitesPage } from '@/features/sites/SitesPage'
import { onSessionReset, restore, useSession } from '@/session/session'
import { ChooseOrganizationPage } from './ChooseOrganizationPage'
import { Layout } from './Layout'
import { ComingSoonPage, HomePage, LoadingPage, NoPermissionPage, NotFoundPage, OfflinePage } from './pages'
import { allows, allowsInSite, propertySections, type PropertySection, type Section, sections } from './sections'
import { SignInPage } from './SignInPage'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Solo se reintenta sin conexión: un 401 ya lo reintenta el cliente tras renovar, y los demás errores se muestran
        // (un 500, con su código de referencia).
        retry: (count, error) => count < 2 && error instanceof ApiError && error.isNetwork,
        refetchOnWindowFocus: false,
      },
    },
  })
}

/** Muestra del sistema de diseño, solo en desarrollo: el build de producción no la incluye. */
const DesignPage = import.meta.env.DEV ? lazy(() => import('./DesignPage')) : null

// Las secciones por sitio se cargan al abrirlas: cada una baja su código aparte y el inicio no crece con cada pantalla
// nueva (design de add-device-and-event-screens). El service worker igual las precarga para usarlas sin conexión.
const SpacesPage = lazy(() => import('@/features/spaces/SpacesPage').then((m) => ({ default: m.SpacesPage })))
const OldOccupancyAddress = lazy(() => import('@/features/groups/OldOccupancyAddress').then((m) => ({ default: m.OldOccupancyAddress })))
const ReservationsPage = lazy(() => import('@/features/reservations/ReservationsPage').then((m) => ({ default: m.ReservationsPage })))
const AccessPage = lazy(() => import('@/features/access/AccessPage').then((m) => ({ default: m.AccessPage })))
const DevicesPage = lazy(() => import('@/features/devices/DevicesPage').then((m) => ({ default: m.DevicesPage })))
const EventsPage = lazy(() => import('@/features/events/EventsPage').then((m) => ({ default: m.EventsPage })))
const MembersPage = lazy(() => import('@/features/members/MembersPage').then((m) => ({ default: m.MembersPage })))
const CategoriesPage = lazy(() => import('@/features/spaces/CategoriesPage').then((m) => ({ default: m.CategoriesPage })))
const OperationsPage = lazy(() => import('@/features/audit/OperationsPage').then((m) => ({ default: m.OperationsPage })))
const SystemLogPage = lazy(() => import('@/features/audit/SystemLogPage').then((m) => ({ default: m.SystemLogPage })))
const AcceptInvitationPage = lazy(() =>
  import('@/features/invitations/AcceptInvitationPage').then((m) => ({ default: m.AcceptInvitationPage })),
)

const screens: Record<string, () => ReactNode> = {
  sites: () => <SitesPage />,
  members: () => <MembersPage />,
  categories: () => <CategoriesPage />,
  operations: () => <OperationsPage />,
  platform: () => <SystemLogPage />,
}

const propertyScreens: Record<PropertySection['id'], () => ReactNode> = {
  spaces: () => <SpacesPage />,
  reservations: () => <ReservationsPage />,
  access: () => <AccessPage />,
  devices: () => <DevicesPage />,
  events: () => <EventsPage />,
}

function SectionLoading() {
  const { t } = useTranslation()
  return (
    <div aria-busy="true" className="space-y-4">
      <span role="status" className="sr-only">
        {t('app.loading')}
      </span>
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-48" />
    </div>
  )
}

/** Muestra la sección solo con su permiso; si no, "sin permiso" sin montar la pantalla (no pide datos). */
function RequireSection({ section }: { section: Section }) {
  const { t } = useTranslation()
  const session = useSession()
  if (!allows(session, section.requirement)) {
    return <NoPermissionPage />
  }

  const screen = section.built ? screens[section.id] : undefined
  return screen ? <Suspense fallback={<SectionLoading />}>{screen()}</Suspense> : <ComingSoonPage title={t(section.labelKey)} />
}

/**
 * Una sección de la propiedad de la ruta, solo con su permiso en esa propiedad; si no, "sin permiso" sin montar la
 * pantalla (no pide datos). El título de la pestaña dice la sección y la propiedad.
 */
function RequirePropertySection({ section }: { section: PropertySection }) {
  const { t } = useTranslation()
  const session = useSession()
  const site = useCurrentSite()
  const allowed = allowsInSite(session, section, site.id)
  useEffect(() => {
    document.title = `${t(section.labelKey)} · ${site.name} · Nexgate`
    return () => {
      document.title = 'Nexgate'
    }
  }, [t, section.labelKey, site.name])

  if (!allowed) {
    return <NoPermissionPage />
  }

  return <Suspense fallback={<SectionLoading />}>{propertyScreens[section.id]()}</Suspense>
}

/** `/propiedades/{id}` lleva a la primera sección que el usuario puede ver en esa propiedad. */
function PropertyEntry() {
  const session = useSession()
  const site = useCurrentSite()
  const first = propertySections.find((section) => allowsInSite(session, section, site.id))
  return first ? <Navigate replace to={propertyPath(site.id, first.path)} /> : <NoPermissionPage />
}

/**
 * Direcciones de antes de add-property-navigation (`/espacios?propiedad=X`): llevan a la sección de esa propiedad con
 * el resto de la consulta; sin propiedad, a la lista.
 */
function OldSectionAddress({ section }: { section: PropertySection }) {
  const location = useLocation()
  const params = renamedParams(section, location.search)
  const siteId = params.get('propiedad')
  if (!siteId) {
    return <Navigate replace to="/propiedades" />
  }

  params.delete('propiedad')
  const search = params.toString()
  return <Navigate replace to={{ pathname: propertyPath(siteId, section.path), search: search ? `?${search}` : '', hash: location.hash }} />
}

/** Los parámetros de la consulta con sus nombres nuevos (D-45: `?grupo=` pasa a `?ocupacion=`). */
function renamedParams(section: PropertySection, search: string) {
  const params = new URLSearchParams(search)
  for (const [from, to] of Object.entries(section.renamedFrom?.params ?? {})) {
    const value = params.get(from)
    if (value !== null) {
      params.delete(from)
      params.set(to, value)
    }
  }
  return params
}

/** Una sección de la propiedad que cambió de nombre (D-45): la dirección vieja sigue andando, con su consulta. */
function RenamedSectionAddress({ section }: { section: PropertySection }) {
  const { siteId } = useParams()
  const location = useLocation()
  const search = renamedParams(section, location.search).toString()
  return <Navigate replace to={{ pathname: propertyPath(siteId!, section.path), search: search ? `?${search}` : '', hash: location.hash }} />
}

/** Una propiedad con una dirección mal escrita debajo: a su entrada. */
function PropertyNotFound() {
  const { siteId } = useParams()
  return <Navigate replace to={propertyPath(siteId!)} />
}

/** `/grupos?propiedad=X&grupo=Y`, de antes de add-property-navigation: a la dirección de ocupaciones de esa propiedad. */
function OldGroupsAddress() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const siteId = params.get('propiedad')
  const group = params.get('grupo')
  return siteId ? (
    <Navigate replace to={{ pathname: propertyPath(siteId, 'ocupaciones'), search: group ? `?ocupacion=${group}` : '' }} />
  ) : (
    <Navigate replace to="/propiedades" />
  )
}

/** La sección de propiedades se llamaba "sitios" (D-37): las direcciones guardadas siguen andando, con su consulta. */
function OldSitesAddress() {
  const location = useLocation()
  return <Navigate replace to={{ pathname: '/propiedades', search: location.search, hash: location.hash }} />
}

export function AppRoutes() {
  const session = useSession()
  const location = useLocation()

  if (DesignPage && location.pathname === '/_design') {
    return (
      <Suspense fallback={<LoadingPage />}>
        <DesignPage />
      </Suspense>
    )
  }

  // La aceptación de una invitación se abre desde un enlace, con o sin sesión (design de add-members-screen, decisión 4).
  if (location.pathname === InvitationPath) {
    return (
      <Suspense fallback={<LoadingPage />}>
        <AcceptInvitationPage />
      </Suspense>
    )
  }

  switch (session.status) {
    case 'restoring':
      return <LoadingPage />
    case 'offline':
      return <OfflinePage onRetry={() => void restore()} />
    case 'signedOut':
      return <SignInPage expired={session.expired} />
    case 'choosingOrganization':
      return <ChooseOrganizationPage user={session.user} unavailable={session.unavailable} />
    case 'active':
      return (
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            {sections
              .filter((section) => section.path !== '/')
              .map((section) => (
                <Route key={section.id} path={section.path} element={<RequireSection section={section} />} />
              ))}
            <Route path="/propiedades/:siteId" element={<PropertyLayout />}>
              <Route index element={<PropertyEntry />} />
              {propertySections.map((section) => (
                <Route key={section.id} path={section.path} element={<RequirePropertySection section={section} />} />
              ))}
              {/* La sección de ocupaciones ya no existe (D-47): sus direcciones llevan al espacio con la ocupación abierta. */}
              {['ocupaciones', 'grupos'].map((path) => (
                <Route
                  key={`occupancies-${path}`}
                  path={path}
                  element={
                    <Suspense fallback={<SectionLoading />}>
                      <OldOccupancyAddress />
                    </Suspense>
                  }
                />
              ))}
              {propertySections
                .filter((section) => section.renamedFrom)
                .map((section) => (
                  <Route key={`renamed-${section.id}`} path={section.renamedFrom!.path} element={<RenamedSectionAddress section={section} />} />
                ))}
              <Route path="*" element={<PropertyNotFound />} />
            </Route>
            {propertySections.map((section) => (
              <Route key={`old-${section.id}`} path={section.oldPath} element={<OldSectionAddress section={section} />} />
            ))}
            <Route path="/grupos" element={<OldGroupsAddress />} />
            <Route path="/sitios" element={<OldSitesAddress />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      )
  }
}

/** Raíz de la aplicación: caché de datos que se vacía en cada cambio de sesión u organización. */
export function App({ queryClient: provided, restoreOnStart = true }: { queryClient?: QueryClient; restoreOnStart?: boolean }) {
  const [queryClient] = useState(() => provided ?? createQueryClient())

  useEffect(() => onSessionReset(() => queryClient.clear()), [queryClient])
  useEffect(() => {
    if (restoreOnStart) {
      void restore()
    }
  }, [restoreOnStart])

  return (
    <QueryClientProvider client={queryClient}>
      <AppRoutes />
    </QueryClientProvider>
  )
}
