import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { House, Plus, Settings2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import { ErrorNotice } from '@/app/ErrorNotice'
import type { Site } from '@/components/property/property'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FieldError, Input, Label, Select } from '@/components/ui/form'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { subjectsKey, type Subject } from '@/features/access/model'
import { PersonPicker } from '@/features/access/PersonPicker'
import { subjectName } from '@/features/access/person'
import type { AccessPoint, Space, SpaceTree } from '@/features/spaces/model'
import { formatSiteDateTime, toSiteInstant } from '@/lib/zoned-time'
import { hasPermissionOnSite, useSession } from '@/session/session'
import { type Group, groupLabel, groupParam, groupsKey, siteKey, spaceIdsOf, useGroups } from './model'
import { OccupancyPanel } from './OccupancyPanel'

/**
 * Quién ocupa el espacio (define-occupancies-in-spaces, D-47): sus ocupaciones, cada una por sus espacios y su titular,
 * con lo que hace falta para agregar una nueva o existente, quitarla del espacio y gestionarla en un panel lateral.
 */
export function SpaceOccupancies({ site, space, tree, points }: { site: Site; space: Space; tree: SpaceTree; points: AccessPoint[] }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const canManage = hasPermissionOnSite(session, 'access.manage', site.id)
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<{ group: Group; occupancyId: string; last: boolean } | null>(null)
  const groups = useGroups(site.id)
  const subjects = useQuery({
    queryKey: subjectsKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/subjects', { params: { path: { siteId: site.id } } })),
  })
  const nameOf = (id: string) => {
    const subject = subjects.data?.find((s) => s.id === id)
    return subject ? subjectName(subject) : '…'
  }
  const labelOf = (group: Group) => groupLabel({ holderSubjectId: group.holderSubjectId, spaceIds: spaceIdsOf(group) }, tree, nameOf)
  const here = (groups.data ?? []).filter((g) => g.occupancies.some((o) => o.spaceId === space.id))
  const open = groups.data?.find((g) => g.id === params.get(groupParam)) ?? null
  const remove = useMutation({
    mutationFn: async ({ group, occupancyId }: { group: Group; occupancyId: string }) =>
      unwrap(await api.DELETE('/api/v1/groups/{id}/occupancies/{occupancyId}', { params: { path: { id: group.id, occupancyId } } })),
    onSuccess: async () => {
      setRemoving(null)
      await queryClient.invalidateQueries({ queryKey: siteKey(organizationId, site.id) })
    },
  })

  function openGroup(id: string | null) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (id) next.set(groupParam, id)
        else next.delete(groupParam)
        return next
      },
      { replace: true },
    )
  }

  return (
    <section className="space-y-3 p-5" aria-labelledby="space-occupancies-title">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="space-occupancies-title" className="flex flex-1 items-center gap-2 text-sm font-semibold">
          <House className="size-4 text-muted-foreground" aria-hidden="true" />
          {t('groups.title')}
        </h3>
        {canManage && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus />
            {t('groups.add')}
          </Button>
        )}
      </div>
      {(groups.isPending || subjects.isPending) && <Skeleton className="h-16" />}
      {groups.isError && <ErrorNotice error={groups.error} onRetry={() => void groups.refetch()} />}
      {groups.data && subjects.data && here.length === 0 && <p className="text-sm text-muted-foreground">{t('groups.noneInSpace')}</p>}
      {groups.data && subjects.data && here.length > 0 && (
        <ul className="space-y-2" aria-label={t('groups.ofSpace', { name: space.name })}>
          {here.map((group) => {
            const occupancy = group.occupancies.find((o) => o.spaceId === space.id)!
            const label = labelOf(group)
            return (
              <li key={group.id} className="space-y-1 rounded-lg border px-3 py-2 text-sm" aria-label={label}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 font-medium">{label}</span>
                  <Button size="sm" variant="ghost" onClick={() => openGroup(group.id)} aria-label={t('groups.manageNamed', { name: label })}>
                    <Settings2 />
                    {canManage ? t('groups.manage') : t('groups.view')}
                  </Button>
                  {canManage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setRemoving({ group, occupancyId: occupancy.id, last: group.occupancies.length === 1 })}
                    >
                      {t('groups.removeFromSpace')}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('groups.membersCount', { count: group.members.length })}
                  {occupancy.validUntil ? ` · ${t('access.validity.until', { until: formatSiteDateTime(occupancy.validUntil, site.timeZone) })}` : ''}
                </p>
                <div className="flex flex-wrap gap-1">
                  {group.members.map((m) => (
                    <Badge key={m.id} variant={m.role === 'member' ? 'secondary' : 'info'}>
                      {nameOf(m.subjectId)}
                    </Badge>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Sheet open={adding} onOpenChange={setAdding}>
        <SheetContent closeLabel={t('spaces.close')}>
          {adding && subjects.data && groups.data && (
            <AddOccupancyForm
              site={site}
              space={space}
              subjects={subjects.data}
              // Las ocupaciones sin espacio, de antes de D-47, no se ofrecen: no se las podría distinguir (design, decisión 4).
              candidates={groups.data.filter((g) => g.occupancies.length > 0 && !g.occupancies.some((o) => o.spaceId === space.id))}
              labelOf={labelOf}
              onDone={() => setAdding(false)}
            />
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={open !== null} onOpenChange={(value) => !value && openGroup(null)}>
        <SheetContent closeLabel={t('spaces.close')} className="sm:max-w-2xl">
          {open && subjects.data && (
            <OccupancyPanel
              key={open.id}
              site={site}
              group={open}
              subjects={subjects.data}
              tree={tree}
              points={points}
              canManage={canManage}
              nameOf={nameOf}
              onDeleted={() => openGroup(null)}
            />
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(value) => {
          if (!value) {
            setRemoving(null)
            remove.reset()
          }
        }}
        title={removing ? t('groups.removeFromSpaceTitle', { name: labelOf(removing.group), space: space.name }) : ''}
        description={removing ? t(removing.last ? 'groups.vacateLastDescription' : 'groups.removeFromSpaceDescription', { space: space.name }) : ''}
        confirmLabel={t('groups.removeFromSpace')}
        cancelLabel={t('spaces.cancel')}
        pending={remove.isPending}
        error={remove.error ? describeError(remove.error, t) : null}
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </section>
  )
}

type Mode = 'new' | 'existing'

function AddOccupancyForm({
  site,
  space,
  subjects,
  candidates,
  labelOf,
  onDone,
}: {
  site: Site
  space: Space
  subjects: Subject[]
  candidates: Group[]
  labelOf: (group: Group) => string
  onDone: () => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<Mode>('new')
  const [holder, setHolder] = useState('')
  const [existing, setExisting] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [checked, setChecked] = useState(false)
  const until = validUntil ? toSiteInstant(validUntil, site.timeZone) : null
  const save = useMutation({
    mutationFn: async () =>
      mode === 'new'
        ? unwrap(
            await api.POST('/api/v1/sites/{siteId}/groups', {
              params: { path: { siteId: site.id } },
              body: { holderSubjectId: holder, spaceId: space.id, validFrom: null, validUntil: until },
            }),
          )
        : unwrap(
            await api.POST('/api/v1/groups/{id}/occupancies', {
              params: { path: { id: existing } },
              body: { spaceId: space.id, validFrom: null, validUntil: until },
            }),
          ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: groupsKey(organizationId, site.id) })
      onDone()
    },
  })
  const error = save.error instanceof ApiError ? save.error : null
  const missing = mode === 'new' ? !holder : !existing

  function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (missing) return
    save.mutate()
  }

  return (
    <form aria-label={t('groups.addTitle', { space: space.name })} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{t('groups.addTitle', { space: space.name })}</SheetTitle>
        <SheetDescription>{t('groups.addDescription')}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {save.error && !error?.fieldError('holderSubjectId') && <Alert variant="destructive">{describeError(save.error, t)}</Alert>}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t('groups.addMode')}</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="occupancy-mode" checked={mode === 'new'} onChange={() => setMode('new')} />
            {t('groups.addNew')}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="occupancy-mode" checked={mode === 'existing'} disabled={candidates.length === 0} onChange={() => setMode('existing')} />
            {t('groups.addExisting')}
          </label>
        </fieldset>
        {mode === 'new' ? (
          <div className="space-y-2">
            <Label htmlFor="occupancy-holder">{t('groups.holder')}</Label>
            <PersonPicker id="occupancy-holder" subjects={subjects} value={holder} onChange={setHolder} />
            <FieldError
              id="occupancy-holder-error"
              message={checked && !holder ? t('groups.holderRequired') : error?.fieldError('holderSubjectId')}
            />
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="occupancy-existing">{t('groups.existing')}</Label>
            <Select id="occupancy-existing" value={existing} onChange={(e) => setExisting(e.target.value)}>
              <option value="" disabled>
                {t('groups.chooseExisting')}
              </option>
              {candidates
                .map((g) => ({ id: g.id, label: labelOf(g) }))
                .sort((a, b) => a.label.localeCompare(b.label))
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
            </Select>
            <FieldError id="occupancy-existing-error" message={checked && !existing ? t('groups.existingRequired') : undefined} />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="occupancy-until">{t('groups.occupancyUntil')}</Label>
          <Input id="occupancy-until" type="datetime-local" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          <FieldError id="occupancy-until-error" message={error?.fieldError('validUntil')} />
        </div>
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('spaces.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {t('spaces.save')}
        </Button>
      </SheetFooter>
    </form>
  )
}
