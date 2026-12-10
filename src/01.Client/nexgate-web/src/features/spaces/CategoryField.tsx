import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api/client'
import { unwrap } from '@/api/errors'
import { FieldError, FieldHint, Input, Label, Select } from '@/components/ui/form'
import { useSession } from '@/session/session'
import { type CategoryKey, defaultCategoryKeys, MaxPosition, MinPosition, type SpaceCategory, spaceCategoriesKey } from './model'

/** Categorías del árbol de la organización activa, ordenadas por peso y nombre (D-50). */
export function useSpaceCategories() {
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  return useQuery({
    queryKey: spaceCategoriesKey(organizationId),
    queryFn: async () => unwrap(await api.GET('/api/v1/space-categories')),
  })
}

/** Categoría y posición que se editan en un formulario (D-50). */
export interface CategoryState {
  categories: SpaceCategory[]
  /** La categoría que muestra el selector: la elegida o, sin elegir, la por omisión del tipo. */
  categoryId: string
  choose: (categoryId: string) => void
  position: string
  setPosition: (value: string) => void
  /** Lo que se envía a la API: sin elegir, la categoría va nula (la del tipo al crear, la actual al editar). */
  body: { categoryId: string | null; position: number | null }
}

/**
 * Estado de la categoría de un formulario. Con una guardada (edición) se respeta; sin ella (alta), sigue al tipo elegido
 * hasta que el usuario elija otra.
 */
export function useCategory(type: string, saved?: { categoryId?: string | null; position?: number | null }): CategoryState {
  const categories = useSpaceCategories().data ?? []
  const [chosen, setChosen] = useState<string | null>(saved?.categoryId ?? null)
  const [position, setPosition] = useState(saved?.position == null ? '' : String(saved.position))
  const key = defaultCategoryKeys[type as keyof typeof defaultCategoryKeys] as CategoryKey | null | undefined
  const byType = categories.find((c) => c.defaultKey === key)?.id ?? ''
  const trimmed = position.trim()
  return {
    categories,
    categoryId: chosen ?? byType,
    choose: setChosen,
    position,
    setPosition,
    body: { categoryId: chosen, position: trimmed === '' ? null : Number(trimmed) },
  }
}

/**
 * Selector "Categoría en el árbol" y, en "Avanzado", la posición dentro de la categoría: entre hermanos va primero la
 * categoría de menor peso.
 */
export function CategoryField({
  id,
  state,
  categoryError,
  positionError,
}: {
  id: string
  state: CategoryState
  categoryError?: string
  positionError?: string
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor={`${id}-category`}>{t('spaces.category')}</Label>
        <Select
          id={`${id}-category`}
          value={state.categoryId}
          aria-invalid={!!categoryError}
          aria-describedby={categoryError ? `${id}-category-error` : `${id}-category-hint`}
          onChange={(e) => state.choose(e.target.value)}
        >
          {state.categoryId === '' && <option value="" disabled />}
          {state.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {t('spaces.categoryOption', { name: category.name, weight: category.weight })}
            </option>
          ))}
        </Select>
        <FieldHint id={`${id}-category-hint`}>{t('spaces.categoryHint')}</FieldHint>
        <FieldError id={`${id}-category-error`} message={categoryError} />
      </div>
      <details className="group rounded-lg border px-3 py-2" open={!!positionError || state.position !== '' || undefined}>
        <summary className="cursor-pointer text-sm font-medium">{t('spaces.advanced')}</summary>
        <div className="mt-3 space-y-2">
          <Label htmlFor={`${id}-position`}>{t('spaces.position')}</Label>
          <Input
            id={`${id}-position`}
            type="number"
            inputMode="numeric"
            min={MinPosition}
            max={MaxPosition}
            step={1}
            className="w-28"
            value={state.position}
            aria-invalid={!!positionError}
            aria-describedby={positionError ? `${id}-position-error` : `${id}-position-hint`}
            onChange={(e) => state.setPosition(e.target.value)}
          />
          <FieldHint id={`${id}-position-hint`}>{t('spaces.positionHint')}</FieldHint>
          <FieldError id={`${id}-position-error`} message={positionError} />
        </div>
      </details>
    </div>
  )
}
