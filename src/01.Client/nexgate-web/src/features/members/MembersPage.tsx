import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Mail, Plus, Search, ShieldPlus, Trash2, UserMinus, Users } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import { ErrorNotice } from '@/app/ErrorNotice'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { FieldError, Input, Label } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useSession } from '@/session/session'
import { InvitationLinkDialog } from './InvitationLinkDialog'
import {
  type IssuedInvitation,
  isOrganizationAdministrator,
  type Member,
  membersKey,
  type RoleAssignment,
  type ScopeDirectory,
  scopeLabel,
  useScopeDirectory,
  validityLabel,
} from './model'
import { emptyRoleScope, roleScopeBody, roleScopeComplete, RoleScopeFields, type RoleScopeValue } from './RoleScopeFields'

/**
 * Miembros de la organización activa (add-members-screen): lista con buscador por correo, detalle con los roles y su
 * alcance en palabras, invitaciones con su enlace, asignación y revocación de roles y baja.
 */
export function MembersPage() {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  // Gestionar miembros e invitar exige el permiso con alcance de organización (spec organization-membership).
  const canManage = session.status === 'active' && session.permissions.some((p) => p.name === 'members.manage' && p.organization)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [inviting, setInviting] = useState(false)
  const [invitation, setInvitation] = useState<IssuedInvitation | null>(null)
  const members = useQuery({
    queryKey: membersKey(organizationId),
    queryFn: async () => unwrap(await api.GET('/api/v1/members')),
  })
  const sorted = [...(members.data ?? [])].sort((a, b) => a.email.localeCompare(b.email))
  const needsSpaces = inviting || sorted.some((m) => m.roleAssignments.some((a) => a.scopeType === 'space'))
  const directory = useScopeDirectory(needsSpaces)
  const wanted = query.trim().toLowerCase()
  const visible = sorted.filter((m) => !wanted || m.email.toLowerCase().includes(wanted))
  const selected = sorted.find((m) => m.userId === params.get('miembro')) ?? null

  function select(userId: string | null) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (userId) next.set('miembro', userId)
        else next.delete('miembro')
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('members.title')}
        description={t('members.description')}
        actions={
          canManage && (
            <Button onClick={() => setInviting(true)}>
              <Mail />
              {t('members.invite')}
            </Button>
          )
        }
      />
      {members.isPending && (
        <div aria-busy="true" className="space-y-2">
          <span role="status" className="sr-only">
            {t('app.loading')}
          </span>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 max-w-sm" />
          ))}
        </div>
      )}
      {members.isError && <ErrorNotice error={members.error} onRetry={() => void members.refetch()} />}
      {members.data && (
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card className="space-y-3 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('members.filterPlaceholder')}
                aria-label={t('members.filter')}
                className="pl-9"
              />
            </div>
            {visible.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t('members.noMatches')}</p>
            ) : (
              <ul aria-label={t('members.listLabel')} className="space-y-0.5">
                {visible.map((member) => {
                  const current = member.userId === selected?.userId
                  return (
                    <li key={member.userId}>
                      <button
                        type="button"
                        aria-current={current ? 'true' : undefined}
                        onClick={() => select(member.userId)}
                        className={cn(
                          'flex w-full flex-col rounded-md px-2.5 py-2 text-left text-sm transition-colors outline-none',
                          'hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring',
                          current && 'bg-primary/10 font-medium text-primary hover:bg-primary/15 hover:text-primary',
                        )}
                      >
                        <span className="truncate">{member.email}</span>
                        <span className="truncate text-xs font-normal text-muted-foreground">
                          {member.roleAssignments.length === 0
                            ? t('members.noRoles')
                            : [...new Set(member.roleAssignments.map((a) => t(`members.roles.${a.role}`, { defaultValue: a.role })))].join(', ')}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
          {selected ? (
            <MemberDetail
              key={selected.userId}
              member={selected}
              members={sorted}
              directory={directory}
              canManage={canManage}
              onRemoved={() => select(null)}
            />
          ) : (
            <div className="rounded-2xl border border-dashed bg-card/50">
              <EmptyState icon={Users} title={t('members.chooseTitle')}>
                {t('members.chooseDescription')}
              </EmptyState>
            </div>
          )}
        </div>
      )}
      <Sheet open={inviting} onOpenChange={setInviting}>
        <SheetContent closeLabel={t('spaces.close')}>
          {inviting && (
            <InviteForm
              directory={directory}
              onDone={(issued) => {
                setInviting(false)
                if (issued) setInvitation(issued)
              }}
            />
          )}
        </SheetContent>
      </Sheet>
      <InvitationLinkDialog invitation={invitation} directory={directory} onClose={() => setInvitation(null)} />
    </div>
  )
}

function MemberDetail({
  member,
  members,
  directory,
  canManage,
  onRemoved,
}: {
  member: Member
  members: Member[]
  directory: ScopeDirectory
  canManage: boolean
  onRemoved: () => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [assigning, setAssigning] = useState(false)
  const [revoking, setRevoking] = useState<RoleAssignment | null>(null)
  const [removing, setRemoving] = useState(false)
  const refresh = () => queryClient.invalidateQueries({ queryKey: membersKey(organizationId) })
  const revoke = useMutation({
    mutationFn: async (assignment: RoleAssignment) =>
      unwrap(
        await api.DELETE('/api/v1/members/{userId}/role-assignments/{assignmentId}', {
          params: { path: { userId: member.userId, assignmentId: assignment.id } },
        }),
      ),
    onSuccess: async () => {
      setRevoking(null)
      await refresh()
    },
  })
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE('/api/v1/members/{userId}', { params: { path: { userId: member.userId } } })),
    onSuccess: async () => {
      setRemoving(false)
      onRemoved()
      await refresh()
    },
  })
  const administrators = members.filter((m) => m.roleAssignments.some(isOrganizationAdministrator)).length

  return (
    <Card className="divide-y" aria-labelledby="member-detail-title">
      <div className="flex flex-wrap items-start gap-3 p-5">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 id="member-detail-title" className="text-lg font-semibold tracking-tight break-all">
            {member.email}
          </h2>
          {member.roleAssignments.some(isOrganizationAdministrator) && administrators === 1 && (
            <p className="text-xs text-muted-foreground">{t('members.onlyAdministrator')}</p>
          )}
        </div>
        {canManage && (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setRemoving(true)}
          >
            <UserMinus />
            {t('members.remove')}
          </Button>
        )}
      </div>
      <section className="space-y-3 p-5" aria-labelledby="member-roles-title">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id="member-roles-title" className="flex-1 text-sm font-semibold">
            {t('members.rolesTitle')}
          </h3>
          {canManage && (
            <Button size="sm" variant="outline" onClick={() => setAssigning(true)}>
              <ShieldPlus />
              {t('members.assign')}
            </Button>
          )}
        </div>
        {member.roleAssignments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('members.noRoles')}</p>
        ) : (
          <ul aria-label={t('members.rolesOf', { email: member.email })} className="space-y-2">
            {member.roleAssignments.map((assignment) => {
              const validity = validityLabel(assignment, t)
              const label = `${t(`members.roles.${assignment.role}`, { defaultValue: assignment.role })} · ${scopeLabel(assignment, directory, t)}`
              return (
                <li key={assignment.id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      <Badge variant="secondary" className="mr-2">
                        {t(`members.roles.${assignment.role}`, { defaultValue: assignment.role })}
                      </Badge>
                      {scopeLabel(assignment, directory, t)}
                    </span>
                    {validity && <span className="mt-0.5 block text-xs text-muted-foreground">{validity}</span>}
                  </span>
                  {canManage && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t('members.revokeNamed', { role: label })}
                      onClick={() => setRevoking(assignment)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <Sheet open={assigning} onOpenChange={setAssigning}>
        <SheetContent closeLabel={t('spaces.close')}>
          {assigning && <AssignForm member={member} directory={directory} onDone={() => setAssigning(false)} />}
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRevoking(null)
            revoke.reset()
          }
        }}
        title={t('members.revokeTitle')}
        description={
          revoking
            ? t('members.revokeDescription', {
                role: `${t(`members.roles.${revoking.role}`, { defaultValue: revoking.role })} · ${scopeLabel(revoking, directory, t)}`,
                email: member.email,
              })
            : ''
        }
        confirmLabel={t('members.revoke')}
        cancelLabel={t('spaces.cancel')}
        pending={revoke.isPending}
        error={revoke.error ? describeError(revoke.error, t) : null}
        onConfirm={() => revoking && revoke.mutate(revoking)}
      />
      <ConfirmDialog
        open={removing}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(false)
            remove.reset()
          }
        }}
        title={t('members.removeTitle', { email: member.email })}
        description={t('members.removeDescription')}
        confirmLabel={t('members.remove')}
        cancelLabel={t('spaces.cancel')}
        pending={remove.isPending}
        error={remove.error ? describeError(remove.error, t) : null}
        onConfirm={() => remove.mutate()}
      />
    </Card>
  )
}

function InviteForm({ directory, onDone }: { directory: ScopeDirectory; onDone: (issued: IssuedInvitation | null) => void }) {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [scope, setScope] = useState<RoleScopeValue>(emptyRoleScope)
  const [checked, setChecked] = useState(false)
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST('/api/v1/invitations', { body: { email: email.trim(), ...roleScopeBody(scope) } })),
    onSuccess: (issued) => onDone(issued),
  })
  const error = save.error instanceof ApiError ? save.error : null
  const serverError = (field: string) => error?.fieldError(field)
  const fieldErrors = ['email', 'role', 'scopeType', 'siteId', 'spaceId'].some((f) => serverError(f))
  const emailInvalid = !/^[^@\s]+@[^@\s]+$/.test(email.trim())

  function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (emailInvalid || !roleScopeComplete(scope)) return
    save.mutate()
  }

  return (
    <form aria-label={t('members.inviteTitle')} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{t('members.inviteTitle')}</SheetTitle>
        <SheetDescription>{t('members.inviteDescription')}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {save.error && !fieldErrors && <Alert variant="destructive">{describeError(save.error, t)}</Alert>}
        <div className="space-y-2">
          <Label htmlFor="invite-email">{t('members.email')}</Label>
          <Input
            id="invite-email"
            type="email"
            autoComplete="off"
            maxLength={320}
            value={email}
            placeholder={t('signIn.emailPlaceholder')}
            onChange={(e) => setEmail(e.target.value)}
          />
          <FieldError
            id="invite-email-error"
            message={(checked && emailInvalid ? t(email.trim() ? 'members.emailInvalid' : 'members.required') : undefined) ?? serverError('email')}
          />
        </div>
        <RoleScopeFields idPrefix="invite" value={scope} onChange={setScope} directory={directory} checked={checked} serverError={serverError} />
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          {t('spaces.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {t('members.sendInvitation')}
        </Button>
      </SheetFooter>
    </form>
  )
}

/** `datetime-local` del navegador a un instante ISO (la vigencia de un rol no es de una propiedad en particular). */
function localToIso(value: string): string | null {
  return value ? new Date(value).toISOString() : null
}

function AssignForm({ member, directory, onDone }: { member: Member; directory: ScopeDirectory; onDone: () => void }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [scope, setScope] = useState<RoleScopeValue>(emptyRoleScope)
  const [validFrom, setValidFrom] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [checked, setChecked] = useState(false)
  const save = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.POST('/api/v1/members/{userId}/role-assignments', {
          params: { path: { userId: member.userId } },
          body: { ...roleScopeBody(scope), validFrom: localToIso(validFrom), validUntil: localToIso(validUntil) },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: membersKey(organizationId) })
      onDone()
    },
  })
  const error = save.error instanceof ApiError ? save.error : null
  const serverError = (field: string) => error?.fieldError(field)
  const fieldErrors = ['role', 'scopeType', 'siteId', 'spaceId', 'validFrom', 'validUntil'].some((f) => serverError(f))
  const rangeInvalid = !!validFrom && !!validUntil && Date.parse(validUntil) <= Date.parse(validFrom)
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone

  function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (!roleScopeComplete(scope) || rangeInvalid) return
    save.mutate()
  }

  return (
    <form aria-label={t('members.assignTitle')} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{t('members.assignTitle')}</SheetTitle>
        <SheetDescription>{t('members.assignDescription', { email: member.email })}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {save.error && !fieldErrors && <Alert variant="destructive">{describeError(save.error, t)}</Alert>}
        <RoleScopeFields idPrefix="assign" value={scope} onChange={setScope} directory={directory} checked={checked} serverError={serverError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="assign-from">{t('members.validFrom')}</Label>
            <Input id="assign-from" type="datetime-local" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
            <FieldError id="assign-from-error" message={serverError('validFrom')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="assign-until">{t('members.validUntil')}</Label>
            <Input id="assign-until" type="datetime-local" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            <FieldError
              id="assign-until-error"
              message={(checked && rangeInvalid ? t('members.rangeInvalid') : undefined) ?? serverError('validUntil')}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t('members.validityHint', { zone })}</p>
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('spaces.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          <Plus />
          {t('members.assign')}
        </Button>
      </SheetFooter>
    </form>
  )
}
