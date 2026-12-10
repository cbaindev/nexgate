import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import { ErrorNotice } from '@/app/ErrorNotice'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FieldError, FieldHint, Input, Label } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSession } from '@/session/session'
import { useSpaceCategories } from './CategoryField'
import { MaxWeight, MinWeight, type SpaceCategory, spaceCategoriesKey } from './model'

type Editing = { mode: 'create' } | { mode: 'edit'; category: SpaceCategory }

/**
 * Categorías del árbol de la organización (categorize-space-tree-order, D-50): nombre, peso y cuántos elementos usan cada
 * una. Las gestiona solo quien gestiona los espacios de toda la organización; los demás las ven sin acciones.
 */
export function CategoriesPage() {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const canManage = session.status === 'active' && session.permissions.some((p) => p.name === 'spaces.manage' && p.organization)
  const queryClient = useQueryClient()
  const categories = useSpaceCategories()
  const [editing, setEditing] = useState<Editing | null>(null)
  const [deleting, setDeleting] = useState<SpaceCategory | null>(null)

  const remove = useMutation({
    mutationFn: async (category: SpaceCategory) =>
      unwrap(await api.DELETE('/api/v1/space-categories/{id}', { params: { path: { id: category.id } } })),
    onSuccess: async () => {
      setDeleting(null)
      await queryClient.invalidateQueries({ queryKey: spaceCategoriesKey(organizationId) })
    },
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('categories.title')}
        description={t('categories.description')}
        actions={
          canManage && (
            <Button onClick={() => setEditing({ mode: 'create' })}>
              <Plus />
              {t('categories.create')}
            </Button>
          )
        }
      />
      {!canManage && session.status === 'active' && <Alert>{t('categories.readOnly')}</Alert>}
      {categories.isPending && (
        <div aria-busy="true" className="space-y-2">
          <span role="status" className="sr-only">
            {t('app.loading')}
          </span>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 max-w-xl" />
          ))}
        </div>
      )}
      {categories.isError && <ErrorNotice error={categories.error} onRetry={() => void categories.refetch()} />}
      {categories.data && (
        <Table aria-label={t('categories.title')}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('categories.name')}</TableHead>
              <TableHead className="w-24">{t('categories.weight')}</TableHead>
              <TableHead className="w-32">{t('categories.usage')}</TableHead>
              {canManage && <TableHead className="w-0" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.data.map((category) => (
              <CategoryRow
                key={category.id}
                category={category}
                canManage={canManage}
                onEdit={() => setEditing({ mode: 'edit', category })}
                onDelete={() => setDeleting(category)}
              />
            ))}
          </TableBody>
        </Table>
      )}
      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <SheetContent closeLabel={t('spaces.close')}>
          {editing && <CategoryForm editing={editing} onDone={() => setEditing(null)} />}
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
            remove.reset()
          }
        }}
        title={t('categories.deleteTitle', { name: deleting?.name ?? '' })}
        description={t('categories.deleteDescription')}
        confirmLabel={remove.isPending ? t('categories.deleting') : t('categories.delete')}
        cancelLabel={t('categories.cancel')}
        pending={remove.isPending}
        error={remove.error ? describeError(remove.error, t) : null}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}

function CategoryRow({
  category,
  canManage,
  onEdit,
  onDelete,
}: {
  category: SpaceCategory
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  // Las por omisión no se borran (de ellas sale la categoría de cada tipo) y una en uso tampoco: se explica por qué.
  const why = category.defaultKey ? t('categories.whyDefault') : category.usageCount > 0 ? t('categories.whyInUse') : null
  return (
    <TableRow>
      <TableCell className="font-medium">
        <span className="flex flex-wrap items-center gap-2">
          {category.name}
          {category.defaultKey && <Badge variant="secondary">{t('categories.default')}</Badge>}
        </span>
      </TableCell>
      <TableCell className="tabular-nums">{category.weight}</TableCell>
      <TableCell className="text-muted-foreground">{t('categories.usageCount', { count: category.usageCount })}</TableCell>
      {canManage && (
        <TableCell>
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" aria-label={t('categories.editNamed', { name: category.name })} onClick={onEdit}>
              <Pencil />
            </Button>
            {why ? (
              <span className="sr-only">{why}</span>
            ) : (
              <Button variant="ghost" size="icon" aria-label={t('categories.deleteNamed', { name: category.name })} onClick={onDelete}>
                <Trash2 />
              </Button>
            )}
            {why && (
              <span aria-hidden="true" title={why} className="max-w-56 text-xs text-muted-foreground">
                {why}
              </span>
            )}
          </div>
        </TableCell>
      )}
    </TableRow>
  )
}

function CategoryForm({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const existing = editing.mode === 'edit' ? editing.category : null
  const [name, setName] = useState(existing?.name ?? '')
  const [weight, setWeight] = useState(existing ? String(existing.weight) : '')
  const [missing, setMissing] = useState<{ name?: boolean; weight?: boolean }>({})

  const save = useMutation({
    mutationFn: async () => {
      const body = { name: name.trim(), weight: Number(weight) }
      return existing
        ? unwrap(await api.PUT('/api/v1/space-categories/{id}', { params: { path: { id: existing.id } }, body }))
        : unwrap(await api.POST('/api/v1/space-categories', { body }))
    },
    onSuccess: async () => {
      // El peso ordena los árboles de todas las propiedades: se vuelven a pedir espacios y puertas.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: spaceCategoriesKey(organizationId) }),
        queryClient.invalidateQueries({ queryKey: ['org', organizationId, 'sites'] }),
      ])
      onDone()
    },
  })

  const error = save.error instanceof ApiError ? save.error : null
  const nameError = missing.name ? t('categories.nameRequired') : error?.fieldError('name')
  const weightError = missing.weight ? t('categories.weightRequired') : error?.fieldError('weight')
  const general = save.error && !nameError && !weightError ? describeError(save.error, t) : null

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = Number(weight)
    const next = { name: !name.trim(), weight: weight.trim() === '' || !Number.isInteger(value) || value < MinWeight || value > MaxWeight }
    setMissing(next)
    if (!next.name && !next.weight) {
      save.mutate()
    }
  }

  const title = existing ? t('categories.editTitle') : t('categories.createTitle')
  return (
    <form aria-label={title} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{t('categories.formDescription')}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {general && <Alert variant="destructive">{general}</Alert>}
        <div className="space-y-2">
          <Label htmlFor="category-name">{t('categories.name')}</Label>
          <Input
            id="category-name"
            value={name}
            maxLength={60}
            placeholder={t('categories.namePlaceholder')}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? 'category-name-error' : undefined}
            onChange={(e) => setName(e.target.value)}
          />
          <FieldError id="category-name-error" message={nameError} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category-weight">{t('categories.weight')}</Label>
          <Input
            id="category-weight"
            type="number"
            inputMode="numeric"
            min={MinWeight}
            max={MaxWeight}
            step={1}
            className="w-28"
            value={weight}
            aria-invalid={!!weightError}
            aria-describedby={weightError ? 'category-weight-error' : 'category-weight-hint'}
            onChange={(e) => setWeight(e.target.value)}
          />
          <FieldHint id="category-weight-hint">{t('spaces.categoryHint')}</FieldHint>
          <FieldError id="category-weight-error" message={weightError} />
        </div>
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('categories.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {save.isPending ? t('categories.saving') : t('categories.save')}
        </Button>
      </SheetFooter>
    </form>
  )
}
