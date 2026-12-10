import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Zap, ZapOff } from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import type { Site } from '@/components/property/property'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FieldError, Input, Label, Select } from '@/components/ui/form'
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { useSession } from '@/session/session'
import { type AccessPoint, type AccessPointType, accessPointTypes, canManageSpace, type FailMode, failModes, type SpaceTree } from './model'
import { CategoryField, type CategoryState, useCategory } from './CategoryField'

/** Alta de una puerta que da acceso al espacio donde se agrega (D-48), o edición de una existente. */
export type AccessPointEditing = { mode: 'create'; toSpaceId: string; type: AccessPointType } | { mode: 'edit'; point: AccessPoint }

/** Qué hace la puerta sin energía, en corto. */
export function FailModeBadge({ mode }: { mode: string }) {
  const { t } = useTranslation()
  return mode === 'fail_safe' ? (
    <Badge variant="warning">
      <ZapOff className="size-3" aria-hidden="true" />
      {t('spaces.points.failModesShort.fail_safe')}
    </Badge>
  ) : (
    <Badge variant="secondary">
      <Zap className="size-3" aria-hidden="true" />
      {t('spaces.points.failModesShort.fail_secure')}
    </Badge>
  )
}

/**
 * Alta y edición de una puerta (design de add-spaces-screens, decisión 6, y de unify-access-points-in-space-tree, decisión
 * 3): el modo de fallo es obligatorio y sin valor por omisión. En el alta, el espacio al que da acceso es fijo.
 */
export function AccessPointForm({
  site,
  tree,
  editing,
  typeField,
  category: sharedCategory,
  onDone,
}: {
  site: Site
  tree: SpaceTree
  editing: AccessPointEditing
  /** En el alta desde un espacio, el selector único de tipos de espacio y de puerta reemplaza al de puerta (D-48). */
  typeField?: ReactNode
  /** Con el selector único, la categoría la guarda quien lo muestra, para no perderla al pasar de espacio a puerta (D-50). */
  category?: CategoryState
  onDone: (saved: AccessPoint | null) => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const existing = editing.mode === 'edit' ? editing.point : null
  const ordered = tree.ordered()
  // Destino: solo espacios que el usuario puede manejar; origen: cualquiera del sitio o afuera (spec access-points).
  const targets = ordered.filter((space) => canManageSpace(session, space))
  const [name, setName] = useState(existing?.name ?? '')
  const [type, setType] = useState<AccessPointType>((existing?.type as AccessPointType | undefined) ?? (editing.mode === 'create' ? editing.type : 'door'))
  const [toSpaceId, setToSpaceId] = useState(existing?.toSpaceId ?? (editing.mode === 'create' ? editing.toSpaceId : ''))
  const fixedTarget = editing.mode === 'create' ? tree.byId.get(editing.toSpaceId) : undefined
  // Con el selector único, el tipo lo decide quien lo muestra.
  const effectiveType = typeField && editing.mode === 'create' ? editing.type : type
  const ownCategory = useCategory(effectiveType, existing ?? undefined)
  const category = sharedCategory ?? ownCategory
  const [fromSpaceId, setFromSpaceId] = useState(existing?.fromSpaceId ?? '')
  const [failMode, setFailMode] = useState<FailMode | ''>((existing?.failMode as FailMode | undefined) ?? '')
  const [missing, setMissing] = useState<Record<string, boolean>>({})

  const save = useMutation({
    mutationFn: async () => {
      const body = { name: name.trim(), type: effectiveType, toSpaceId, fromSpaceId: fromSpaceId || null, failMode: failMode as FailMode, ...category.body }
      return existing
        ? unwrap(await api.PUT('/api/v1/access-points/{id}', { params: { path: { id: existing.id } }, body }))
        : unwrap(await api.POST('/api/v1/sites/{siteId}/access-points', { params: { path: { siteId: site.id } }, body }))
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['org', organizationId, 'sites', site.id] })
      onDone(saved)
    },
  })

  const error = save.error instanceof ApiError ? save.error : null
  const nameError = missing.name ? t('spaces.nameRequired') : error?.fieldError('name')
  const toError = missing.to ? t('spaces.points.toRequired') : error?.fieldError('toSpaceId')
  const fromError = error?.fieldError('fromSpaceId')
  const failModeError = missing.failMode ? t('spaces.points.failModeRequired') : error?.fieldError('failMode')
  const categoryError = error?.fieldError('categoryId')
  const positionError = error?.fieldError('position')
  const general =
    save.error && !nameError && !toError && !fromError && !failModeError && !categoryError && !positionError ? describeError(save.error, t) : null

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = { name: !name.trim(), to: !toSpaceId, failMode: !failMode }
    setMissing(next)
    if (!Object.values(next).some(Boolean)) {
      save.mutate()
    }
  }

  const title = existing ? t('spaces.points.editTitle') : t('spaces.points.createTitle')
  return (
    <form aria-label={title} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{t('spaces.points.formDescription')}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {general && <Alert variant="destructive">{general}</Alert>}
        <div className="space-y-2">
          <Label htmlFor="point-name">{t('spaces.points.name')}</Label>
          <Input
            id="point-name"
            value={name}
            maxLength={200}
            placeholder={t('spaces.points.namePlaceholder')}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? 'point-name-error' : undefined}
            onChange={(e) => setName(e.target.value)}
          />
          <FieldError id="point-name-error" message={nameError} />
        </div>
        {typeField ?? (
          <div className="space-y-2">
            <Label htmlFor="point-type">{t('spaces.points.type')}</Label>
            <Select id="point-type" value={type} onChange={(e) => setType(e.target.value as AccessPointType)}>
              {accessPointTypes.map((value) => (
                <option key={value} value={value}>
                  {t(`spaces.points.types.${value}`)}
                </option>
              ))}
            </Select>
          </div>
        )}
        <CategoryField id="point" state={category} categoryError={categoryError} positionError={positionError} />
        {fixedTarget ? (
          <div className="space-y-1">
            <p className="text-sm">
              <span className="text-muted-foreground">{t('spaces.points.to')}:</span> <span className="font-medium">{tree.path(fixedTarget.id)}</span>
            </p>
            <p className="text-sm text-muted-foreground">{t('spaces.points.protects', { space: fixedTarget.name })}</p>
          </div>
        ) : (
        <div className="space-y-2">
          <Label htmlFor="point-to">{t('spaces.points.to')}</Label>
          <Select
            id="point-to"
            value={toSpaceId}
            aria-invalid={!!toError}
            aria-describedby={toError ? 'point-to-error' : undefined}
            onChange={(e) => setToSpaceId(e.target.value)}
          >
            <option value="" disabled>
              {t('spaces.points.choose')}
            </option>
            {targets.map((space) => (
              <option key={space.id} value={space.id}>
                {tree.path(space.id)}
              </option>
            ))}
          </Select>
          <FieldError id="point-to-error" message={toError} />
        </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="point-from">{t('spaces.points.from')}</Label>
          <Select
            id="point-from"
            value={fromSpaceId}
            aria-invalid={!!fromError}
            aria-describedby={fromError ? 'point-from-error' : undefined}
            onChange={(e) => setFromSpaceId(e.target.value)}
          >
            <option value="">{t('spaces.points.outside')}</option>
            {ordered
              .filter((space) => space.id !== toSpaceId)
              .map((space) => (
                <option key={space.id} value={space.id}>
                  {tree.path(space.id)}
                </option>
              ))}
          </Select>
          <FieldError id="point-from-error" message={fromError} />
        </div>
        <fieldset className="space-y-2" aria-describedby={failModeError ? 'point-fail-mode-error' : undefined}>
          <legend className="mb-2 text-sm font-medium">{t('spaces.points.failMode')}</legend>
          {failModes.map((mode) => (
            <label
              key={mode}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5',
                failModeError && 'border-destructive/50',
              )}
            >
              <input
                type="radio"
                name="point-fail-mode"
                value={mode}
                checked={failMode === mode}
                onChange={() => setFailMode(mode)}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium">{t(`spaces.points.failModes.${mode}`)}</span>
                <span className="block text-xs text-muted-foreground">{t(`spaces.points.failModeHints.${mode}`)}</span>
              </span>
            </label>
          ))}
          <FieldError id="point-fail-mode-error" message={failModeError} />
        </fieldset>
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          {t('spaces.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {save.isPending ? t('spaces.saving') : t('spaces.save')}
        </Button>
      </SheetFooter>
    </form>
  )
}
