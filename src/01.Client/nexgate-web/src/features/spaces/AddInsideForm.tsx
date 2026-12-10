import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Site } from '@/components/property/property'
import { Label, Select } from '@/components/ui/form'
import { type AccessPoint, type AccessPointType, accessPointTypes, childSpaceTypes, type Space, type SpaceTree, type SpaceType } from './model'
import { AccessPointForm } from './AccessPointForm'
import { SpaceForm, suggestedChildType } from './SpaceForm'
import { useCategory } from './CategoryField'

/** Lo agregado dentro de un espacio: un espacio hijo o una puerta que da acceso a él. */
export type AddedInside = { kind: 'space'; space: Space } | { kind: 'point'; point: AccessPoint }

/** Valor del selector: el grupo y el tipo, para que no se confundan los nombres de los dos catálogos. */
type Choice = `space:${SpaceType}` | `point:${AccessPointType}`

/**
 * "Agregar adentro" con un solo selector de tipos de espacio y de puerta, agrupados (unify-access-points-in-space-tree,
 * D-48). Con un tipo de espacio carga un espacio hijo; con uno de puerta, una puerta que da acceso a este espacio.
 */
export function AddInsideForm({
  site,
  tree,
  parent,
  onDone,
}: {
  site: Site
  tree: SpaceTree
  parent: Space
  onDone: (added: AddedInside | null) => void
}) {
  const { t } = useTranslation()
  const [choice, setChoice] = useState<Choice>(`space:${suggestedChildType(parent.type)}`)
  const [group, value] = choice.split(':') as ['space' | 'point', string]
  // La categoría sigue al tipo elegido, de espacio o de puerta, hasta que el usuario elija otra (D-50).
  const category = useCategory(value)

  const typeField = (
    <div className="space-y-2">
      <Label htmlFor="add-type">{t('spaces.type')}</Label>
      <Select id="add-type" value={choice} onChange={(e) => setChoice(e.target.value as Choice)}>
        <optgroup label={t('spaces.typeGroups.spaces')}>
          {childSpaceTypes.map((type) => (
            <option key={type} value={`space:${type}`}>
              {t(`spaces.types.${type}`)}
            </option>
          ))}
        </optgroup>
        <optgroup label={t('spaces.typeGroups.points')}>
          {accessPointTypes.map((type) => (
            <option key={type} value={`point:${type}`}>
              {t(`spaces.points.types.${type}`)}
            </option>
          ))}
        </optgroup>
      </Select>
    </div>
  )

  return group === 'space' ? (
    <SpaceForm
      key="space"
      site={site}
      tree={tree}
      editing={{ mode: 'child', parent }}
      initialType={value as SpaceType}
      typeField={typeField}
      category={category}
      onDone={(saved) => onDone(saved ? { kind: 'space', space: saved } : null)}
    />
  ) : (
    <AccessPointForm
      key="point"
      site={site}
      tree={tree}
      editing={{ mode: 'create', toSpaceId: parent.id, type: value as AccessPointType }}
      typeField={typeField}
      category={category}
      onDone={(saved) => onDone(saved ? { kind: 'point', point: saved } : null)}
    />
  )
}
