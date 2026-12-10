import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Network } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import { ErrorNotice } from '@/app/ErrorNotice'
import { type Site, useCurrentSite } from '@/components/property/property'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useSession } from '@/session/session'
import { AccessPointDetail } from './AccessPointDetail'
import { AccessPointForm } from './AccessPointForm'
import { AddInsideForm } from './AddInsideForm'
import { type AccessPoint, accessPointsKey, isEmptyDeletion, type Space, SpaceTree, spacesKey } from './model'
import { SpaceDeletionDialog } from './SpaceDeletionDialog'
import { SpaceDetail } from './SpaceDetail'
import { type SpaceEditing, SpaceForm } from './SpaceForm'
import { SpaceTreeView, type TreeSelection } from './SpaceTreeView'

/**
 * Parámetros de la dirección: el espacio o la puerta elegidos (design de add-spaces-screens, decisión 2, y de
 * unify-access-points-in-space-tree, decisión 1). `vista` era la pestaña de puertas, que ya no existe.
 */
const spaceParam = 'espacio'
const pointParam = 'puerta'
const oldViewParam = 'vista'

export function SpacesPage() {
  const { t } = useTranslation()
  const site = useCurrentSite()
  return (
    <div className="space-y-6">
      <PageHeader title={t('spaces.title')} description={t('spaces.description')} />
      <SiteSpaces key={site.id} site={site} />
    </div>
  )
}

function SiteSpaces({ site }: { site: Site }) {
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const spaces = useQuery({
    queryKey: spacesKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/spaces', { params: { path: { siteId: site.id } } })),
  })
  const points = useQuery({
    queryKey: accessPointsKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/access-points', { params: { path: { siteId: site.id } } })),
  })
  const tree = useMemo(() => new SpaceTree(spaces.data ?? []), [spaces.data])

  if (spaces.isPending || points.isPending) {
    return <TreeSkeleton />
  }

  if (spaces.isError || points.isError) {
    const retry = () => {
      void spaces.refetch()
      void points.refetch()
    }
    return <ErrorNotice error={spaces.error ?? points.error} onRetry={retry} />
  }

  return <PropertyTree site={site} tree={tree} points={points.data} />
}

function TreeSkeleton() {
  const { t } = useTranslation()
  return (
    <div aria-busy="true" className="space-y-5">
      <span role="status" className="sr-only">
        {t('app.loading')}
      </span>
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" aria-hidden="true">
        <div className="space-y-3 rounded-xl border bg-card p-4">
          {[0, 1, 2, 3, 4].map((index) => (
            <Skeleton key={index} className="h-6" style={{ marginLeft: `${Math.min(index, 3) * 1.25}rem` }} />
          ))}
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  )
}

/** Qué formulario está abierto en el panel lateral. */
type Editing =
  | { kind: 'add'; parent: Space }
  | { kind: 'space'; editing: SpaceEditing }
  | { kind: 'point'; point: AccessPoint }

type Deleting = { kind: 'space'; space: Space; withContents?: boolean } | { kind: 'point'; point: AccessPoint }

/** El árbol de la propiedad, con espacios y puertas, y el detalle de lo elegido (D-48). */
function PropertyTree({ site, tree, points }: { site: Site; tree: SpaceTree; points: AccessPoint[] }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const pointId = params.get(pointParam)
  const selectedPoint = pointId ? (points.find((p) => p.id === pointId) ?? null) : null
  const spaceId = params.get(spaceParam)
  const selectedSpace = !selectedPoint && spaceId ? (tree.byId.get(spaceId) ?? null) : null
  const selection: TreeSelection = selectedPoint ? { kind: 'point', id: selectedPoint.id } : selectedSpace ? { kind: 'space', id: selectedSpace.id } : null
  // El formulario vive en un panel lateral; `editing` se conserva al cerrar para que el panel salga con su contenido.
  const [editing, setEditing] = useState<Editing | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Deleting | null>(null)

  // La pestaña de puertas ya no existe: su parámetro se quita de la dirección.
  useEffect(() => {
    if (params.has(oldViewParam)) {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.delete(oldViewParam)
          return next
        },
        { replace: true },
      )
    }
  }, [params, setParams])

  function select(kind: 'space' | 'point', id: string | null) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete(spaceParam)
      next.delete(pointParam)
      if (id) next.set(kind === 'space' ? spaceParam : pointParam, id)
      return next
    })
    if (id && typeof window !== 'undefined' && window.innerWidth < 768) {
      // En celular el detalle va debajo del árbol.
      requestAnimationFrame(() => document.getElementById('space-detail')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))
    }
  }
  const selectSpace = (id: string | null) => select('space', id)
  const selectPoint = (id: string | null) => select('point', id)

  function open(next: Editing) {
    setEditing(next)
    setFormOpen(true)
  }

  // Vista previa del borrado con contenido (D-52): solo la responde un administrador de la organización o de la propiedad;
  // para el resto (403) queda la confirmación simple y el servidor dice si el espacio se puede eliminar.
  const deletingSpace = deleting?.kind === 'space' ? deleting.space : null
  const preview = useQuery({
    // Fuera de la clave de la propiedad: al eliminar se invalida la propiedad y no hay que volver a pedir la vista previa.
    queryKey: ['org', organizationId, 'space-deletion-preview', deletingSpace?.id],
    enabled: deletingSpace !== null,
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      try {
        return unwrap(await api.GET('/api/v1/spaces/{id}/deletion-preview', { params: { path: { id: deletingSpace!.id } } }))
      } catch (error) {
        if (error instanceof ApiError && error.status === 403) return null
        throw error
      }
    },
  })
  const warning = deletingSpace && preview.data && !isEmptyDeletion(preview.data) ? preview.data : null

  const remove = useMutation({
    mutationFn: async (target: Deleting) =>
      target.kind === 'space'
        ? unwrap(
            await api.DELETE('/api/v1/spaces/{id}', {
              params: { path: { id: target.space.id }, query: target.withContents ? { withContents: true } : {} },
            }),
          )
        : unwrap(await api.DELETE('/api/v1/access-points/{id}', { params: { path: { id: target.point.id } } })),
    onSuccess: async (_, target) => {
      await queryClient.invalidateQueries({ queryKey: ['org', organizationId, 'sites', site.id] })
      selectSpace(target.kind === 'space' ? target.space.parentId : target.point.toSpaceId)
      setDeleting(null)
    },
  })

  if (tree.roots.length === 0) {
    // La raíz nace con la propiedad (D-38); sin raíz es un dato a medio reparar y no se ofrece crear nada.
    return (
      <div className="rounded-2xl border border-dashed bg-card/50">
        <EmptyState icon={Network} title={t('spaces.noRoot')}>
          {t('spaces.noRootDescription')}
        </EmptyState>
      </div>
    )
  }

  const deletingName = deleting ? (deleting.kind === 'space' ? deleting.space.name : deleting.point.name) : ''
  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card className="space-y-2 p-3">
        <p className="px-1 text-xs text-muted-foreground">
          {t('spaces.spacesCount', { count: tree.byId.size })} · {t('spaces.pointsCount', { count: points.length })}
        </p>
        <SpaceTreeView tree={tree} points={points} selected={selection} onSelectSpace={selectSpace} onSelectPoint={selectPoint} />
      </Card>
      <div id="space-detail" className="scroll-mt-20">
        {selectedPoint ? (
          <AccessPointDetail
            key={selectedPoint.id}
            site={site}
            point={selectedPoint}
            tree={tree}
            onSelectSpace={selectSpace}
            onEdit={() => open({ kind: 'point', point: selectedPoint })}
            onDelete={() => {
              remove.reset()
              setDeleting({ kind: 'point', point: selectedPoint })
            }}
          />
        ) : selectedSpace ? (
          <SpaceDetail
            key={selectedSpace.id}
            site={site}
            space={selectedSpace}
            tree={tree}
            points={points}
            onSelect={selectSpace}
            onSelectPoint={selectPoint}
            onAddChild={() => open({ kind: 'add', parent: selectedSpace })}
            onEdit={() => open({ kind: 'space', editing: { mode: 'edit', space: selectedSpace } })}
            onDelete={
              selectedSpace.parentId === null
                ? undefined
                : () => {
                    remove.reset()
                    setDeleting({ kind: 'space', space: selectedSpace })
                  }
            }
          />
        ) : (
          <div className="rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center text-sm text-muted-foreground">
            {t('spaces.pick')}
          </div>
        )}
      </div>
      <Sheet open={formOpen} onOpenChange={setFormOpen}>
        <SheetContent closeLabel={t('spaces.close')}>
          {editing?.kind === 'add' && (
            <AddInsideForm
              key={`add-${editing.parent.id}`}
              site={site}
              tree={tree}
              parent={editing.parent}
              onDone={(added) => {
                setFormOpen(false)
                if (added) select(added.kind, added.kind === 'space' ? added.space.id : added.point.id)
              }}
            />
          )}
          {editing?.kind === 'space' && (
            <SpaceForm
              key={editing.editing.mode === 'edit' ? editing.editing.space.id : 'new'}
              site={site}
              tree={tree}
              editing={editing.editing}
              onDone={(saved) => {
                setFormOpen(false)
                if (saved) selectSpace(saved.id)
              }}
            />
          )}
          {editing?.kind === 'point' && (
            <AccessPointForm
              key={editing.point.id}
              site={site}
              tree={tree}
              editing={{ mode: 'edit', point: editing.point }}
              onDone={(saved) => {
                setFormOpen(false)
                if (saved) selectPoint(saved.id)
              }}
            />
          )}
        </SheetContent>
      </Sheet>
      {deletingSpace && warning && (
        <SpaceDeletionDialog
          key={deletingSpace.id}
          space={deletingSpace}
          preview={warning}
          pending={remove.isPending}
          error={remove.error ? describeError(remove.error, t) : null}
          onCancel={() => setDeleting(null)}
          onConfirm={() => remove.mutate({ kind: 'space', space: deletingSpace, withContents: true })}
        />
      )}
      <ConfirmDialog
        open={deleting !== null && !warning && !(deletingSpace !== null && preview.isPending)}
        onOpenChange={(value) => !value && setDeleting(null)}
        title={deleting?.kind === 'point' ? t('spaces.points.deleteTitle', { name: deletingName }) : t('spaces.deleteTitle', { name: deletingName })}
        description={deleting?.kind === 'point' ? t('spaces.points.deleteDescription') : t('spaces.deleteDescription')}
        confirmLabel={t('spaces.delete')}
        cancelLabel={t('spaces.cancel')}
        pending={remove.isPending}
        error={remove.error ? describeError(remove.error, t) : null}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}
