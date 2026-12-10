import { useInfiniteQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, ScrollText, Search, X } from 'lucide-react'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { api } from '@/api/client'
import { unwrap } from '@/api/errors'
import type { components } from '@/api/schema'
import { ErrorNotice } from '@/app/ErrorNotice'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input, Label, Select } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatInstant, fromLocalDate, systemLevels } from './model'

type SystemEntry = components['schemas']['SystemEntryDto']

const PageSize = 50
const filterParams = { level: 'nivel', correlationId: 'referencia', from: 'desde', to: 'hasta' } as const
type Filters = Record<keyof typeof filterParams, string>

/**
 * Log de sistema de la plataforma (add-system-and-audit-logs, D-53): advertencias y errores de la API y de los procesos de
 * fondo. Solo operadores de plataforma; se busca por el código de referencia que el usuario copió del error.
 */
export function SystemLogPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const filters = Object.fromEntries(Object.entries(filterParams).map(([key, param]) => [key, params.get(param) ?? ''])) as Filters
  const [reference, setReference] = useState(filters.correlationId)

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

  return (
    <div className="space-y-6">
      <PageHeader title={t('systemLog.title')} description={t('systemLog.description')} />
      <Card className="p-4">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[auto_minmax(0,2fr)_auto_auto_auto] lg:items-end"
          aria-label={t('systemLog.filters')}
          onSubmit={(e) => {
            e.preventDefault()
            setFilter('correlationId', reference.trim())
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="system-level">{t('systemLog.level')}</Label>
            <Select id="system-level" value={filters.level} onChange={(e) => setFilter('level', e.target.value)}>
              <option value="">{t('systemLog.allLevels')}</option>
              {systemLevels.map((level) => (
                <option key={level} value={level}>
                  {t(`systemLog.levels.${level}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="system-reference">{t('systemLog.reference')}</Label>
            <div className="flex gap-2">
              <Input
                id="system-reference"
                value={reference}
                placeholder={t('systemLog.referencePlaceholder')}
                onChange={(e) => setReference(e.target.value)}
              />
              <Button type="submit" variant="outline">
                <Search />
                {t('systemLog.search')}
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="system-from">{t('audit.from')}</Label>
            <Input id="system-from" type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="system-to">{t('audit.to')}</Label>
            <Input id="system-to" type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
          </div>
          <Button
            type="button"
            variant="ghost"
            disabled={!Object.values(filters).some(Boolean)}
            onClick={() => {
              setReference('')
              setParams((current) => {
                const next = new URLSearchParams(current)
                Object.values(filterParams).forEach((p) => next.delete(p))
                return next
              })
            }}
          >
            <X />
            {t('audit.clear')}
          </Button>
        </form>
      </Card>
      <SystemList key={JSON.stringify(filters)} filters={filters} />
    </div>
  )
}

function SystemList({ filters }: { filters: Filters }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<string | null>(null)
  const entries = useInfiniteQuery({
    queryKey: ['platform', 'system-log', filters],
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET('/api/v1/platform/system-log', {
          params: {
            query: {
              level: filters.level || undefined,
              correlationId: filters.correlationId || undefined,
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
        {[0, 1, 2].map((i) => (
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
        <EmptyState icon={ScrollText} title={Object.values(filters).some(Boolean) ? t('systemLog.emptyFiltered') : t('systemLog.empty')}>
          {t('systemLog.emptyDescription')}
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <Table aria-label={t('systemLog.tableLabel')}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-0" />
            <TableHead>{t('systemLog.level')}</TableHead>
            <TableHead>{t('audit.at')}</TableHead>
            <TableHead>{t('systemLog.process')}</TableHead>
            <TableHead>{t('systemLog.category')}</TableHead>
            <TableHead>{t('systemLog.message')}</TableHead>
            <TableHead>{t('systemLog.reference')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((entry) => (
            <Fragment key={entry.id}>
              <SystemRow entry={entry} open={open === entry.id} onToggle={() => setOpen(open === entry.id ? null : entry.id)} />
              {open === entry.id && (
                <TableRow>
                  <TableCell colSpan={7} className="bg-muted/30">
                    {entry.exception ? (
                      <pre className="max-h-96 overflow-auto text-xs whitespace-pre-wrap" aria-label={t('systemLog.exception')}>
                        {entry.exception}
                      </pre>
                    ) : (
                      <p className="text-sm text-muted-foreground">{t('systemLog.noException')}</p>
                    )}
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

function SystemRow({ entry, open, onToggle }: { entry: SystemEntry; open: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  return (
    <TableRow>
      <TableCell>
        <Button size="icon" variant="ghost" aria-expanded={open} aria-label={t('systemLog.detailOf', { message: entry.message })} onClick={onToggle}>
          {open ? <ChevronDown /> : <ChevronRight />}
        </Button>
      </TableCell>
      <TableCell>
        <Badge variant={entry.level === 'warning' ? 'warning' : 'destructive'}>{t(`systemLog.levels.${entry.level}`, { defaultValue: entry.level })}</Badge>
      </TableCell>
      <TableCell className="tabular-nums">{formatInstant(entry.at)}</TableCell>
      <TableCell>{entry.process}</TableCell>
      <TableCell className="max-w-48 truncate font-mono text-xs" title={entry.category}>
        {entry.category}
      </TableCell>
      <TableCell className="max-w-96">{entry.message}</TableCell>
      <TableCell className="font-mono text-xs">{entry.correlationId ?? '—'}</TableCell>
    </TableRow>
  )
}
