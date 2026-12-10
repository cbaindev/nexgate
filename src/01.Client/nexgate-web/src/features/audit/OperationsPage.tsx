import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, History, X } from 'lucide-react'
import { type FormEvent, Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '@/api/client'
import { ApiError, unwrap } from '@/api/errors'
import type { components } from '@/api/schema'
import { ErrorNotice } from '@/app/ErrorNotice'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { FieldError, FieldHint, Input, Label, Select } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { membersKey } from '@/features/members/model'
import { sitesKey } from '@/features/sites/SitesPage'
import { hasPermissionOnSite, useSession } from '@/session/session'
import { auditActions, entityLabel, formatInstant, fromLocalDate, resultVariant } from './model'

type OperationEntry = components['schemas']['OperationEntryDto']

const PageSize = 50
export const MinRetentionDays = 30
export const MaxRetentionDays = 3650

/** Filtros en la dirección; las fechas son días locales (`YYYY-MM-DD`), "hasta" incluido. */
const filterParams = { userId: 'usuario', siteId: 'propiedad', entityType: 'elemento', action: 'accion', from: 'desde', to: 'hasta' } as const
type Filters = Record<keyof typeof filterParams, string>

/**
 * Registro de operaciones (add-system-and-audit-logs, D-53). Con `audit.read` de organización se ven las de todos; si no,
 * "Tus operaciones", sin filtro por usuario. Es solo presentación: el servidor acota la lista igual.
 */
export function OperationsPage() {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const canReadAll = hasPermissionOnSite(session, 'audit.read')
  const canManage = hasPermissionOnSite(session, 'audit.manage')
  const canMembers = hasPermissionOnSite(session, 'members.read')
  const [params, setParams] = useSearchParams()
  const filters = Object.fromEntries(Object.entries(filterParams).map(([key, param]) => [key, params.get(param) ?? ''])) as Filters
  if (!canReadAll) filters.userId = ''

  const members = useQuery({
    queryKey: membersKey(organizationId),
    queryFn: async () => unwrap(await api.GET('/api/v1/members')),
    enabled: canReadAll && canMembers,
  })
  const sites = useQuery({
    queryKey: sitesKey(organizationId),
    queryFn: async () => unwrap(await api.GET('/api/v1/sites')),
  })

  function setFilter(key: keyof Filters, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(filterParams[key], value)
        else next.delete(filterParams[key])
        return next
      },
      { replace: true },
    )
  }

  const names = {
    user: (id: string | null) => {
      if (!id) return '—'
      if (session.status === 'active' && id === session.user.id) return t('audit.you')
      return members.data?.find((m) => m.userId === id)?.email ?? t('audit.otherUser')
    },
    site: (id: string | null) => (id ? (sites.data?.find((s) => s.id === id)?.name ?? '…') : '—'),
  }
  const hasFilters = Object.values(filters).some(Boolean)

  return (
    <div className="space-y-6">
      <PageHeader
        title={canReadAll ? t('audit.title') : t('audit.ownTitle')}
        description={canReadAll ? t('audit.description') : t('audit.ownDescription')}
      />
      {canReadAll && <RetentionCard canManage={canManage} />}
      <Card className="p-4">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto_auto] lg:items-end"
          aria-label={t('audit.filters')}
          onSubmit={(e) => e.preventDefault()}
        >
          {canReadAll && (
            <div className="space-y-1.5">
              <Label htmlFor="audit-user">{t('audit.user')}</Label>
              <Select id="audit-user" value={filters.userId} onChange={(e) => setFilter('userId', e.target.value)}>
                <option value="">{t('audit.all')}</option>
                {[...(members.data ?? [])]
                  .sort((a, b) => a.email.localeCompare(b.email))
                  .map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.email}
                    </option>
                  ))}
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="audit-site">{t('audit.site')}</Label>
            <Select id="audit-site" value={filters.siteId} onChange={(e) => setFilter('siteId', e.target.value)}>
              <option value="">{t('audit.all')}</option>
              {(sites.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-entity">{t('audit.entity')}</Label>
            <Select id="audit-entity" value={filters.entityType} onChange={(e) => setFilter('entityType', e.target.value)}>
              <option value="">{t('audit.all')}</option>
              {entityTypes.map((type) => (
                <option key={type} value={type}>
                  {entityLabel(type, t)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-action">{t('audit.action')}</Label>
            <Select id="audit-action" value={filters.action} onChange={(e) => setFilter('action', e.target.value)}>
              <option value="">{t('audit.all')}</option>
              {auditActions.map((action) => (
                <option key={action} value={action}>
                  {t(`audit.actions.${action}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-from">{t('audit.from')}</Label>
            <Input id="audit-from" type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-to">{t('audit.to')}</Label>
            <Input id="audit-to" type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
          </div>
          <Button
            type="button"
            variant="ghost"
            disabled={!hasFilters}
            onClick={() =>
              setParams((current) => {
                const next = new URLSearchParams(current)
                Object.values(filterParams).forEach((p) => next.delete(p))
                return next
              })
            }
          >
            <X />
            {t('audit.clear')}
          </Button>
        </form>
      </Card>
      <OperationList key={JSON.stringify(filters)} filters={filters} names={names} showUser={canReadAll} />
    </div>
  )
}

/** Tipos de elemento más frecuentes para el filtro (el registro puede tener otros). */
const entityTypes = [
  'site',
  'space',
  'access_point',
  'space_category',
  'subject',
  'group',
  'grant',
  'credential',
  'schedule',
  'reservation',
  'device',
  'invitation',
  'member',
  'session',
] as const

function OperationList({
  filters,
  names,
  showUser,
}: {
  filters: Filters
  names: { user: (id: string | null) => string; site: (id: string | null) => string }
  showUser: boolean
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const [open, setOpen] = useState<string | null>(null)
  const entries = useInfiniteQuery({
    queryKey: ['org', organizationId, 'audit', 'operations', filters],
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/api/v1/audit/operations', {
          params: {
            query: {
              userId: filters.userId || undefined,
              siteId: filters.siteId || undefined,
              entityType: filters.entityType || undefined,
              action: filters.action || undefined,
              from: filters.from ? fromLocalDate(filters.from) : undefined,
              to: filters.to ? fromLocalDate(filters.to, 1) : undefined,
              cursor: pageParam ?? undefined,
              limit: PageSize,
            },
          },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  if (entries.isPending) {
    return (
      <div aria-busy="true" className="space-y-2">
        <span role="status" className="sr-only">
          {t('app.loading')}
        </span>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    )
  }

  if (entries.isError) return <ErrorNotice error={entries.error} onRetry={() => void entries.refetch()} />

  const rows = entries.data.pages.flatMap((p) => p.items)
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card/50">
        <EmptyState icon={History} title={Object.values(filters).some(Boolean) ? t('audit.emptyFiltered') : t('audit.empty')}>
          {t('audit.emptyDescription')}
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <Table aria-label={t('audit.tableLabel')}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-0" />
            <TableHead>{t('audit.at')}</TableHead>
            {showUser && <TableHead>{t('audit.user')}</TableHead>}
            <TableHead>{t('audit.action')}</TableHead>
            <TableHead>{t('audit.entity')}</TableHead>
            <TableHead>{t('audit.site')}</TableHead>
            <TableHead>{t('audit.result')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((entry) => (
            <Fragment key={entry.id}>
              <OperationRow
                entry={entry}
                names={names}
                showUser={showUser}
                open={open === entry.id}
                onToggle={() => setOpen(open === entry.id ? null : entry.id)}
              />
              {open === entry.id && (
                <TableRow>
                  <TableCell colSpan={showUser ? 7 : 6} className="bg-muted/30">
                    <OperationDetail entry={entry} />
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          ))}
        </TableBody>
      </Table>
      {entries.hasNextPage ? (
        <div className="flex justify-center">
          <Button variant="outline" loading={entries.isFetchingNextPage} onClick={() => void entries.fetchNextPage()}>
            {t('audit.loadMore')}
          </Button>
        </div>
      ) : (
        <p className="text-center text-sm text-muted-foreground">{t('audit.noMore')}</p>
      )}
    </div>
  )
}

function OperationRow({
  entry,
  names,
  showUser,
  open,
  onToggle,
}: {
  entry: OperationEntry
  names: { user: (id: string | null) => string; site: (id: string | null) => string }
  showUser: boolean
  open: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const action = t(`audit.actions.${entry.action}`, { defaultValue: entry.action })
  const element = entityLabel(entry.entityType, t)
  return (
    <TableRow>
      <TableCell>
        <Button
          size="icon"
          variant="ghost"
          aria-expanded={open}
          aria-label={t('audit.detailOf', { action, element: entry.entityName ?? element })}
          onClick={onToggle}
        >
          {open ? <ChevronDown /> : <ChevronRight />}
        </Button>
      </TableCell>
      <TableCell className="tabular-nums">{formatInstant(entry.at)}</TableCell>
      {showUser && <TableCell>{names.user(entry.userId)}</TableCell>}
      <TableCell>{action}</TableCell>
      <TableCell>
        <span className="block">{entry.entityName ?? element}</span>
        {entry.entityName && <span className="text-xs text-muted-foreground">{element}</span>}
      </TableCell>
      <TableCell>{names.site(entry.siteId)}</TableCell>
      <TableCell>
        <Badge variant={resultVariant(entry.result)}>{t(`audit.results.${resultVariant(entry.result)}`, { code: entry.result })}</Badge>
      </TableCell>
    </TableRow>
  )
}

/** Antes y después de cada campo; de los campos personales, solo el nombre (D-53). */
function OperationDetail({ entry }: { entry: OperationEntry }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-3 text-sm">
      {entry.correlationId && (
        <p className="text-muted-foreground">
          {t('audit.reference')}: <code className="font-mono">{entry.correlationId}</code>
        </p>
      )}
      {entry.changes.length === 0 && <p className="text-muted-foreground">{t('audit.noChanges')}</p>}
      {entry.changes.map((change, index) => (
        <div key={`${change.entityType}-${change.entityId}-${index}`} className="space-y-1">
          <p className="font-medium">
            {t(`audit.kinds.${change.kind}`, { defaultValue: change.kind })} · {change.entityName ?? entityLabel(change.entityType, t)}
          </p>
          {change.fields.length > 0 && (
            <Table aria-label={t('audit.fieldsOf', { element: change.entityName ?? entityLabel(change.entityType, t) })}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('audit.field')}</TableHead>
                  <TableHead>{t('audit.before')}</TableHead>
                  <TableHead>{t('audit.after')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {change.fields.map((field) => (
                  <TableRow key={field.name}>
                    <TableCell className="font-mono text-xs">{field.name}</TableCell>
                    {field.personal ? (
                      <TableCell colSpan={2} className="text-muted-foreground italic">
                        {t('audit.personalField')}
                      </TableCell>
                    ) : (
                      <>
                        <TableCell>{field.before ?? <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell>{field.after ?? <span className="text-muted-foreground">—</span>}</TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      ))}
    </div>
  )
}

/** Retención del registro: la ve quien lee todo y la cambia quien tiene `audit.manage`. */
function RetentionCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const key = ['org', organizationId, 'audit', 'retention'] as const
  const retention = useQuery({ queryKey: key, queryFn: async () => unwrap(await api.GET('/api/v1/audit/retention')) })
  const [value, setValue] = useState<string | null>(null)
  const [error, setError] = useState<string | undefined>()
  const save = useMutation({
    mutationFn: async (operationDays: number) => unwrap(await api.PUT('/api/v1/audit/retention', { body: { operationDays } })),
    onSuccess: (saved) => {
      queryClient.setQueryData(key, saved)
      setValue(null)
    },
    onError: (e) => setError(e instanceof ApiError ? (e.fieldError('operationDays') ?? e.title) : undefined),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    const days = Number(value)
    if (!Number.isInteger(days) || days < MinRetentionDays || days > MaxRetentionDays) {
      setError(t('audit.retention.range', { min: MinRetentionDays, max: MaxRetentionDays }))
      return
    }

    setError(undefined)
    save.mutate(days)
  }

  if (!retention.data) return null
  const current = retention.data.operationDays
  return (
    <Card className="p-4">
      <form className="flex flex-wrap items-end gap-3" aria-label={t('audit.retention.form')} onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="audit-retention">{t('audit.retention.label')}</Label>
          <Input
            id="audit-retention"
            type="number"
            inputMode="numeric"
            className="w-32"
            disabled={!canManage}
            value={value ?? String(current)}
            aria-invalid={!!error}
            aria-describedby={error ? 'audit-retention-error' : 'audit-retention-hint'}
            onChange={(e) => {
              setValue(e.target.value)
              setError(undefined)
            }}
          />
        </div>
        {canManage && (
          <Button type="submit" variant="outline" disabled={value === null || Number(value) === current} loading={save.isPending}>
            {t('audit.retention.save')}
          </Button>
        )}
        <div className="basis-full">
          {error ? (
            <FieldError id="audit-retention-error" message={error} />
          ) : (
            <FieldHint id="audit-retention-hint">{t('audit.retention.hint', { days: current })}</FieldHint>
          )}
        </div>
      </form>
    </Card>
  )
}
