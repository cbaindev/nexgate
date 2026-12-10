import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import type { Site } from '@/components/property/property'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldError, FieldHint, Input, Label, Select } from '@/components/ui/form'
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useSession } from '@/session/session'
import { childSpaceTypes, type Space, spacesKey, type SpaceTree, type SpaceType } from './model'
import { CategoryField, type CategoryState, useCategory } from './CategoryField'

/** Tipo sugerido para un hijo según el padre (edificio → piso → unidad); se puede cambiar en el formulario. */
const childTypeByParent: Record<string, SpaceType> = { site: 'building', building: 'floor', floor: 'unit', car_park: 'floor', parking: 'zone', lot: 'zone' }

export function suggestedChildType(parentType: string): SpaceType {
  return childTypeByParent[parentType] ?? 'zone'
}

export type SpaceEditing = { mode: 'child'; parent: Space } | { mode: 'edit'; space: Space }

/**
 * Alta y edición de un espacio (design de add-spaces-screens, decisión 6). El padre no se cambia. La raíz nace con la
 * propiedad (D-38): no se crea desde acá, y al editarla solo cambia la marca de área común, porque su nombre es el de la
 * propiedad y su tipo es siempre sitio. Los errores del servidor quedan en el formulario sin perder lo cargado.
 */
export function SpaceForm({
  site,
  tree,
  editing,
  initialType,
  typeField,
  category: sharedCategory,
  onDone,
}: {
  site: Site
  tree: SpaceTree
  editing: SpaceEditing
  /** Tipo elegido en el selector único de "Agregar adentro" (D-48). */
  initialType?: SpaceType
  /** En el alta, el selector único de tipos de espacio y de puerta reemplaza al de espacio (D-48). */
  typeField?: ReactNode
  /** Con el selector único, la categoría la guarda quien lo muestra, para no perderla al pasar de espacio a puerta (D-50). */
  category?: CategoryState
  onDone: (saved: Space | null) => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const existing = editing.mode === 'edit' ? editing.space : null
  const isRoot = existing?.parentId === null
  const [name, setName] = useState(existing?.name ?? '')
  const [type, setType] = useState<SpaceType>(
    (existing?.type as SpaceType | undefined) ?? initialType ?? suggestedChildType(editing.mode === 'child' ? editing.parent.type : 'site'),
  )
  // Con el selector único, el tipo lo decide quien lo muestra.
  const effectiveType = typeField && initialType ? initialType : type
  const ownCategory = useCategory(effectiveType, existing ?? undefined)
  const category = sharedCategory ?? ownCategory
  const [isCommon, setIsCommon] = useState(existing?.isCommon ?? false)
  const [nameRequired, setNameRequired] = useState(false)

  const save = useMutation({
    mutationFn: async () =>
      existing
        ? unwrap(await api.PUT('/api/v1/spaces/{id}', { params: { path: { id: existing.id } }, body: { name: name.trim(), type: effectiveType, isCommon, ...(isRoot ? { categoryId: null, position: null } : category.body) } }))
        : unwrap(
            await api.POST('/api/v1/sites/{siteId}/spaces', {
              params: { path: { siteId: site.id } },
              body: {
                name: name.trim(),
                type: effectiveType,
                isCommon,
                parentId: editing.mode === 'child' ? editing.parent.id : null,
                ...category.body,
              },
            }),
          ),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: spacesKey(organizationId, site.id) })
      onDone(saved)
    },
  })

  const error = save.error instanceof ApiError ? save.error : null
  const nameError = nameRequired ? t('spaces.nameRequired') : error?.fieldError('name')
  const typeError = error?.fieldError('type')
  const categoryError = error?.fieldError('categoryId')
  const positionError = error?.fieldError('position')
  const general = save.error && !nameError && !typeError && !categoryError && !positionError ? describeError(save.error, t) : null

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setNameRequired(true)
      return
    }

    setNameRequired(false)
    save.mutate()
  }

  const title = existing ? t('spaces.editTitle') : t('spaces.createChildTitle')
  const location = editing.mode === 'child' ? tree.path(editing.parent.id) : existing?.parentId ? tree.path(existing.parentId) : null
  return (
    <form aria-label={title} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>
          {location ? t('spaces.formInside', { parent: location }) : t('spaces.formRootDescription', { site: site.name })}
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {general && <Alert variant="destructive">{general}</Alert>}
        <div className="space-y-2">
          <Label htmlFor="space-name">{t('spaces.name')}</Label>
          <Input
            id="space-name"
            value={name}
            maxLength={200}
            readOnly={isRoot}
            placeholder={t('spaces.namePlaceholder')}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? 'space-name-error' : isRoot ? 'space-name-hint' : undefined}
            onChange={(e) => setName(e.target.value)}
          />
          {isRoot && <FieldHint id="space-name-hint">{t('spaces.rootNameHint')}</FieldHint>}
          <FieldError id="space-name-error" message={nameError} />
        </div>
        {typeField ?? (
        <div className="space-y-2">
          <Label htmlFor="space-type">{t('spaces.type')}</Label>
          {isRoot ? (
            <>
              <Input id="space-type" value={t('spaces.types.site')} readOnly aria-describedby="space-type-hint" />
              <FieldHint id="space-type-hint">{t('spaces.rootTypeHint')}</FieldHint>
            </>
          ) : (
            <Select id="space-type" value={type} aria-invalid={!!typeError} onChange={(e) => setType(e.target.value as SpaceType)}>
              {childSpaceTypes.map((value) => (
                <option key={value} value={value}>
                  {t(`spaces.types.${value}`)}
                </option>
              ))}
            </Select>
          )}
          <FieldError id="space-type-error" message={typeError} />
        </div>
        )}
        {!isRoot && <CategoryField id="space" state={category} categoryError={categoryError} positionError={positionError} />}
        <div className="flex items-start gap-3 rounded-lg border p-3">
          <input
            id="space-common"
            type="checkbox"
            checked={isCommon}
            onChange={(e) => setIsCommon(e.target.checked)}
            aria-describedby="space-common-hint"
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <div className="space-y-0.5">
            <Label htmlFor="space-common">{t('spaces.isCommon')}</Label>
            <FieldHint id="space-common-hint">{t('spaces.isCommonHint')}</FieldHint>
          </div>
        </div>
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
