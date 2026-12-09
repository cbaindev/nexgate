import { ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/form'
import { cn } from '@/lib/utils'
import { type AccessPoint, accessPointIcons, compareByWeight, normalize, type Space, spaceIcons, type SpaceTree } from './model'

/** Lo elegido en el árbol: un espacio o una puerta (D-48). */
export type TreeSelection = { kind: 'space' | 'point'; id: string } | null

/**
 * Árbol de la propiedad con listas anidadas y un botón de despliegue por nodo (design de add-spaces-screens, decisión 3).
 * Cada puerta cuelga del espacio al que da acceso (unify-access-points-in-space-tree, D-48), mezclada con sus espacios
 * hijos por peso y nombre (D-49). Empiezan desplegados la raíz, su primer nivel y los ancestros de lo elegido; con filtro, lo necesario para ver
 * cada coincidencia, sea un espacio o una puerta.
 */
export function SpaceTreeView({
  tree,
  points,
  selected,
  onSelectSpace,
  onSelectPoint,
}: {
  tree: SpaceTree
  points: AccessPoint[]
  selected: TreeSelection
  onSelectSpace: (id: string) => void
  onSelectPoint: (id: string) => void
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const pointsBySpace = new Map<string, AccessPoint[]>()
  for (const point of points) {
    pointsBySpace.set(point.toSpaceId, [...(pointsBySpace.get(point.toSpaceId) ?? []), point])
  }
  // Los espacios que hay que desplegar para ver lo elegido: los ancestros del espacio, o el destino de la puerta y los suyos.
  const openFor = (selection: TreeSelection): string[] => {
    if (!selection) return []
    if (selection.kind === 'space') return tree.byId.get(selection.id)?.ancestorIds ?? []
    const target = points.find((p) => p.id === selection.id)?.toSpaceId
    const space = target ? tree.byId.get(target) : undefined
    return space ? [...space.ancestorIds, space.id] : []
  }
  const selectedKey = selected ? `${selected.kind}:${selected.id}` : null
  const [toggled, setToggled] = useState<Map<string, boolean>>(() => new Map(openFor(selected).map((id) => [id, true])))
  // Al elegir otra cosa se despliegan sus ancestros, y lo que ya estaba desplegado sigue así (no se pliega al subir).
  const [shown, setShown] = useState(selectedKey)
  if (shown !== selectedKey) {
    setShown(selectedKey)
    setToggled((current) => {
      const next = new Map(current)
      openFor(selected).forEach((id) => next.set(id, true))
      return next
    })
  }

  const wanted = normalize(query.trim())
  const spaceFilter = tree.filter(query)
  const pointMatches = wanted ? new Set(points.filter((p) => normalize(p.name).includes(wanted)).map((p) => p.id)) : null
  const visible = new Set(spaceFilter?.visible ?? [])
  if (pointMatches) {
    for (const point of points.filter((p) => pointMatches.has(p.id))) {
      const target = tree.byId.get(point.toSpaceId)
      if (target) [...target.ancestorIds, target.id].forEach((id) => visible.add(id))
    }
  }
  const filtering = !!wanted
  const childSpaces = (space: Space) => tree.childrenOf(space.id).filter((child) => !filtering || visible.has(child.id))
  const childPoints = (space: Space) => (pointsBySpace.get(space.id) ?? []).filter((p) => !pointMatches || pointMatches.has(p.id))

  function expanded(space: Space) {
    if (filtering) {
      return childSpaces(space).length + childPoints(space).length > 0
    }

    return toggled.get(space.id) ?? space.depth <= 1
  }

  function toggle(space: Space) {
    setToggled((current) => new Map(current).set(space.id, !expanded(space)))
  }

  const roots = filtering ? tree.roots.filter((r) => visible.has(r.id)) : tree.roots
  const itemClass = (current: boolean) =>
    cn(
      'flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors outline-none',
      'hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring',
      current && 'bg-primary/10 font-medium text-primary hover:bg-primary/15 hover:text-primary',
    )

  const renderPoint = (point: AccessPoint, depth: number) => {
    const Icon = accessPointIcons[point.type] ?? accessPointIcons.door!
    const current = selected?.kind === 'point' && selected.id === point.id
    return (
      <li key={`point-${point.id}`}>
        <div className="flex items-center gap-0.5" style={{ paddingLeft: `${depth * 1.25}rem` }}>
          <span className="size-7 shrink-0" aria-hidden="true" />
          <button type="button" aria-current={current ? 'true' : undefined} onClick={() => onSelectPoint(point.id)} className={itemClass(current)}>
            <Icon className="size-4 shrink-0 text-muted-foreground" role="img" aria-label={t(`spaces.points.types.${point.type}`, { defaultValue: point.type })} />
            <span className="truncate">
              <Highlight text={point.name} wanted={pointMatches?.has(point.id) ? wanted : ''} />
            </span>
          </button>
        </div>
      </li>
    )
  }

  const renderNode = (space: Space) => {
    const children = childSpaces(space)
    const doors = childPoints(space)
    const hasChildren = children.length + doors.length > 0
    const isOpen = hasChildren && expanded(space)
    const Icon = spaceIcons[space.type] ?? spaceIcons.zone!
    const groupId = `space-children-${space.id}`
    const current = selected?.kind === 'space' && selected.id === space.id
    return (
      <li key={space.id}>
        <div className="flex items-center gap-0.5" style={{ paddingLeft: `${space.depth * 1.25}rem` }}>
          {hasChildren ? (
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={groupId}
              aria-label={t(isOpen ? 'spaces.collapse' : 'spaces.expand', { name: space.name })}
              onClick={() => toggle(space)}
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
              disabled={filtering}
            >
              <ChevronRight className={cn('size-4 transition-transform', isOpen && 'rotate-90')} aria-hidden="true" />
            </button>
          ) : (
            <span className="size-7 shrink-0" aria-hidden="true" />
          )}
          <button type="button" aria-current={current ? 'true' : undefined} onClick={() => onSelectSpace(space.id)} className={itemClass(current)}>
            <Icon className="size-4 shrink-0 opacity-80" role="img" aria-label={t(`spaces.types.${space.type}`, { defaultValue: space.type })} />
            <span className="truncate">
              <Highlight text={space.name} wanted={spaceFilter?.matches.has(space.id) ? wanted : ''} />
            </span>
            {space.isCommon && (
              <Badge variant="info" className="ml-auto shrink-0">
                {t('spaces.common')}
              </Badge>
            )}
          </button>
        </div>
        {isOpen && (
          <ul id={groupId} role="group">
            {[...children.map((child) => ({ kind: 'space' as const, item: child })), ...doors.map((point) => ({ kind: 'point' as const, item: point }))]
              .sort((a, b) => compareByWeight(a.item, b.item))
              .map((entry) => (entry.kind === 'space' ? renderNode(entry.item) : renderPoint(entry.item, space.depth + 1)))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('spaces.filterPlaceholder')}
          aria-label={t('spaces.filter')}
          className="pl-9"
        />
      </div>
      {roots.length === 0 ? (
        <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t('spaces.noMatches')}</p>
      ) : (
        <ul aria-label={t('spaces.treeLabel')} className="space-y-0.5">
          {roots.map(renderNode)}
        </ul>
      )}
    </div>
  )
}

/** Resalta el texto que coincide con el filtro (las posiciones de `normalize` coinciden con las del original). */
function Highlight({ text, wanted }: { text: string; wanted: string }) {
  const at = wanted ? normalize(text).indexOf(wanted) : -1
  if (at < 0) {
    return text
  }

  const chars = Array.from(text)
  return (
    <>
      {chars.slice(0, at).join('')}
      <mark className="rounded-sm bg-warning/25 px-0.5 text-inherit">{chars.slice(at, at + wanted.length).join('')}</mark>
      {chars.slice(at + wanted.length).join('')}
    </>
  )
}
