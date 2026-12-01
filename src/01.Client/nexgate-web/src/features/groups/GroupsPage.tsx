import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Crown, House, Briefcase, KeyRound, MapPin, Plus, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import type { components } from '@/api/schema'
import { ErrorNotice } from '@/app/ErrorNotice'
import { type Site, useCurrentSite } from '@/components/property/property'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { FieldError, Input, Label, Select } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { subjectsKey, type Subject } from '@/features/access/model'
import { subjectName } from '@/features/access/person'
import { useSiteStructure } from '@/features/spaces/queries'
import { formatSiteDateTime, toSiteInstant } from '@/lib/zoned-time'
import { hasPermissionOnSite, useSession } from '@/session/session'

export type Group = components['schemas']['UnitDto']
type GroupGrant = components['schemas']['GroupGrantDto']

const groupParam = 'ocupacion'
const siteKey = (o: string | null, s: string) => ['org', o, 'sites', s] as const
export const groupsKey = (o: string | null, s: string) => [...siteKey(o, s), 'groups'] as const
const groupGrantsKey = (o: string | null, s: string, g: string) => [...groupsKey(o, s), g, 'grants'] as const

/**
 * Ocupaciones de la propiedad (add-occupancy-model; en el código `Unit`, en la interfaz "Ocupación", D-45): en una
 * vivienda, la familia; en una oficina, el equipo. Titular, co-titular, integrantes, espacios ocupados, delegaciones y
 * los permisos de toda la ocupación.
 */
export function GroupsPage() {
  const { t } = useTranslation()
  const site = useCurrentSite()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const canManage = hasPermissionOnSite(session, 'access.manage', site.id)
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const groups = useQuery({
    queryKey: groupsKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/groups', { params: { path: { siteId: site.id } } })),
  })
  const subjects = useQuery({
    queryKey: subjectsKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/subjects', { params: { path: { siteId: site.id } } })),
  })
  const selectedId = params.get(groupParam)
  const selected = groups.data?.find((g) => g.id === selectedId) ?? null
  const nameOf = (id: string) => {
    const subject = subjects.data?.find((s) => s.id === id)
    return subject ? subjectName(subject) : '…'
  }

  function select(id: string) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set(groupParam, id)
      return next
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('groups.title')}
        description={t('groups.description')}
        actions={
          canManage && (
            <Button onClick={() => setCreating(true)}>
              <Plus />
              {t('groups.create')}
            </Button>
          )
        }
      />
      {(groups.isPending || subjects.isPending) && <Skeleton className="h-48" />}
      {groups.isError && <ErrorNotice error={groups.error} onRetry={() => void groups.refetch()} />}
      {groups.data && groups.data.length === 0 && (
        <div className="rounded-2xl border border-dashed bg-card/50">
          <EmptyState icon={Users} title={t('groups.empty')}>
            {t('groups.emptyDescription')}
          </EmptyState>
        </div>
      )}
      {groups.data && groups.data.length > 0 && subjects.data && (
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card className="p-2">
            <ul className="space-y-1" aria-label={t('groups.listLabel')}>
              {groups.data.map((group) => {
                const Icon = group.kind === 'office' ? Briefcase : House
                return (
                  <li key={group.id}>
                    <button
                      type="button"
                      aria-current={group.id === selected?.id}
                      onClick={() => select(group.id)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent aria-[current=true]:bg-accent"
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{group.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {t(`groups.kinds.${group.kind}`)} · {t('groups.holderNamed', { name: nameOf(group.holderSubjectId) })} ·{' '}
                          {t('groups.membersCount', { count: group.members.length })}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>
          {selected ? (
            <GroupDetail key={selected.id} site={site} group={selected} subjects={subjects.data} canManage={canManage} nameOf={nameOf} />
          ) : (
            <div className="rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center text-sm text-muted-foreground">{t('groups.pick')}</div>
          )}
        </div>
      )}
      <Sheet open={creating} onOpenChange={setCreating}>
        <SheetContent closeLabel={t('spaces.close')}>
          {creating && subjects.data && (
            <CreateGroupForm
              site={site}
              subjects={subjects.data}
              onDone={(id) => {
                setCreating(false)
                if (id) select(id)
              }}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function CreateGroupForm({ site, subjects, onDone }: { site: Site; subjects: Subject[]; onDone: (id: string | null) => void }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'household' | 'office'>('household')
  const [holder, setHolder] = useState('')
  const [checked, setChecked] = useState(false)
  const save = useMutation({
    mutationFn: async () =>
      unwrap(await api.POST('/api/v1/sites/{siteId}/groups', { params: { path: { siteId: site.id } }, body: { name, kind, holderSubjectId: holder } })),
    onSuccess: async (group) => {
      await queryClient.invalidateQueries({ queryKey: groupsKey(organizationId, site.id) })
      onDone(group.id)
    },
  })
  const error = save.error instanceof ApiError ? save.error : null

  function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (!name.trim() || !holder) return
    save.mutate()
  }

  return (
    <form aria-label={t('groups.createTitle')} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{t('groups.createTitle')}</SheetTitle>
        <SheetDescription>{t('groups.createDescription')}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {save.error && !error?.fieldError('name') && <Alert variant="destructive">{describeError(save.error, t)}</Alert>}
        <div className="space-y-2">
          <Label htmlFor="group-name">{t('groups.name')}</Label>
          <Input id="group-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          <FieldError id="group-name-error" message={checked && !name.trim() ? t('groups.nameRequired') : error?.fieldError('name')} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="group-kind">{t('groups.kind')}</Label>
          <Select id="group-kind" value={kind} onChange={(e) => setKind(e.target.value as 'household' | 'office')}>
            <option value="household">{t('groups.kinds.household')}</option>
            <option value="office">{t('groups.kinds.office')}</option>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="group-holder">{t('groups.holder')}</Label>
          <Select id="group-holder" value={holder} onChange={(e) => setHolder(e.target.value)}>
            <option value="" disabled>
              {t('groups.choosePerson')}
            </option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {subjectName(s)}
              </option>
            ))}
          </Select>
          <FieldError id="group-holder-error" message={checked && !holder ? t('groups.holderRequired') : undefined} />
        </div>
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          {t('spaces.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {t('spaces.save')}
        </Button>
      </SheetFooter>
    </form>
  )
}

type Confirming = { kind: 'transfer' | 'remove'; membershipId: string; name: string } | null

function GroupDetail({
  site,
  group,
  subjects,
  canManage,
  nameOf,
}: {
  site: Site
  group: Group
  subjects: Subject[]
  canManage: boolean
  nameOf: (id: string) => string
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const { tree, points } = useSiteStructure(site.id)
  const [confirming, setConfirming] = useState<Confirming>(null)
  const [newMember, setNewMember] = useState('')
  const [newRole, setNewRole] = useState<'member' | 'co_holder'>('member')
  const [newSpace, setNewSpace] = useState('')
  const [delegate, setDelegate] = useState('')
  const [delegateUntil, setDelegateUntil] = useState('')
  const office = group.kind === 'office'
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: siteKey(organizationId, site.id) })
  }
  const change = useMutation({
    mutationFn: async (run: () => Promise<unknown>) => run(),
    onSuccess: async () => {
      setConfirming(null)
      await refresh()
    },
  })
  const grants = useQuery({
    queryKey: groupGrantsKey(organizationId, site.id, group.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/groups/{id}/grants', { params: { path: { id: group.id } } })),
  })
  const holderOrCo = group.members.filter((m) => m.role !== 'member').map((m) => m.subjectId)
  const outside = subjects.filter((s) => !group.members.some((m) => m.subjectId === s.id))
  const id = group.id

  const call = {
    addMember: () =>
      change.mutate(async () =>
        unwrap(await api.POST('/api/v1/groups/{id}/members', { params: { path: { id } }, body: { subjectId: newMember, role: newRole, validFrom: null, validUntil: null } })),
      ),
    role: (membershipId: string, role: 'member' | 'co_holder') =>
      change.mutate(async () =>
        unwrap(await api.PUT('/api/v1/groups/{id}/members/{membershipId}/role', { params: { path: { id, membershipId } }, body: { role } })),
      ),
    transfer: (membershipId: string) =>
      change.mutate(async () => unwrap(await api.PUT('/api/v1/groups/{id}/holder', { params: { path: { id }, query: { membershipId } } }))),
    remove: (membershipId: string) =>
      change.mutate(async () => unwrap(await api.DELETE('/api/v1/groups/{id}/members/{membershipId}', { params: { path: { id, membershipId } } }))),
    occupy: () =>
      change.mutate(async () => unwrap(await api.POST('/api/v1/groups/{id}/occupancies', { params: { path: { id } }, body: { spaceId: newSpace, validFrom: null, validUntil: null } }))),
    vacate: (occupancyId: string) =>
      change.mutate(async () => unwrap(await api.DELETE('/api/v1/groups/{id}/occupancies/{occupancyId}', { params: { path: { id, occupancyId } } }))),
    delegate: () =>
      change.mutate(async () =>
        unwrap(
          await api.POST('/api/v1/groups/{id}/delegations', {
            params: { path: { id } },
            body: { subjectId: delegate, grantedBy: group.holderSubjectId, validFrom: null, validUntil: delegateUntil ? toSiteInstant(delegateUntil, site.timeZone) : null },
          }),
        ),
      ),
    revoke: (delegationId: string) =>
      change.mutate(async () =>
        unwrap(await api.DELETE('/api/v1/groups/{id}/delegations/{delegationId}', { params: { path: { id, delegationId } } })),
      ),
  }

  const targetName = (grant: GroupGrant['grant']) =>
    grant.targetType === 'space' ? tree.path(grant.targetId) : (points.data?.find((p) => p.id === grant.targetId)?.name ?? '…')

  return (
    <Card className="divide-y">
      <div className="space-y-1 p-5">
        <h2 className="text-lg font-semibold">{group.name}</h2>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">{t(`groups.kinds.${group.kind}`)}</Badge>
          {t('groups.holderNamed', { name: nameOf(group.holderSubjectId) })}
        </p>
      </div>
      {change.error && (
        <div className="p-5">
          <Alert variant="destructive">{describeError(change.error, t)}</Alert>
        </div>
      )}
      <Tabs defaultValue="members" className="space-y-4 p-5">
        <TabsList aria-label={t('groups.tabsLabel')} className="max-sm:[&_svg]:hidden">
          <TabsTrigger value="members">
            <Users aria-hidden="true" />
            {t(office ? 'groups.tabs.membersOffice' : 'groups.tabs.membersHousehold')}
          </TabsTrigger>
          <TabsTrigger value="spaces">
            <MapPin aria-hidden="true" />
            {t('groups.tabs.spaces')}
          </TabsTrigger>
          <TabsTrigger value="delegations">
            <ShieldCheck aria-hidden="true" />
            {t('groups.tabs.delegations')}
          </TabsTrigger>
          <TabsTrigger value="grants">
            <KeyRound aria-hidden="true" />
            {t('groups.tabs.grants')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="space-y-3">
          <ul className="space-y-2" aria-label={t(office ? 'groups.membersOfOffice' : 'groups.membersOfHousehold', { name: group.name })}>
            {group.members.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                {member.role === 'holder' && <Crown className="size-4 text-primary" aria-hidden="true" />}
                <span className="font-medium">{nameOf(member.subjectId)}</span>
                <Badge variant={member.role === 'member' ? 'secondary' : 'info'}>{t(`groups.roles.${member.role}`)}</Badge>
                {member.validUntil && (
                  <span className="text-xs text-muted-foreground">{t('access.validity.until', { until: formatSiteDateTime(member.validUntil, site.timeZone) })}</span>
                )}
                {canManage && member.role !== 'holder' && (
                  <span className="ml-auto flex flex-wrap gap-1">
                    <Button size="sm" variant="ghost" onClick={() => call.role(member.id, member.role === 'co_holder' ? 'member' : 'co_holder')}>
                      {t(member.role === 'co_holder' ? 'groups.unmakeCoHolder' : 'groups.makeCoHolder')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirming({ kind: 'transfer', membershipId: member.id, name: nameOf(member.subjectId) })}
                    >
                      {t('groups.transfer')}
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t('groups.removeNamed', { name: nameOf(member.subjectId) })}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setConfirming({ kind: 'remove', membershipId: member.id, name: nameOf(member.subjectId) })}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {canManage && outside.length > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="group-new-member">{t('groups.addMember')}</Label>
                <Select id="group-new-member" className="w-56" value={newMember} onChange={(e) => setNewMember(e.target.value)}>
                  <option value="" disabled>
                    {t('groups.choosePerson')}
                  </option>
                  {outside.map((s) => (
                    <option key={s.id} value={s.id}>
                      {subjectName(s)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="group-new-role">{t('groups.role')}</Label>
                <Select id="group-new-role" className="w-40" value={newRole} onChange={(e) => setNewRole(e.target.value as 'member' | 'co_holder')}>
                  <option value="member">{t('groups.roles.member')}</option>
                  <option value="co_holder">{t('groups.roles.co_holder')}</option>
                </Select>
              </div>
              <Button disabled={!newMember} loading={change.isPending} onClick={call.addMember}>
                <UserPlus />
                {t('groups.add')}
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="spaces" className="space-y-3">
          {group.occupancies.length === 0 && <p className="text-sm text-muted-foreground">{t('groups.noSpaces')}</p>}
          <ul className="space-y-2" aria-label={t('groups.spacesOf', { name: group.name })}>
            {group.occupancies.map((occupancy) => (
              <li key={occupancy.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="font-medium">{tree.path(occupancy.spaceId)}</span>
                {canManage && (
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => call.vacate(occupancy.id)}>
                    {t('groups.vacate')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {canManage && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="group-new-space">{t('groups.occupy')}</Label>
                <Select id="group-new-space" className="w-72" value={newSpace} onChange={(e) => setNewSpace(e.target.value)}>
                  <option value="" disabled>
                    {t('groups.chooseSpace')}
                  </option>
                  {tree
                    .ordered()
                    .filter((space) => space.parentId !== null && !group.occupancies.some((o) => o.spaceId === space.id))
                    .map((space) => (
                      <option key={space.id} value={space.id}>
                        {tree.path(space.id)}
                      </option>
                    ))}
                </Select>
              </div>
              <Button disabled={!newSpace} loading={change.isPending} onClick={call.occupy}>
                <Plus />
                {t('groups.add')}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">{t('groups.spacesHint')}</p>
        </TabsContent>

        <TabsContent value="delegations" className="space-y-3">
          <p className="text-sm text-muted-foreground">{t('groups.delegationsHint')}</p>
          <ul className="space-y-2" aria-label={t('groups.delegationsOf', { name: group.name })}>
            {group.delegations.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="font-medium">{nameOf(d.subjectId)}</span>
                <Badge variant={d.inForce ? 'success' : 'secondary'}>{t(d.inForce ? 'groups.inForce' : 'groups.notInForce')}</Badge>
                {d.validUntil && (
                  <span className="text-xs text-muted-foreground">{t('access.validity.until', { until: formatSiteDateTime(d.validUntil, site.timeZone) })}</span>
                )}
                {canManage && d.inForce && (
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => call.revoke(d.id)}>
                    {t('groups.revoke')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {canManage && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="group-delegate">{t('groups.delegateTo')}</Label>
                <Select id="group-delegate" className="w-56" value={delegate} onChange={(e) => setDelegate(e.target.value)}>
                  <option value="" disabled>
                    {t('groups.choosePerson')}
                  </option>
                  {group.members
                    .filter((m) => m.role === 'member')
                    .map((m) => (
                      <option key={m.subjectId} value={m.subjectId}>
                        {nameOf(m.subjectId)}
                      </option>
                    ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="group-delegate-until">{t('groups.until')}</Label>
                <Input id="group-delegate-until" type="datetime-local" className="w-56" value={delegateUntil} onChange={(e) => setDelegateUntil(e.target.value)} />
              </div>
              <Button disabled={!delegate} loading={change.isPending} onClick={call.delegate}>
                {t('groups.delegate')}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">{t('groups.viewersHint', { names: holderOrCo.map(nameOf).join(' y ') })}</p>
        </TabsContent>

        <TabsContent value="grants" className="space-y-3">
          {grants.isPending && <Skeleton className="h-24" />}
          {grants.data && grants.data.length === 0 && <p className="text-sm text-muted-foreground">{t('groups.noGrants')}</p>}
          {grants.data && grants.data.length > 0 && (
            <ul className="space-y-2" aria-label={t('groups.grantsOf', { name: group.name })}>
              {grants.data.map(({ subjectId, grant }) => (
                <li key={grant.id} className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                  <span className="font-medium">{nameOf(subjectId)}</span>
                  <span className="text-muted-foreground">→ {targetName(grant)}</span>
                  <Badge variant={grant.effect === 'deny' ? 'destructive' : 'success'}>{t(`access.grants.effects.${grant.effect}`)}</Badge>
                  <Badge variant="secondary">{t(`groups.origins.${grant.origin}`, { defaultValue: grant.origin })}</Badge>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={confirming?.kind === 'transfer' ? t('groups.transferTitle', { name: confirming.name }) : t('groups.removeTitle', { name: confirming?.name ?? '' })}
        description={confirming?.kind === 'transfer' ? t('groups.transferDescription') : t('groups.removeDescription')}
        confirmLabel={confirming?.kind === 'transfer' ? t('groups.transfer') : t('groups.remove')}
        cancelLabel={t('spaces.cancel')}
        pending={change.isPending}
        error={change.error ? describeError(change.error, t) : null}
        onConfirm={() => confirming && (confirming.kind === 'transfer' ? call.transfer(confirming.membershipId) : call.remove(confirming.membershipId))}
      />
    </Card>
  )
}
