import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, Check, Plus, Search, Trash2, UserPlus, X } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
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
import { subjectsKey, type Subject } from '@/features/access/model'
import { formatDocumentNumber, subjectName, subjectSearchText } from '@/features/access/person'
import { type Group, groupsKey } from '@/features/groups/GroupsPage'
import { normalize } from '@/features/spaces/model'
import { useSiteStructure } from '@/features/spaces/queries'
import { formatSiteDateTime, toSiteInstant, toSiteLocal } from '@/lib/zoned-time'
import { hourLabel, maxHoursFrom, type ReservationRules, rulesOf, rulesText, slotOf, startHours } from './slots'
import { hasPermissionOnSite, useSession } from '@/session/session'

export type Reservation = components['schemas']['ReservationDto']

/** Días de la agenda, desde hoy (en la hora de la propiedad). */
const AgendaDays = 30
const dayMs = 86_400_000

const siteKey = (o: string | null, s: string) => ['org', o, 'sites', s] as const
export const reservationsKey = (o: string | null, s: string) => [...siteKey(o, s), 'reservations'] as const

const statusVariant: Record<string, 'warning' | 'success' | 'secondary' | 'destructive'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
  cancelled: 'secondary',
}

/** Desde la medianoche de hoy en la propiedad, por {@link AgendaDays} días. */
function agendaWindow(timeZone: string): { from: string; to: string } {
  const today = toSiteLocal(new Date().toISOString(), timeZone).slice(0, 10)
  const from = toSiteInstant(`${today}T00:00`, timeZone)
  return { from, to: new Date(Date.parse(from) + AgendaDays * dayMs).toISOString() }
}

function dayLabel(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(new Date(iso))
}

/**
 * Reservas de los espacios comunes de la propiedad (add-common-space-reservations, D-43 y D-44): agenda de los próximos
 * días, pedido por persona dentro de las reglas de tiempo del espacio (refine-reservation-requests, D-46), aprobación del
 * administrador y autorizados de cada reserva.
 */
export function ReservationsPage() {
  const { t } = useTranslation()
  const site = useCurrentSite()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const canManage = hasPermissionOnSite(session, 'access.manage', site.id)
  const { tree, spaces } = useSiteStructure(site.id)
  const [spaceId, setSpaceId] = useState('')
  const [requesting, setRequesting] = useState(false)
  const range = useMemo(() => agendaWindow(site.timeZone), [site.timeZone])
  const reservable = (spaces.data ?? []).filter((s) => s.reservationRequired).sort((a, b) => tree.path(a.id).localeCompare(tree.path(b.id)))
  const reservations = useQuery({
    queryKey: [...reservationsKey(organizationId, site.id), spaceId, range.from],
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/sites/{siteId}/reservations', {
          params: { path: { siteId: site.id }, query: { spaceId: spaceId || undefined, from: range.from, to: range.to } },
        }),
      ),
  })
  const groups = useQuery({
    queryKey: groupsKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/groups', { params: { path: { siteId: site.id } } })),
  })
  const subjects = useQuery({
    queryKey: subjectsKey(organizationId, site.id),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites/{siteId}/subjects', { params: { path: { siteId: site.id } } })),
  })
  const nameOf = (id: string) => {
    const subject = subjects.data?.find((s) => s.id === id)
    return subject ? subjectName(subject) : '…'
  }
  const days = useMemo(() => {
    const byDay = new Map<string, Reservation[]>()
    for (const reservation of reservations.data ?? []) {
      const day = toSiteLocal(reservation.startsAt, site.timeZone).slice(0, 10)
      byDay.set(day, [...(byDay.get(day) ?? []), reservation])
    }
    return [...byDay.entries()]
  }, [reservations.data, site.timeZone])
  const loading = spaces.isPending || reservations.isPending || groups.isPending || subjects.isPending

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('reservations.title')}
        description={t('reservations.description')}
        actions={
          canManage &&
          reservable.length > 0 && (
            <Button onClick={() => setRequesting(true)}>
              <Plus />
              {t('reservations.request')}
            </Button>
          )
        }
      />
      {loading && <Skeleton className="h-48" />}
      {reservations.isError && <ErrorNotice error={reservations.error} onRetry={() => void reservations.refetch()} />}
      {!loading && reservable.length === 0 && (
        <div className="rounded-2xl border border-dashed bg-card/50">
          <EmptyState icon={CalendarCheck} title={t('reservations.noSpaces')}>
            {t('reservations.noSpacesDescription')}
          </EmptyState>
        </div>
      )}
      {!loading && reservable.length > 0 && reservations.data && groups.data && subjects.data && (
        <>
          <div className="space-y-1">
            <Label htmlFor="reservations-space">{t('reservations.space')}</Label>
            <Select id="reservations-space" className="w-72" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
              <option value="">{t('reservations.allSpaces')}</option>
              {reservable.map((space) => (
                <option key={space.id} value={space.id}>
                  {tree.path(space.id)}
                </option>
              ))}
            </Select>
          </div>
          {days.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center text-sm text-muted-foreground">
              {t('reservations.empty', { count: AgendaDays })}
            </p>
          ) : (
            <div className="space-y-5">
              {days.map(([day, list]) => (
                <section key={day} aria-label={dayLabel(list[0]!.startsAt, site.timeZone)} className="space-y-2">
                  <h2 className="text-sm font-semibold first-letter:uppercase">{dayLabel(list[0]!.startsAt, site.timeZone)}</h2>
                  <ul className="space-y-2">
                    {list.map((reservation) => (
                      <ReservationItem
                        key={reservation.id}
                        site={site}
                        reservation={reservation}
                        spaceName={tree.path(reservation.spaceId)}
                        group={groups.data.find((g) => g.id === reservation.unitId)}
                        subjects={subjects.data}
                        nameOf={nameOf}
                        canManage={canManage}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
      <Sheet open={requesting} onOpenChange={setRequesting}>
        <SheetContent closeLabel={t('spaces.close')}>
          {requesting && groups.data && subjects.data && (
            <RequestForm
              site={site}
              spaces={reservable.map((s) => ({ id: s.id, name: tree.path(s.id), rules: rulesOf(s) }))}
              initialSpace={spaceId}
              groups={groups.data}
              subjects={subjects.data ?? []}
              onDone={() => setRequesting(false)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ReservationItem({
  site,
  reservation,
  spaceName,
  group,
  subjects,
  nameOf,
  canManage,
}: {
  site: Site
  reservation: Reservation
  spaceName: string
  group: Group | undefined
  subjects: Subject[]
  nameOf: (id: string) => string
  canManage: boolean
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [rejecting, setRejecting] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [note, setNote] = useState('')
  const [guest, setGuest] = useState('')
  const id = reservation.id
  const change = useMutation({
    mutationFn: async (run: () => Promise<unknown>) => run(),
    onSuccess: async () => {
      setRejecting(false)
      setCancelling(false)
      setGuest('')
      await queryClient.invalidateQueries({ queryKey: reservationsKey(organizationId, site.id) })
    },
  })
  const open = reservation.status === 'pending' || reservation.status === 'approved'
  const time = (iso: string) => formatSiteDateTime(iso, site.timeZone).slice(11)
  const candidates = subjects.filter((s) => !reservation.guestSubjectIds.includes(s.id))
  const call = {
    approve: () => change.mutate(async () => unwrap(await api.POST('/api/v1/reservations/{id}/approval', { params: { path: { id } } }))),
    reject: () =>
      change.mutate(async () =>
        unwrap(await api.POST('/api/v1/reservations/{id}/rejection', { params: { path: { id } }, body: { note: note.trim() || null } })),
      ),
    cancel: () => change.mutate(async () => unwrap(await api.POST('/api/v1/reservations/{id}/cancellation', { params: { path: { id } } }))),
    addGuest: () =>
      change.mutate(async () => unwrap(await api.POST('/api/v1/reservations/{id}/guests', { params: { path: { id } }, body: { subjectId: guest } }))),
    removeGuest: (subjectId: string) =>
      change.mutate(async () => unwrap(await api.DELETE('/api/v1/reservations/{id}/guests/{subjectId}', { params: { path: { id, subjectId } } }))),
  }

  return (
    <li>
      <Card className="space-y-3 p-4" aria-label={t('reservations.itemLabel', { space: spaceName, from: time(reservation.startsAt) })}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-medium">
              {spaceName} · <span className="tabular-nums">{time(reservation.startsAt)}–{time(reservation.endsAt)}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              {t('reservations.requestedBy', { group: group?.name ?? '…', name: nameOf(reservation.requestedBy) })}
            </p>
            {reservation.decisionNote && <p className="text-sm text-muted-foreground">{t('reservations.note', { note: reservation.decisionNote })}</p>}
          </div>
          <Badge variant={statusVariant[reservation.status] ?? 'secondary'}>{t(`reservations.statuses.${reservation.status}`, { defaultValue: reservation.status })}</Badge>
        </div>
        {change.error && !rejecting && !cancelling && <Alert variant="destructive">{describeError(change.error, t)}</Alert>}
        {canManage && open && (
          <div className="flex flex-wrap gap-2">
            {reservation.status === 'pending' && (
              <>
                <Button size="sm" loading={change.isPending} onClick={call.approve}>
                  <Check />
                  {t('reservations.approve')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setRejecting(true)}>
                  <X />
                  {t('reservations.reject')}
                </Button>
              </>
            )}
            <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setCancelling(true)}>
              {t('reservations.cancel')}
            </Button>
          </div>
        )}
        {rejecting && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-64 flex-1 space-y-1">
              <Label htmlFor={`reject-note-${id}`}>{t('reservations.rejectNote')}</Label>
              <Input id={`reject-note-${id}`} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
            </div>
            <Button size="sm" variant="destructive" loading={change.isPending} onClick={call.reject}>
              {t('reservations.confirmReject')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>
              {t('spaces.cancel')}
            </Button>
            {change.error && <Alert variant="destructive">{describeError(change.error, t)}</Alert>}
          </div>
        )}
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">{t('reservations.guests')}</p>
          {reservation.guestSubjectIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('reservations.noGuests')}</p>
          ) : (
            <ul className="flex flex-wrap gap-2" aria-label={t('reservations.guestsOf', { space: spaceName })}>
              {reservation.guestSubjectIds.map((subjectId) => (
                <li key={subjectId} className="flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-3 text-sm">
                  {nameOf(subjectId)}
                  {canManage && open && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t('reservations.removeGuest', { name: nameOf(subjectId) })}
                      onClick={() => call.removeGuest(subjectId)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canManage && open && candidates.length > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor={`guest-${id}`} className="sr-only">
                  {t('reservations.addGuest')}
                </Label>
                <Select id={`guest-${id}`} className="w-56" value={guest} onChange={(e) => setGuest(e.target.value)}>
                  <option value="" disabled>
                    {t('reservations.chooseGuest')}
                  </option>
                  {candidates.map((s) => (
                    <option key={s.id} value={s.id}>
                      {subjectName(s)}
                    </option>
                  ))}
                </Select>
              </div>
              <Button size="sm" variant="outline" disabled={!guest} loading={change.isPending} onClick={call.addGuest}>
                <UserPlus />
                {t('reservations.addGuest')}
              </Button>
            </div>
          )}
        </div>
        <ConfirmDialog
          open={cancelling}
          onOpenChange={(value) => !value && setCancelling(false)}
          title={t('reservations.cancelTitle', { space: spaceName })}
          description={t('reservations.cancelDescription')}
          confirmLabel={t('reservations.cancel')}
          cancelLabel={t('reservations.keep')}
          pending={change.isPending}
          error={change.error ? describeError(change.error, t) : null}
          onConfirm={call.cancel}
        />
      </Card>
    </li>
  )
}

/** Si la persona integra la ocupación hoy (vigencia de su membresía). */
function isCurrentMember(group: Group, subjectId: string, now: number) {
  return group.members.some(
    (m) =>
      m.subjectId === subjectId &&
      (!m.validFrom || Date.parse(m.validFrom) <= now) &&
      (!m.validUntil || now < Date.parse(m.validUntil)),
  )
}

/** Hoy en la propiedad (`YYYY-MM-DD`). */
function siteToday(timeZone: string) {
  return toSiteLocal(new Date().toISOString(), timeZone).slice(0, 10)
}

/** "sábado 5, de 20:00 a 02:00" o, por días, "del sábado 5 al lunes 7". */
function slotLabel(slot: { startsAt: string; endsAt: string }, byDays: boolean, timeZone: string, t: TFunction) {
  const day = (iso: string) => new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', timeZone }).format(new Date(iso))
  const time = (iso: string) => formatSiteDateTime(iso, timeZone).slice(11)
  return byDays
    ? t('reservations.slotDays', { from: day(slot.startsAt), to: day(slot.endsAt) })
    : t('reservations.slotHours', { day: day(slot.startsAt), from: time(slot.startsAt), to: time(slot.endsAt) })
}

/** Cuántos resultados del buscador de personas se muestran. */
const PersonMatches = 8

function RequestForm({
  site,
  spaces,
  initialSpace,
  groups,
  subjects,
  onDone,
}: {
  site: Site
  spaces: { id: string; name: string; rules: ReservationRules }[]
  initialSpace: string
  groups: Group[]
  subjects: Subject[]
  onDone: () => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [spaceId, setSpaceId] = useState(initialSpace)
  const [query, setQuery] = useState('')
  const [requestedBy, setRequestedBy] = useState('')
  const [unitId, setUnitId] = useState('')
  const [date, setDate] = useState('')
  const [startHour, setStartHour] = useState('')
  const [quantity, setQuantity] = useState('')
  const [checked, setChecked] = useState(false)
  const today = siteToday(site.timeZone)
  const space = spaces.find((s) => s.id === spaceId)
  const rules = space?.rules
  const byDays = rules?.unit === 'days'
  const person = subjects.find((s) => s.id === requestedBy)
  const personGroups = useMemo(() => {
    const now = Date.now()
    return requestedBy ? groups.filter((g) => isCurrentMember(g, requestedBy, now)).sort((a, b) => a.name.localeCompare(b.name)) : []
  }, [groups, requestedBy])
  const wanted = normalize(query.trim())
  // El documento se busca también tipeado con puntos ("30.111").
  const wantedDigits = /^[\d.\s-]+$/.test(query.trim()) ? query.replace(/\D/g, '') : ''
  const matches = wanted
    ? subjects
        .filter((s) => normalize(subjectSearchText(s)).includes(wanted) || (wantedDigits && s.person?.documentNumber.includes(wantedDigits)))
        .slice(0, PersonMatches)
    : []
  const hours = rules && !byDays ? startHours(rules) : []
  const limit = rules ? (byDays ? rules.max : startHour === '' ? 0 : maxHoursFrom(rules, Number(startHour))) : 0
  const count = Number(quantity)
  const ready = rules && date && (byDays || startHour !== '') && count >= 1 && count <= limit
  const slot = ready ? slotOf(rules, date, byDays ? null : Number(startHour), count, site.timeZone) : null
  const save = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.POST('/api/v1/sites/{siteId}/reservations', {
          params: { path: { siteId: site.id } },
          body: {
            spaceId,
            requestedBy,
            unitId: personGroups.length > 1 ? unitId : null,
            date,
            startHour: byDays ? null : Number(startHour),
            quantity: count,
          },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: reservationsKey(organizationId, site.id) })
      onDone()
    },
  })
  const error = save.error instanceof ApiError ? save.error : null
  const required = (value: string) => (checked && !value ? t('reservations.required') : undefined)
  const fieldErrors = ['spaceId', 'unitId', 'requestedBy', 'date', 'startHour', 'quantity'].some((f) => error?.fieldError(f))

  function changeSpace(id: string) {
    setSpaceId(id)
    setStartHour('')
    setQuantity('')
  }

  function choosePerson(id: string) {
    setRequestedBy(id)
    setUnitId('')
    setQuery('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (!spaceId || !requestedBy || personGroups.length === 0 || (personGroups.length > 1 && !unitId) || !ready) return
    save.mutate()
  }

  return (
    <form aria-label={t('reservations.requestTitle')} className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{t('reservations.requestTitle')}</SheetTitle>
        <SheetDescription>{t('reservations.requestDescription')}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {save.error && !fieldErrors && <Alert variant="destructive">{describeError(save.error, t)}</Alert>}
        <div className="space-y-2">
          <Label htmlFor="reservation-space">{t('reservations.space')}</Label>
          <Select id="reservation-space" value={spaceId} onChange={(e) => changeSpace(e.target.value)}>
            <option value="" disabled>
              {t('reservations.chooseSpace')}
            </option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          {rules && <p className="text-xs text-muted-foreground">{rulesText(rules, t)}</p>}
          <FieldError id="reservation-space-error" message={required(spaceId) ?? error?.fieldError('spaceId')} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="reservation-person">{t('reservations.person')}</Label>
          {person ? (
            <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{subjectName(person)}</span>
                {person.person && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {t(`access.person.documentShort.${person.person.documentType}`, { defaultValue: person.person.documentType })}{' '}
                    {formatDocumentNumber(person.person.documentType, person.person.documentNumber)}
                  </span>
                )}
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={() => choosePerson('')}>
                {t('reservations.changePerson')}
              </Button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="reservation-person"
                  type="search"
                  className="pl-9"
                  value={query}
                  placeholder={t('reservations.personPlaceholder')}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {wanted &&
                (matches.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('reservations.noPersonMatches')}</p>
                ) : (
                  <ul aria-label={t('reservations.personMatches')} className="space-y-0.5 rounded-lg border p-1">
                    {matches.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => choosePerson(s.id)}
                          className="flex w-full flex-col rounded-md px-2.5 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="truncate">{subjectName(s)}</span>
                          {s.person && (
                            <span className="truncate text-xs text-muted-foreground">
                              {t(`access.person.documentShort.${s.person.documentType}`, { defaultValue: s.person.documentType })}{' '}
                              {formatDocumentNumber(s.person.documentType, s.person.documentNumber)}
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                ))}
            </>
          )}
          <FieldError id="reservation-person-error" message={required(requestedBy) ?? error?.fieldError('requestedBy')} />
        </div>
        {person && personGroups.length === 0 && <Alert variant="destructive">{t('reservations.personWithoutGroup')}</Alert>}
        {personGroups.length === 1 && (
          <p className="text-sm">
            <span className="text-muted-foreground">{t('reservations.group')}:</span> {personGroups[0]!.name}
          </p>
        )}
        {personGroups.length > 1 && (
          <div className="space-y-2">
            <Label htmlFor="reservation-group">{t('reservations.group')}</Label>
            <Select id="reservation-group" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              <option value="" disabled>
                {t('reservations.chooseGroup')}
              </option>
              {personGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            <FieldError id="reservation-group-error" message={required(unitId) ?? error?.fieldError('unitId')} />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="reservation-date">{t('reservations.date')}</Label>
            <Input id="reservation-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
            <FieldError id="reservation-date-error" message={required(date) ?? error?.fieldError('date')} />
          </div>
          {!byDays && (
            <div className="space-y-2">
              <Label htmlFor="reservation-start">{t('reservations.startHour')}</Label>
              <Select
                id="reservation-start"
                value={startHour}
                disabled={!rules}
                onChange={(e) => {
                  setStartHour(e.target.value)
                  if (rules && Number(quantity) > maxHoursFrom(rules, Number(e.target.value))) setQuantity('')
                }}
              >
                <option value="" disabled>
                  {t('reservations.chooseStart')}
                </option>
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </Select>
              <FieldError id="reservation-start-error" message={required(startHour) ?? error?.fieldError('startHour')} />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="reservation-quantity">{byDays ? t('reservations.days') : t('reservations.hours')}</Label>
            <Select id="reservation-quantity" value={quantity} disabled={limit === 0} onChange={(e) => setQuantity(e.target.value)}>
              <option value="" disabled>
                {t('reservations.chooseQuantity')}
              </option>
              {Array.from({ length: limit }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {byDays ? t('reservations.dayCount', { count: n }) : t('reservations.hourCount', { count: n })}
                </option>
              ))}
            </Select>
            <FieldError id="reservation-quantity-error" message={required(quantity) ?? error?.fieldError('quantity')} />
          </div>
        </div>
        {slot && (
          <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm font-medium first-letter:uppercase">
            {slotLabel(slot, byDays, site.timeZone, t)}
          </p>
        )}
        <p className="text-xs text-muted-foreground">{t('reservations.requestHint')}</p>
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('spaces.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending} disabled={!!person && personGroups.length === 0}>
          {t('reservations.send')}
        </Button>
      </SheetFooter>
    </form>
  )
}
