import { Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
import { normalize } from '@/features/spaces/model'
import type { Subject } from './model'
import { formatDocumentNumber, subjectName, subjectSearchText } from './person'

/** Cuántos resultados del buscador se muestran. */
const PersonMatches = 8

/**
 * Buscador de una persona de la propiedad por nombre, alias o documento, también tipeado con puntos ("30.111"). Lo usan
 * el pedido de reservas y el titular de una ocupación nueva. El documento se ve solo si la persona viene con su ficha
 * (`people.read`).
 */
export function PersonPicker({
  id,
  subjects,
  value,
  onChange,
}: {
  id: string
  subjects: Subject[]
  value: string
  onChange: (subjectId: string) => void
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const person = subjects.find((s) => s.id === value)
  const wanted = normalize(query.trim())
  const wantedDigits = /^[\d.\s-]+$/.test(query.trim()) ? query.replace(/\D/g, '') : ''
  const matches = wanted
    ? subjects
        .filter((s) => normalize(subjectSearchText(s)).includes(wanted) || (wantedDigits && s.person?.documentNumber.includes(wantedDigits)))
        .slice(0, PersonMatches)
    : []

  function choose(subjectId: string) {
    onChange(subjectId)
    setQuery('')
  }

  const documentOf = (s: Subject) =>
    s.person &&
    `${t(`access.person.documentShort.${s.person.documentType}`, { defaultValue: s.person.documentType })} ${formatDocumentNumber(s.person.documentType, s.person.documentNumber)}`

  if (person) {
    return (
      <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{subjectName(person)}</span>
          {person.person && <span className="block truncate text-xs text-muted-foreground">{documentOf(person)}</span>}
        </span>
        <Button type="button" size="sm" variant="ghost" onClick={() => choose('')}>
          {t('personPicker.change')}
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input id={id} type="search" className="pl-9" value={query} placeholder={t('personPicker.placeholder')} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {wanted &&
        (matches.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('personPicker.noMatches')}</p>
        ) : (
          <ul aria-label={t('personPicker.matches')} className="space-y-0.5 rounded-lg border p-1">
            {matches.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => choose(s.id)}
                  className="flex w-full flex-col rounded-md px-2.5 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="truncate">{subjectName(s)}</span>
                  {s.person && <span className="truncate text-xs text-muted-foreground">{documentOf(s)}</span>}
                </button>
              </li>
            ))}
          </ul>
        ))}
    </>
  )
}
