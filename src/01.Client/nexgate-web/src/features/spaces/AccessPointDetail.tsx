import { FlaskConical, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Site } from '@/components/property/property'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { SimulationForm } from '@/features/access/SimulationForm'
import { hasPermissionOnSite, useSession } from '@/session/session'
import { FailModeBadge } from './AccessPointForm'
import { type AccessPoint, accessPointIcons, canManageAccessPoint, type SpaceTree } from './model'

/**
 * Detalle de una puerta elegida en el árbol (unify-access-points-in-space-tree, D-48): tipo, a dónde da acceso, desde
 * dónde se entra y qué hace sin energía, con editar, eliminar y probar el acceso según el permiso.
 */
export function AccessPointDetail({
  site,
  point,
  tree,
  onSelectSpace,
  onEdit,
  onDelete,
}: {
  site: Site
  point: AccessPoint
  tree: SpaceTree
  onSelectSpace: (id: string) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const [testing, setTesting] = useState(false)
  const Icon = accessPointIcons[point.type] ?? accessPointIcons.door!
  const canManage = canManageAccessPoint(session, point, tree)
  // "Probar acceso", solo con permiso de leer accesos sobre la propiedad entera (add-access-screens).
  const canTest = hasPermissionOnSite(session, 'access.read', site.id)
  const spaceLink = (id: string) => (
    <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => onSelectSpace(id)}>
      {tree.path(id)}
    </button>
  )

  return (
    <Card className="divide-y" aria-labelledby="point-detail-title">
      <div className="flex flex-wrap items-start gap-4 p-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 basis-48 space-y-1.5">
          <h2 id="point-detail-title" className="text-lg font-semibold tracking-tight break-words">
            {point.name}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{t(`spaces.points.types.${point.type}`, { defaultValue: point.type })}</Badge>
            <FailModeBadge mode={point.failMode} />
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {canTest && (
            <Button size="sm" variant="outline" aria-label={t('access.test.onPoint', { name: point.name })} onClick={() => setTesting(true)}>
              <FlaskConical />
              {t('access.test.title')}
            </Button>
          )}
          {canManage && (
            <>
              <Button size="sm" variant="ghost" onClick={onEdit} aria-label={t('spaces.points.editNamed', { name: point.name })}>
                <Pencil />
                {t('spaces.edit')}
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={onDelete}
                aria-label={t('spaces.points.deleteNamed', { name: point.name })}
              >
                <Trash2 />
              </Button>
            </>
          )}
        </div>
      </div>

      <dl className="grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">{t('spaces.points.to')}</dt>
          <dd className="mt-0.5 font-medium">{spaceLink(point.toSpaceId)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('spaces.points.from')}</dt>
          <dd className="mt-0.5 font-medium">{point.fromSpaceId ? spaceLink(point.fromSpaceId) : t('spaces.points.fromOutside')}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-muted-foreground">{t('spaces.points.failMode')}</dt>
          <dd className="mt-0.5">
            <span className="font-medium">{t(`spaces.points.failModes.${point.failMode}`, { defaultValue: point.failMode })}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {t(`spaces.points.failModeHints.${point.failMode}`, { defaultValue: '' })}
            </span>
          </dd>
        </div>
      </dl>

      <Sheet open={testing} onOpenChange={setTesting}>
        <SheetContent closeLabel={t('spaces.close')} aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>{t('access.test.onPoint', { name: point.name })}</SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-5">{testing && <SimulationForm site={site} point={point} />}</div>
        </SheetContent>
      </Sheet>
    </Card>
  )
}
