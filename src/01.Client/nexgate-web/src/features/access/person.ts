import type { components } from '@/api/schema'
import { CountryCodes } from '@/lib/country-codes'

export type PersonRecord = components['schemas']['PersonRecordDto']
export type PersonSummary = components['schemas']['SubjectPersonDto']

export const documentTypes = ['dni', 'passport', 'foreign_id'] as const
export type DocumentType = (typeof documentTypes)[number]
export const sexes = ['F', 'M', 'X'] as const

/** Límites de la ficha, los mismos que PersonLimits de la API. */
export const PersonLimits = {
  name: 100,
  street: 100,
  streetNumber: 20,
  floor: 10,
  apartment: 10,
  city: 100,
  province: 100,
  postalCode: 10,
  email: 254,
} as const

/** Clave de consulta de la ficha completa: vive solo en la caché en memoria, nunca en la dirección ni en el almacenamiento. */
export const personKey = (organizationId: string | null, subjectId: string) => ['org', organizationId, 'subjects', subjectId, 'person'] as const

/** Ficha editable: todos los campos como texto, con Argentina por defecto en los países. */
export interface PersonDraft {
  documentType: DocumentType
  issuingCountry: string
  documentNumber: string
  lastNames: string
  firstNames: string
  birthDate: string
  sex: string
  nationality: string
  phone: string
  email: string
  street: string
  number: string
  floor: string
  apartment: string
  city: string
  province: string
  postalCode: string
  country: string
}

export type PersonField = keyof PersonDraft

export function emptyDraft(): PersonDraft {
  return {
    documentType: 'dni',
    issuingCountry: 'AR',
    documentNumber: '',
    lastNames: '',
    firstNames: '',
    birthDate: '',
    sex: '',
    nationality: 'AR',
    phone: '',
    email: '',
    street: '',
    number: '',
    floor: '',
    apartment: '',
    city: '',
    province: '',
    postalCode: '',
    country: 'AR',
  }
}

export function draftFrom(record: PersonRecord): PersonDraft {
  const a = record.address
  return {
    documentType: (documentTypes as readonly string[]).includes(record.documentType ?? '') ? (record.documentType as DocumentType) : 'dni',
    issuingCountry: record.issuingCountry ?? 'AR',
    documentNumber: record.documentNumber ?? '',
    lastNames: record.lastNames ?? '',
    firstNames: record.firstNames ?? '',
    birthDate: record.birthDate ?? '',
    sex: record.sex ?? '',
    nationality: record.nationality ?? 'AR',
    phone: record.phone ?? '',
    email: record.email ?? '',
    street: a?.street ?? '',
    number: a?.number ?? '',
    floor: a?.floor ?? '',
    apartment: a?.apartment ?? '',
    city: a?.city ?? '',
    province: a?.province ?? '',
    postalCode: a?.postalCode ?? '',
    country: a?.country ?? 'AR',
  }
}

const blankToNull = (value: string) => (value.trim() ? value.trim() : null)

export function recordFrom(draft: PersonDraft): PersonRecord {
  return {
    documentType: draft.documentType,
    issuingCountry: draft.issuingCountry,
    documentNumber: draft.documentNumber.trim(),
    lastNames: draft.lastNames.trim(),
    firstNames: draft.firstNames.trim(),
    birthDate: draft.birthDate || null,
    sex: draft.sex || null,
    nationality: draft.nationality,
    phone: draft.phone.trim(),
    email: draft.email.trim(),
    address: {
      street: draft.street.trim(),
      number: draft.number.trim(),
      floor: blankToNull(draft.floor),
      apartment: blankToNull(draft.apartment),
      city: draft.city.trim(),
      province: draft.province.trim(),
      postalCode: blankToNull(draft.postalCode),
      country: draft.country,
    },
  }
}

/** Número normalizado como lo guarda la API: el DNI sin puntos; los demás, letras y dígitos en mayúscula. */
export function normalizeDocumentNumber(type: DocumentType, value: string): string | null {
  const compact = value.trim().replace(/[.\-\s]/g, '')
  if (type === 'dni') return /^\d{7,8}$/.test(compact) ? compact : null
  const upper = compact.toUpperCase()
  return /^[A-Z0-9]{4,20}$/.test(upper) ? upper : null
}

const countrySet = new Set<string>(CountryCodes)

/**
 * Validación de la ficha en el navegador, con las mismas reglas que la API (design de add-people-registry, decisión 3).
 * Devuelve el código del mensaje por campo; vacío si todo es válido.
 */
export function validateDraft(draft: PersonDraft, today: string): Partial<Record<PersonField, string>> {
  const errors: Partial<Record<PersonField, string>> = {}
  const required: PersonField[] = ['documentNumber', 'lastNames', 'firstNames', 'birthDate', 'sex', 'phone', 'email', 'street', 'number', 'city', 'province']
  for (const field of required) {
    if (!draft[field].trim()) errors[field] = 'required'
  }

  if (draft.documentNumber.trim() && !normalizeDocumentNumber(draft.documentType, draft.documentNumber)) {
    errors.documentNumber = draft.documentType === 'dni' ? 'dni' : 'otherDocument'
  }

  for (const field of ['issuingCountry', 'nationality', 'country'] as const) {
    if (!countrySet.has(draft[field])) errors[field] = 'country'
  }

  if (draft.birthDate && (draft.birthDate < '1900-01-01' || draft.birthDate > today)) errors.birthDate = 'birthDate'

  const phone = draft.phone.trim().replace(/\s+/g, ' ')
  if (phone && (phone.length < 6 || phone.length > 20 || !/^\+?[0-9][0-9 -]*[0-9]$/.test(phone))) errors.phone = 'phone'

  const email = draft.email.trim()
  if (email && (email.length > PersonLimits.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) errors.email = 'email'

  return errors
}

/** "30.123.456" para un DNI; los demás documentos van como están. */
export function formatDocumentNumber(type: string, number: string): string {
  return type === 'dni' ? number.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : number
}

/** "Apellidos, Nombres" de la persona, o el alias del sujeto si todavía no tiene ficha. */
export function subjectName(subject: { alias: string; person?: PersonSummary | null }): string {
  return subject.person ? `${subject.person.lastNames}, ${subject.person.firstNames}` : subject.alias
}

/** Texto para buscar a un sujeto por nombre, alias o dígitos del documento. */
export function subjectSearchText(subject: { alias: string; person?: PersonSummary | null }): string {
  const p = subject.person
  return p ? `${p.lastNames} ${p.firstNames} ${subject.alias} ${p.documentNumber}` : subject.alias
}

let regionNames: Intl.DisplayNames | null = null

/** Nombres que fijamos en lugar del que da el navegador. */
const countryNameOverrides: Record<string, string> = { FK: 'Islas Malvinas' }

/** Nombre del país en español (Intl.DisplayNames), o el código si el navegador no lo conoce. */
export function countryName(code: string): string {
  const fixed = countryNameOverrides[code]
  if (fixed) return fixed
  try {
    regionNames ??= new Intl.DisplayNames(['es'], { type: 'region' })
    return regionNames.of(code) ?? code
  } catch {
    return code
  }
}

let sortedCountries: { code: string; name: string }[] | null = null

/** Países ordenados por su nombre en español, con Argentina primero. */
export function countryOptions(): { code: string; name: string }[] {
  sortedCountries ??= CountryCodes.map((code) => ({ code, name: countryName(code) })).sort((a, b) =>
    a.code === 'AR' ? -1 : b.code === 'AR' ? 1 : a.name.localeCompare(b.name, 'es'),
  )
  return sortedCountries
}
