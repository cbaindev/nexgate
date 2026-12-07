import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Crown, KeyRound, MapPin, Plus, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api/client'
import { describeError, unwrap } from '@/api/errors'
import type { Site } from '@/components/property/property'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input, Label, Select } from '@/components/ui/form'
import { SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { Subject } from '@/features/access/model'
import { subjectName } from '@/features/access/person'
import type { AccessPoint, SpaceTree } from '@/features/spaces/model'
import { formatSiteDateTime, toSiteInstant } from '@/lib/zoned-time'
import { useSession } from '@/session/session'
import { type Group, type GroupGrant, groupGrantsKey, groupLabel, occupiable, siteKey, spaceIdsOf } from './model'

type Confirming =
  | { kind: 'transfer' | 'remove'; membershipId: string; name: string }
  | { kind: 'vacate'; occupancyId: string; name: string; last: boolean }
  | null

/**
 * Gestión de una ocupación desde el espacio (define-occupancies-in-spaces, D-47): integrantes y roles, titular,
 * espacios ocupados, delegaciones (D-42) y los permisos de toda la ocupación. Se muestra en un panel lateral.
 */
export function OccupancyPanel({
  site,
  group,
  subjects,
  tree,
  points,
  canManage,
  nameOf,
  onDeleted,
}: {
  site: Site
  group: Group
  subjects: Subject[]
  tree: SpaceTree
  points: AccessPoint[]
  canManage: boolean
  nameOf: (id: string) => string
  /** La ocupación dejó de existir al quitarle su último espacio. */
  onDeleted: () => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState<Confirming>(null)
  const [newMember, setNewMember] = useState('')
  const [newRole, setNewRole] = useState<'member' | 'co_holder'>('member')
  const [newSpace, setNewSpace] = useState('')
  const [delegate, setDelegate] = useState('')
  const [delegateUntil, setDelegateUntil] = useState('')
  const label = groupLabel({ holderSubjectId: group.holderSubjectId, spaceIds: spaceIdsOf(group) }, tree, nameOf)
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
  const vacate = useMutation({
    mutationFn: async ({ occupancyId }: { occupancyId: string; last: boolean }) =>
      unwrap(await api.DELETE('/api/v1/groups/{id}/occupancies/{occupancyId}', { params: { path: { id: group.id, occupancyId } } })),
    onSuccess: async (_, { last }) => {
      setConfirming(null)
      if (last) onDeleted()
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
      change.mutate(async () => {
        unwrap(await api.POST('/api/v1/groups/{id}/occupancies', { params: { path: { id } }, body: { spaceId: newSpace, validFrom: null, validUntil: null } }))
        setNewSpace('')
      }),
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
    grant.targetType === 'space' ? tree.path(grant.targetId) : (points.find((p) => p.id === grant.targetId)?.name ?? '…')
  const confirmError = vacate.error ?? change.error

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{label}</SheetTitle>
        <SheetDescription>{t('groups.holderNamed', { name: nameOf(group.holderSubjectId) })}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {change.error && !confirming && <Alert variant="destructive">{describeError(change.error, t)}</Alert>}
        <Tabs defaultValue="members" className="space-y-4">
          <TabsList aria-label={t('groups.tabsLabel')} className="max-sm:[&_svg]:hidden">
            <TabsTrigger value="members">
              <Users aria-hidden="true" />
              {t('groups.tabs.members')}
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
            <ul className="space-y-2" aria-label={t('groups.membersOf', { name: label })}>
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
            <ul className="space-y-2" aria-label={t('groups.spacesOf', { name: label })}>
              {group.occupancies.map((occupancy) => (
                <li key={occupancy.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                  <span className="font-medium">{tree.path(occupancy.spaceId)}</span>
                  {occupancy.validUntil && (
                    <span className="text-xs text-muted-foreground">{t('access.validity.until', { until: formatSiteDateTime(occupancy.validUntil, site.timeZone) })}</span>
                  )}
                  {canManage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto"
                      onClick={() =>
                        setConfirming({ kind: 'vacate', occupancyId: occupancy.id, name: tree.path(occupancy.spaceId), last: group.occupancies.length === 1 })
                      }
                    >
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
                      .filter((space) => occupiable(space) && !group.occupancies.some((o) => o.spaceId === space.id))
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
            <ul className="space-y-2" aria-label={t('groups.delegationsOf', { name: label })}>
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
              <ul className="space-y-2" aria-label={t('groups.grantsOf', { name: label })}>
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
      </div>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirming(null)
            vacate.reset()
          }
        }}
        title={confirmTitle(confirming, t)}
        description={confirmDescription(confirming, t)}
        confirmLabel={confirming?.kind === 'transfer' ? t('groups.transfer') : confirming?.kind === 'vacate' ? t('groups.vacate') : t('groups.remove')}
        cancelLabel={t('spaces.cancel')}
        pending={change.isPending || vacate.isPending}
        error={confirmError ? describeError(confirmError, t) : null}
        onConfirm={() => {
          if (!confirming) return
          if (confirming.kind === 'vacate') vacate.mutate({ occupancyId: confirming.occupancyId, last: confirming.last })
          else if (confirming.kind === 'transfer') call.transfer(confirming.membershipId)
          else call.remove(confirming.membershipId)
        }}
      />
    </div>
  )
}

function confirmTitle(confirming: Confirming, t: (key: string, options?: Record<string, unknown>) => string) {
  if (!confirming) return ''
  if (confirming.kind === 'transfer') return t('groups.transferTitle', { name: confirming.name })
  if (confirming.kind === 'vacate') return t('groups.vacateTitle', { name: confirming.name })
  return t('groups.removeTitle', { name: confirming.name })
}

function confirmDescription(confirming: Confirming, t: (key: string, options?: Record<string, unknown>) => string) {
  if (!confirming) return ''
  if (confirming.kind === 'transfer') return t('groups.transferDescription')
  if (confirming.kind === 'vacate') return t(confirming.last ? 'groups.vacateLastDescription' : 'groups.vacateDescription')
  return t('groups.removeDescription')
}
