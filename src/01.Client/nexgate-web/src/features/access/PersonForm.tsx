import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api/client'
import { ApiError, describeError, unwrap } from '@/api/errors'
import type { Site } from '@/components/site-picker/SitePicker'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldError, FieldHint, Input, Label, Select } from '@/components/ui/form'
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useSession } from '@/session/session'
import { type Subject, subjectsKey } from './model'
import {
  countryOptions,
  documentTypes,
  type DocumentType,
  draftFrom,
  emptyDraft,
  normalizeDocumentNumber,
  type PersonDraft,
  type PersonField,
  personKey,
  PersonLimits,
  type PersonRecord,
  recordFrom,
  sexes,
  validateDraft,
} from './person'

export type PersonFormMode = 'create' | 'complete' | 'correct'

/** Fecha local del navegador en formato ISO (yyyy-mm-dd). */
function localToday(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** "Person.Address.Street" o "LastNames" de la API al campo del formulario. */
function fieldOf(key: string): PersonField | null {
  const last = key.split('.').at(-1) ?? ''
  const field = (last.charAt(0).toLowerCase() + last.slice(1)) as PersonField
  return field in emptyDraft() ? field : null
}

/**
 * Ficha de una persona en cuatro secciones (design de add-people-registry, decisión 7): alta de un sujeto con su persona,
 * completar la ficha de un sujeto viejo o corregirla. Al salir del número de documento busca a la persona en el padrón y,
 * si ya existe, completa el formulario con su ficha. Los datos viven solo en el estado del formulario.
 */
export function PersonForm({
  mode,
  site,
  subject,
  initial,
  onDone,
}: {
  mode: PersonFormMode
  site: Site
  subject?: Subject
  initial?: PersonRecord
  onDone: (saved: Subject | null) => void
}) {
  const { t } = useTranslation()
  const session = useSession()
  const organizationId = session.status === 'active' ? session.organizationId : null
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<PersonDraft>(() => (initial ? draftFrom(initial) : emptyDraft()))
  const [alias, setAlias] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [existing, setExisting] = useState(false)
  const lastLookup = useRef<string | null>(null)
  const today = useMemo(localToday, [])
  const countries = useMemo(countryOptions, [])
  const errors = validateDraft(draft, today)

  const lookup = useMutation({
    mutationFn: async (key: { documentType: string; issuingCountry: string; documentNumber: string }) => {
      const response = await api.POST('/api/v1/people/lookup', { body: key })
      if (response.response.status === 404) return null
      return unwrap(response)
    },
    onSuccess: (record) => {
      setExisting(record !== null)
      if (record) setDraft(draftFrom(record))
    },
  })

  const save = useMutation({
    mutationFn: async () => {
      const person = recordFrom(draft)
      if (mode === 'create') {
        return unwrap(
          await api.POST('/api/v1/sites/{siteId}/subjects', {
            params: { path: { siteId: site.id } },
            body: { alias: alias.trim() || null, person },
          }),
        )
      }
      return unwrap(await api.PUT('/api/v1/subjects/{id}/person', { params: { path: { id: subject!.id } }, body: person }))
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: subjectsKey(organizationId, site.id) })
      queryClient.removeQueries({ queryKey: personKey(organizationId, saved.id) })
      onDone(saved)
    },
  })

  function set<K extends PersonField>(field: K, value: PersonDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function lookUpDocument() {
    if (mode === 'correct') return
    const number = normalizeDocumentNumber(draft.documentType, draft.documentNumber)
    if (!number) return
    const key = `${draft.documentType}|${draft.issuingCountry}|${number}`
    if (key === lastLookup.current) return
    lastLookup.current = key
    lookup.mutate({ documentType: draft.documentType, issuingCountry: draft.issuingCountry, documentNumber: number })
  }

  const apiError = save.error instanceof ApiError ? save.error : null
  const serverErrors: Partial<Record<PersonField, string>> = {}
  for (const [key, messages] of Object.entries(apiError?.errors ?? {})) {
    const field = fieldOf(key)
    if (field && messages[0]) serverErrors[field] = messages[0]
  }
  const aliasError = apiError?.fieldError('alias')

  function errorOf(field: PersonField): string | undefined {
    if (submitted && errors[field]) {
      return t(`access.person.errors.${errors[field]}`, { max: PersonLimits.email })
    }
    return serverErrors[field]
  }

  const handledByFields = Object.keys(serverErrors).length > 0 || !!aliasError
  const general = save.error && !handledByFields ? describeError(save.error, t) : null
  const lookupError = lookup.error ? describeError(lookup.error, t) : null

  function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-person-form] [aria-invalid="true"]')?.focus())
      return
    }
    save.mutate()
  }

  const field = (name: PersonField, label: string, input: ReactNode, hint?: string) => {
    const error = errorOf(name)
    return (
      <div className="space-y-2">
        <Label htmlFor={`person-${name}`}>{label}</Label>
        {input}
        {hint && <FieldHint id={`person-${name}-hint`}>{hint}</FieldHint>}
        <FieldError id={`person-${name}-error`} message={error} />
      </div>
    )
  }

  const describedBy = (name: PersonField, hint = false) =>
    [errorOf(name) ? `person-${name}-error` : null, hint ? `person-${name}-hint` : null].filter(Boolean).join(' ') || undefined

  const text = (name: PersonField, label: string, options: { max: number; autoComplete?: string; type?: string; optional?: boolean; hint?: string }) =>
    field(
      name,
      options.optional ? t('access.person.optional', { label }) : label,
      <Input
        id={`person-${name}`}
        type={options.type ?? 'text'}
        value={draft[name]}
        maxLength={options.max}
        autoComplete={options.autoComplete ?? 'off'}
        aria-invalid={!!errorOf(name)}
        aria-describedby={describedBy(name, !!options.hint)}
        onChange={(e) => set(name, e.target.value)}
      />,
      options.hint,
    )

  const country = (name: 'issuingCountry' | 'nationality' | 'country', label: string) =>
    field(
      name,
      label,
      <Select
        id={`person-${name}`}
        value={draft[name]}
        aria-invalid={!!errorOf(name)}
        aria-describedby={describedBy(name)}
        onChange={(e) => {
          set(name, e.target.value)
          if (name === 'issuingCountry') lastLookup.current = null
        }}
      >
        {countries.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </Select>,
    )

  const title = t(`access.person.titles.${mode}`)
  const section = 'space-y-4 [&>legend]:float-left [&>legend]:mb-3 [&>legend]:w-full [&>legend]:text-sm [&>legend]:font-semibold'

  return (
    <form aria-label={title} data-person-form className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{t(`access.person.descriptions.${mode}`)}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {general && <Alert variant="destructive">{general}</Alert>}
        {mode === 'correct' && <Alert variant="info">{t('access.person.sharedCorrection')}</Alert>}

        <fieldset className={section}>
          <legend>{t('access.person.sections.document')}</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            {field(
              'documentType',
              t('access.person.documentType'),
              <Select
                id="person-documentType"
                value={draft.documentType}
                onChange={(e) => {
                  set('documentType', e.target.value as DocumentType)
                  lastLookup.current = null
                }}
              >
                {documentTypes.map((type) => (
                  <option key={type} value={type}>
                    {t(`access.person.documentTypes.${type}`)}
                  </option>
                ))}
              </Select>,
            )}
            {country('issuingCountry', t('access.person.issuingCountry'))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="person-documentNumber">{t('access.person.documentNumber')}</Label>
            <Input
              id="person-documentNumber"
              value={draft.documentNumber}
              maxLength={24}
              autoComplete="off"
              inputMode={draft.documentType === 'dni' ? 'numeric' : 'text'}
              aria-invalid={!!errorOf('documentNumber')}
              aria-describedby={describedBy('documentNumber', true)}
              onChange={(e) => {
                set('documentNumber', e.target.value)
                setExisting(false)
              }}
              onBlur={lookUpDocument}
            />
            <FieldHint id="person-documentNumber-hint">
              {lookup.isPending ? t('access.person.lookingUp') : t(`access.person.numberHints.${draft.documentType}`)}
            </FieldHint>
            <FieldError id="person-documentNumber-error" message={errorOf('documentNumber')} />
          </div>
          {existing && (
            <Alert variant="info" role="status">
              {t('access.person.existing')}
            </Alert>
          )}
          {lookupError && <Alert variant="destructive">{lookupError}</Alert>}
        </fieldset>

        <fieldset className={section}>
          <legend>{t('access.person.sections.person')}</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            {text('lastNames', t('access.person.lastNames'), { max: PersonLimits.name, autoComplete: 'off' })}
            {text('firstNames', t('access.person.firstNames'), { max: PersonLimits.name, autoComplete: 'off' })}
            {field(
              'birthDate',
              t('access.person.birthDate'),
              <Input
                id="person-birthDate"
                type="date"
                min="1900-01-01"
                max={today}
                value={draft.birthDate}
                aria-invalid={!!errorOf('birthDate')}
                aria-describedby={describedBy('birthDate')}
                onChange={(e) => set('birthDate', e.target.value)}
              />,
            )}
            {field(
              'sex',
              t('access.person.sex'),
              <Select
                id="person-sex"
                value={draft.sex}
                aria-invalid={!!errorOf('sex')}
                aria-describedby={describedBy('sex')}
                onChange={(e) => set('sex', e.target.value)}
              >
                <option value="">{t('access.person.choose')}</option>
                {sexes.map((sex) => (
                  <option key={sex} value={sex}>
                    {t(`access.person.sexes.${sex}`)}
                  </option>
                ))}
              </Select>,
            )}
          </div>
          {country('nationality', t('access.person.nationality'))}
        </fieldset>

        <fieldset className={section}>
          <legend>{t('access.person.sections.contact')}</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            {text('phone', t('access.person.phone'), { max: 20, type: 'tel', hint: t('access.person.phoneHint') })}
            {text('email', t('access.person.email'), { max: PersonLimits.email, type: 'email' })}
          </div>
        </fieldset>

        <fieldset className={section}>
          <legend>{t('access.person.sections.address')}</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            {text('street', t('access.person.street'), { max: PersonLimits.street })}
            {text('number', t('access.person.number'), { max: PersonLimits.streetNumber })}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {text('floor', t('access.person.floor'), { max: PersonLimits.floor, optional: true })}
            {text('apartment', t('access.person.apartment'), { max: PersonLimits.apartment, optional: true })}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {text('city', t('access.person.city'), { max: PersonLimits.city })}
            {text('province', t('access.person.province'), { max: PersonLimits.province })}
            {text('postalCode', t('access.person.postalCode'), { max: PersonLimits.postalCode, optional: true })}
            {country('country', t('access.person.country'))}
          </div>
        </fieldset>

        {mode === 'create' && (
          <div className="space-y-2">
            <Label htmlFor="subject-alias">{t('access.person.alias')}</Label>
            <Input
              id="subject-alias"
              value={alias}
              maxLength={100}
              autoComplete="off"
              placeholder={t('access.subjects.aliasPlaceholder')}
              aria-invalid={!!aliasError}
              aria-describedby={aliasError ? 'subject-alias-error subject-alias-hint' : 'subject-alias-hint'}
              onChange={(e) => setAlias(e.target.value)}
            />
            <FieldHint id="subject-alias-hint">{t('access.person.aliasHint')}</FieldHint>
            <FieldError id="subject-alias-error" message={aliasError} />
          </div>
        )}
      </div>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          {t('spaces.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {save.isPending ? t('spaces.saving') : t('spaces.save')}
        </Button>
      </SheetFooter>
    </form>
  )
}
