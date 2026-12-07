import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, CalendarClock, CheckCircle2, CircleAlert, House, IdCard, KeyRound, Pencil, Plus, ShieldCheck, Trash2, User } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '@/api/client'
import { describeError, unwrap } from '@/api/errors'
import { ErrorNotice } from '@/app/ErrorNotice'
import type { Site } from '@/components/property/property'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { groupAddress, groupLabel } from '@/features/groups/model'
import { useSiteStructure } from '@/features/spaces/queries'
import { formatSiteDateTime } from '@/lib/zoned-time'
import { hasPermissionOnSite, useSession } from '@/session/session'
import { CredentialForm } from './CredentialForm'
import { GrantForm } from './GrantForm'
import {
  type Credential,
  credentialIcons,
  credentialsKey,
  type Grant,
  grantsKey,
  schedulesKey,
  subjectsKey,
  type Subject,
  validityState,
} from './model'
import { countryName, formatDocumentNumber, type PersonRecord, personKey, subjectName } from './person'
import { PersonForm, type PersonFormMode } from './PersonForm'

/**
 * Detalle de un sujeto: nombre y documento, la ficha de su persona según el permiso (design de add-people-registry,
 * decisión 7), sus credenciales y sus permisos.
 */
export function SubjectDetail({
  site,
  subject,
  canManage,
  actions,
}: {
  site: Site
  subject: Subject
  canManage: boolean
  actions: ReactNode
}) {
  const { t } = useTranslation()
  const person = subject.person
  return (
    <Card className="divide-y" aria-labelledby="subject-detail-title">
      <div className="flex flex-wrap items-start gap-4 p-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <User className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 id="subject-detail-title" className="text-lg font-semibold tracking-tight break-words">
            {subjectName(subject)}
          </h2>
          {person ? (
            <p className="text-sm text-muted-foreground">
              {t(`access.person.documentTypes.${person.documentType}`, { defaultValue: person.documentType })}{' '}
              {formatDocumentNumber(person.documentType, person.documentNumber)} · {countryName(person.issuingCountry)}
              {subject.customAlias ? ` · ${t('access.person.shownAs', { alias: subject.customAlias })}` : ''}
            </p>
          ) : (
            <Badge variant="warning">{t('access.person.incomplete')}</Badge>
          )}
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      <PersonRecordSection site={site} subject={subject} />
      <Credentials site={site} subject={subject} canManage={canManage} />
      <Groups site={site} subject={subject} />
      <Grants site={site} subject={subject} canManage={canManage} />
    </Card>
  )
}

function Section({
  id,
  icon: Icon,
  title,
  action,
  children,
}: {
  id: string
  icon: typeof KeyRound
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-3 p-5" aria-labelledby={id}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={id} className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Loading() {
  const { t } = useTranslation()
  return (
    <div aria-busy="true" className="space-y-2">
      <span role="status" className="sr-only">
        {t('app.loading')}
      </span>
      <Skeleton className="h-12" />
    </div>
  )
}

function StateBadge({ item }: { item: { validFrom: string | null; validUntil: string | null } }) {
  const { t } = useTranslation()
  const state = validityState(item)
  const variant = state === 'valid' ? 'success' : state === 'notYet' ? 'info' : 'destructive'
  return <Badge variant={variant}>{t(`access.validity.${state}`)}</Badge>
}

function Validity({ item, timeZone }: { item: { validFrom: string | null; validUntil: string | null }; timeZone: string }) {
  const { t } = useTranslation()
  if (!item.validFrom && !item.validUntil) return <>{t('access.validity.forever')}</>
  if (item.validFrom && item.validUntil) {
    return <>{t('access.validity.between', { from: formatSiteDateTime(item.validFrom, timeZone), until: formatSiteDateTime(item.validUntil, timeZone) })}</>
  }
  return item.validFrom ? (
    <>{t('access.validity.since', { from: formatSiteDateTime(item.validFrom, timeZone) })}</>
  ) : (
    <>{t('access.validity.until', { until: formatSiteDateTime(item.validUntil!, timeZone) })}</>
  )
}

/**
 * Ficha de la persona: completa y en lectura con people.read (cada lectura se audita en la API), corregible con
 * people.manage; sin people.read (guardia) no se muestra, y alcanza con el nombre y el documento del encabezado. Los
 * sujetos anteriores al padrón muestran "Ficha incompleta" y, a quien gestiona personas, "Completar ficha".
 */
function PersonRecordSection({ site, subject }: { site: Site; subject: Subject }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const canRead = hasPermissionOnSite(session, 'people.read', site.id)
  const canManage = hasPermissionOnSite(session, 'people.manage', site.id)
  const [mode, setMode] = useState<PersonFormMode | null>(null)
  const record = useQuery({
    queryKey: personKey(organizationId, subject.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/subjects/{id}/person', { params: { path: { id: subject.id } } })),
    enabled: canRead && subject.recordComplete,
    staleTime: 0,
    gcTime: 0,
  })

  if (!subject.recordComplete) {
    return (
      <Section
        id="subject-person-title"
        icon={IdCard}
        title={t('access.person.title')}
        action={
          canManage && (
            <Button size="sm" variant="outline" onClick={() => setMode('complete')}>
              <Plus />
              {t('access.person.complete')}
            </Button>
          )
        }
      >
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          {t('access.person.incompleteDescription')}
        </p>
        <PersonSheet mode={mode} site={site} subject={subject} onClose={() => setMode(null)} />
      </Section>
    )
  }

  if (!canRead) return null

  return (
    <Section
      id="subject-person-title"
      icon={IdCard}
      title={t('access.person.title')}
      action={
        canManage &&
        record.data && (
          <Button size="sm" variant="outline" onClick={() => setMode('correct')}>
            <Pencil />
            {t('access.person.correct')}
          </Button>
        )
      }
    >
      {record.isPending && <Loading />}
      {record.isError && <ErrorNotice error={record.error} onRetry={() => void record.refetch()} />}
      {record.data && <PersonRecordView record={record.data} />}
      {record.data && <PersonSheet mode={mode} site={site} subject={subject} initial={record.data} onClose={() => setMode(null)} />}
    </Section>
  )
}

function PersonSheet({
  mode,
  site,
  subject,
  initial,
  onClose,
}: {
  mode: PersonFormMode | null
  site: Site
  subject: Subject
  initial?: PersonRecord
  onClose: () => void
}) {
  const { t } = useTranslation()
  return (
    <Sheet open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent closeLabel={t('spaces.close')}>
        {mode && <PersonForm key={mode} mode={mode} site={site} subject={subject} initial={initial} onDone={onClose} />}
      </SheetContent>
    </Sheet>
  )
}

function PersonRecordView({ record }: { record: PersonRecord }) {
  const { t } = useTranslation()
  const a = record.address
  const birth = record.birthDate ? record.birthDate.split('-').reverse().join('/') : ''
  const address = a
    ? [
        `${a.street ?? ''} ${a.number ?? ''}`.trim(),
        [a.floor && t('access.person.floorShort', { floor: a.floor }), a.apartment && t('access.person.apartmentShort', { apartment: a.apartment })]
          .filter(Boolean)
          .join(' '),
        [a.postalCode, a.city].filter(Boolean).join(' '),
        a.province,
        a.country ? countryName(a.country) : null,
      ]
        .filter(Boolean)
        .join(', ')
    : ''
  const rows: [string, string][] = [
    [t('access.person.lastNames'), record.lastNames ?? ''],
    [t('access.person.firstNames'), record.firstNames ?? ''],
    [t('access.person.birthDate'), birth],
    [t('access.person.sex'), record.sex ? t(`access.person.sexes.${record.sex}`, { defaultValue: record.sex }) : ''],
    [t('access.person.nationality'), record.nationality ? countryName(record.nationality) : ''],
    [t('access.person.phone'), record.phone ?? ''],
    [t('access.person.email'), record.email ?? ''],
    [t('access.person.address'), address],
  ]
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Ocupaciones que integra la persona, con su rol en cada una (add-occupancy-model y define-occupancies-in-spaces, D-47). */
function Groups({ site, subject }: { site: Site; subject: Subject }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const groups = useQuery({
    queryKey: ['org', organizationId, 'sites', site.id, 'groups', 'of', subject.id],
    queryFn: async () => unwrap(await api.GET('/api/v1/subjects/{subjectId}/groups', { params: { path: { subjectId: subject.id } } })),
  })
  // Sin nombre (D-47), cada ocupación se muestra por sus espacios y su titular.
  const { tree } = useSiteStructure(site.id)
  const subjects = useQuery({
    queryKey: subjectsKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/subjects', { params: { path: { siteId: site.id } } })),
  })
  const nameOf = (id: string) => {
    const found = subjects.data?.find((s) => s.id === id)
    return found ? subjectName(found) : '…'
  }
  return (
    <Section id="subject-groups-title" icon={House} title={t('groups.ofPerson')}>
      {groups.isPending && <Loading />}
      {groups.isError && <ErrorNotice error={groups.error} onRetry={() => void groups.refetch()} />}
      {groups.data && groups.data.length === 0 && <p className="text-sm text-muted-foreground">{t('groups.noGroups')}</p>}
      {groups.data && groups.data.length > 0 && (
        <ul className="space-y-2" aria-label={t('groups.ofPersonLabel', { name: subjectName(subject) })}>
          {groups.data.map((group) => (
            <li key={group.unitId} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <Link
                to={group.spaceIds[0] ? groupAddress(site.id, group.spaceIds[0], group.unitId) : `/propiedades/${site.id}/espacios`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {groupLabel(group, tree, nameOf)}
              </Link>
              <Badge variant={group.role === 'member' ? 'secondary' : 'info'}>{t(`groups.roles.${group.role}`)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function Credentials({ site, subject, canManage }: { site: Site; subject: Subject; canManage: boolean }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<Credential | null>(null)
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<Credential | null>(null)
  const [suspending, setSuspending] = useState<Credential | null>(null)
  // El documento abreviado solo con permiso de leer personas (spec admin-shell, Entry methods of a subject).
  const canReadPeople = hasPermissionOnSite(session, 'people.read', site.id)
  const credentials = useQuery({
    queryKey: credentialsKey(organizationId, site.id, subject.id),
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/sites/{siteId}/credentials', { params: { path: { siteId: site.id }, query: { subjectId: subject.id } } })),
  })
  const remove = useMutation({
    mutationFn: async (credential: Credential) =>
      unwrap(await api.DELETE('/api/v1/credentials/{id}', { params: { path: { id: credential.id } } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: credentialsKey(organizationId, site.id, subject.id) })
      setDeleting(null)
    },
  })

  const suspension = useMutation({
    mutationFn: async ({ credential, suspended }: { credential: Credential; suspended: boolean }) =>
      unwrap(await api.PUT('/api/v1/credentials/{id}/suspension', { params: { path: { id: credential.id } }, body: { suspended } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: credentialsKey(organizationId, site.id, subject.id) })
      setSuspending(null)
    },
  })
  // El documento automático va primero; después, los que se cargaron a mano.
  const ordered = credentials.data ? [...credentials.data].sort((a, b) => Number(b.origin === 'registry') - Number(a.origin === 'registry')) : []

  function edit(credential: Credential | null) {
    setEditing(credential)
    setOpen(true)
  }

  return (
    <Section
      id="subject-credentials-title"
      icon={KeyRound}
      title={t('access.credentials.title')}
      action={
        canManage && (
          <Button size="sm" variant="outline" onClick={() => edit(null)}>
            <Plus />
            {t('access.credentials.create')}
          </Button>
        )
      }
    >
      {credentials.isPending && <Loading />}
      {credentials.isError && <ErrorNotice error={credentials.error} onRetry={() => void credentials.refetch()} />}
      {credentials.data && credentials.data.length === 0 && <p className="text-sm text-muted-foreground">{t('access.credentials.empty')}</p>}
      {credentials.data && credentials.data.length > 0 && (
        <ul className="space-y-2" aria-label={t('access.credentials.listLabel', { name: subjectName(subject) })}>
          {ordered.map((credential) => {
            const Icon = credentialIcons[credential.type] ?? credentialIcons.card!
            const label = t(`access.credentials.types.${credential.type}`, { defaultValue: credential.type })
            if (credential.origin === 'registry') {
              const person = subject.person
              return (
                <li key={credential.id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {label}
                      <Badge variant="secondary">{t('access.credentials.automatic')}</Badge>
                      {credential.suspended && <Badge variant="destructive">{t('access.credentials.suspended')}</Badge>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {canReadPeople && person
                        ? `${t(`access.person.documentShort.${person.documentType}`, { defaultValue: person.documentType })} ···${person.documentNumber.slice(-3)} · ${t('access.credentials.documentHint')}`
                        : t('access.credentials.documentNoPerson')}
                    </span>
                  </span>
                  {canManage &&
                    (credential.suspended ? (
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={t('access.credentials.enableNamed', { type: label })}
                        loading={suspension.isPending}
                        onClick={() => suspension.mutate({ credential, suspended: false })}
                      >
                        {t('access.credentials.enable')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t('access.credentials.suspendNamed', { type: label })}
                        onClick={() => {
                          suspension.reset()
                          setSuspending(credential)
                        }}
                      >
                        {t('access.credentials.suspend')}
                      </Button>
                    ))}
                </li>
              )
            }

            return (
              <li key={credential.id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {label}
                    <StateBadge item={credential} />
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    <Validity item={credential} timeZone={site.timeZone} />
                  </span>
                </span>
                {canManage && (
                  <span className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" aria-label={t('access.credentials.editNamed', { type: label })} onClick={() => edit(credential)}>
                      <Pencil />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={t('access.credentials.deleteNamed', { type: label })}
                      onClick={() => {
                        remove.reset()
                        setDeleting(credential)
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent closeLabel={t('spaces.close')}>
          <CredentialForm key={editing?.id ?? 'new'} site={site} subject={subject} existing={editing} onDone={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={suspending !== null}
        onOpenChange={(value) => !value && setSuspending(null)}
        title={t('access.credentials.suspendTitle')}
        description={t('access.credentials.suspendDescription')}
        confirmLabel={t('access.credentials.suspend')}
        cancelLabel={t('spaces.cancel')}
        pending={suspension.isPending}
        error={suspension.error ? describeError(suspension.error, t) : null}
        onConfirm={() => suspending && suspension.mutate({ credential: suspending, suspended: true })}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(value) => !value && setDeleting(null)}
        title={t('access.credentials.deleteTitle')}
        description={t('access.credentials.deleteDescription')}
        confirmLabel={t('spaces.delete')}
        cancelLabel={t('spaces.cancel')}
        pending={remove.isPending}
        error={remove.error ? describeError(remove.error, t) : null}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </Section>
  )
}

function Grants({ site, subject, canManage }: { site: Site; subject: Subject; canManage: boolean }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [deleting, setDeleting] = useState<Grant | null>(null)
  const { points, tree } = useSiteStructure(site.id)
  const grants = useQuery({
    queryKey: grantsKey(organizationId, site.id, subject.id),
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/sites/{siteId}/grants', { params: { path: { siteId: site.id }, query: { subjectId: subject.id } } })),
  })
  const schedules = useQuery({
    queryKey: schedulesKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/schedules', { params: { path: { siteId: site.id } } })),
  })
  const remove = useMutation({
    mutationFn: async (grant: Grant) => unwrap(await api.DELETE('/api/v1/grants/{id}', { params: { path: { id: grant.id } } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: grantsKey(organizationId, site.id, subject.id) })
      setDeleting(null)
    },
  })

  function target(grant: Grant) {
    if (grant.targetType === 'access_point') {
      const point = points.data?.find((p) => p.id === grant.targetId)
      return point ? t('access.grants.targetPoint', { name: point.name, to: tree.path(point.toSpaceId) }) : '…'
    }
    return tree.path(grant.targetId) || '…'
  }

  return (
    <Section
      id="subject-grants-title"
      icon={ShieldCheck}
      title={t('access.grants.title')}
      action={
        canManage && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setFormKey((k) => k + 1)
              setOpen(true)
            }}
          >
            <Plus />
            {t('access.grants.create')}
          </Button>
        )
      }
    >
      {grants.isPending && <Loading />}
      {grants.isError && <ErrorNotice error={grants.error} onRetry={() => void grants.refetch()} />}
      {grants.data && grants.data.length === 0 && <p className="text-sm text-muted-foreground">{t('access.grants.empty')}</p>}
      {grants.data && grants.data.length > 0 && (
        <ul className="space-y-2" aria-label={t('access.grants.listLabel', { name: subjectName(subject) })}>
          {grants.data.map((grant) => {
            const deny = grant.effect === 'deny'
            const schedule = schedules.data?.find((s) => s.id === grant.scheduleId)
            const where = target(grant)
            return (
              <li key={grant.id} className="flex items-start gap-3 rounded-lg border px-3 py-2.5 text-sm">
                <span
                  className={
                    deny
                      ? 'flex size-8 shrink-0 items-center justify-center rounded-md bg-destructive/10 text-destructive'
                      : 'flex size-8 shrink-0 items-center justify-center rounded-md bg-success/10 text-success'
                  }
                >
                  {deny ? <Ban className="size-4" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge variant={deny ? 'destructive' : 'success'}>{t(`access.grants.effects.${grant.effect}`)}</Badge>
                    <span className="font-medium">{where}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="size-3" aria-hidden="true" />
                      {schedule ? schedule.name : t('access.grants.always')}
                    </span>
                    <span>
                      <Validity item={grant} timeZone={site.timeZone} />
                    </span>
                    {grant.remainingUses !== null && <span>{t('access.grants.remainingUses', { count: grant.remainingUses })}</span>}
                    {grant.origin !== 'manual' && <span>{t('access.grants.origin', { origin: t(`groups.origins.${grant.origin}`, { defaultValue: grant.origin }) })}</span>}
                  </span>
                  {deny && <span className="block text-xs text-destructive">{t('access.grants.denyWins')}</span>}
                </span>
                {canManage && (
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={t('access.grants.deleteNamed', { target: where })}
                    onClick={() => {
                      remove.reset()
                      setDeleting(grant)
                    }}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent closeLabel={t('spaces.close')}>
          <GrantForm key={formKey} site={site} subject={subject} schedules={schedules.data ?? []} onDone={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(value) => !value && setDeleting(null)}
        title={t('access.grants.deleteTitle')}
        description={t('access.grants.deleteDescription')}
        confirmLabel={t('spaces.delete')}
        cancelLabel={t('spaces.cancel')}
        pending={remove.isPending}
        error={remove.error ? describeError(remove.error, t) : null}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </Section>
  )
}
