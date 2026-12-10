import { http, HttpResponse } from 'msw'
import type { components } from '@/api/schema'
import { maxHoursFrom, rulesOf, slotOf, startHours } from '@/features/reservations/slots'
import { siteDayAndMinute } from '@/lib/zoned-time'

type Site = components['schemas']['SiteDto']
type Permission = components['schemas']['PermissionResponse']
type Space = components['schemas']['SpaceDto']
type AccessPoint = components['schemas']['AccessPointDto']
type AccessPointBody = Omit<AccessPoint, 'id' | 'siteId' | 'weight' | 'categoryId' | 'position'> & {
  categoryId?: string | null
  position?: number | null
}
type SpaceCategory = components['schemas']['SpaceCategoryDto']
type StoredCategory = Omit<SpaceCategory, 'usageCount'>

/**
 * Categoría por omisión de cada tipo (D-50), como `SpaceCategoryDefaults.KeyOf` de la API. Se repite acá y no se importa
 * de `features/spaces/model` para no cargar los íconos en cada prueba.
 */
const apiDefaultCategoryKeys: Record<string, string | null> = {
  site: null,
  door: 'access',
  gate: 'access',
  barrier: 'access',
  turnstile: 'access',
  elevator: 'circulation',
  building: 'sector',
  lot: 'sector',
  car_park: 'sector',
  zone: 'sector',
  floor: 'level',
  common_area: 'common',
  unit: 'unit',
  parking: 'unit',
}
/** Las seis categorías por omisión, con identificadores fijos para las pruebas (`cat-<clave>`). */
const defaultCategories = (): StoredCategory[] =>
  ([['access', 'Acceso', 1], ['circulation', 'Circulación', 2], ['sector', 'Sector', 3], ['level', 'Nivel', 4], ['common', 'Común', 5], ['unit', 'Unidad', 6]] as const).map(
    ([key, name, weight]) => ({ id: `cat-${key}`, name, weight, defaultKey: key }),
  )
const noPosition = 100
const positionOutOfRange = (position: number | null | undefined) => position != null && (position < 1 || position > 99)
type Subject = components['schemas']['SubjectDto']
export type PersonRecord = components['schemas']['PersonRecordDto']
/** Persona del padrón simulado (global: no depende de la organización activa). */
type StoredPerson = { id: string; record: PersonRecord }
type Schedule = components['schemas']['ScheduleDto']
type Credential = components['schemas']['CredentialDto']
type Grant = components['schemas']['GrantDto']
type Device = components['schemas']['DeviceDto']
export type Group = components['schemas']['UnitDto']
export type Reservation = components['schemas']['ReservationDto']
type AccessEvent = components['schemas']['AccessEventDto']
export type Member = components['schemas']['MemberResponse']
type RoleAssignment = components['schemas']['RoleAssignmentResponse']
/** Invitación emitida, con lo que la API real guarda del lado del servidor. */
type StoredInvitation = { token: string; email: string; organizationId: string; role: string; used: boolean; expired: boolean }
/** La API guarda solo un hash; la simulada guarda el valor para detectar duplicados y simular, y nunca lo devuelve. */
type StoredCredential = Credential & { value: string }

const publicCredential = (stored: StoredCredential): Credential => {
  const credential: Partial<StoredCredential> = { ...stored }
  delete credential.value
  return credential as Credential
}

/** Ficha completa de prueba; cada llamada usa otro DNI salvo que se indique. */
export function personRecord(overrides: Partial<PersonRecord> = {}): PersonRecord {
  return {
    documentType: 'dni',
    issuingCountry: 'AR',
    documentNumber: String(10_000_000 + Math.floor(Math.random() * 89_999_999)),
    lastNames: 'Pérez',
    firstNames: 'Ana',
    birthDate: '1985-04-12',
    sex: 'F',
    nationality: 'AR',
    phone: '+54 351 555-0101',
    email: 'ana@ejemplo.test',
    address: { street: 'Av. Colón', number: '1234', floor: '5', apartment: 'B', city: 'Córdoba', province: 'Córdoba', postalCode: '5000', country: 'AR' },
    ...overrides,
  }
}

const nameOf = (s: Subject) => (s.person ? `${s.person.lastNames}, ${s.person.firstNames}` : s.alias)

const documentNumber = (type: string | null | undefined, value: string | null | undefined) => {
  const compact = (value ?? '').replace(/[.\-\s]/g, '').toUpperCase()
  return type === 'dni' ? compact.replace(/\D/g, '') : compact
}

const documentKey = (k: { documentType?: string | null; issuingCountry?: string | null; documentNumber?: string | null }) =>
  `${k.documentType}|${k.issuingCountry}|${documentNumber(k.documentType, k.documentNumber)}`

const normalized = (record: PersonRecord): PersonRecord => ({
  ...record,
  documentNumber: documentNumber(record.documentType, record.documentNumber),
})

/** Validación mínima de la ficha, como la de la API (los campos obligatorios y el DNI). */
const invalidRecord = (record: PersonRecord, prefix: string): Record<string, string[]> | null => {
  const errors: Record<string, string[]> = {}
  if (!record.lastNames?.trim()) errors[`${prefix}LastNames`] = ['Los apellidos son obligatorios.']
  if (!record.firstNames?.trim()) errors[`${prefix}FirstNames`] = ['Los nombres son obligatorios.']
  if (record.documentType === 'dni' && !/^\d{7,8}$/.test(documentNumber('dni', record.documentNumber))) {
    errors[`${prefix}DocumentNumber`] = ['El DNI tiene de 7 a 8 dígitos.']
  }
  if (!record.address?.street?.trim()) errors[`${prefix}Address.Street`] = ['La calle es obligatoria.']
  return Object.keys(errors).length > 0 ? errors : null
}

const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h! * 60 + m!
}

type OperationEntry = components['schemas']['OperationEntryDto']
type SystemEntry = components['schemas']['SystemEntryDto']

export type Role = 'administrator' | 'guard' | 'resident'

/** Permisos por rol, como el catálogo de Identity. */
const permissionsByRole: Record<Role, string[]> = {
  administrator: [
    'access.manage', 'access.read', 'audit.manage', 'audit.read', 'devices.manage', 'devices.read', 'events.read', 'members.manage', 'members.read',
    'organization.read', 'people.manage', 'people.read', 'sites.manage', 'sites.read', 'spaces.manage', 'spaces.read',
  ],
  guard: ['access.read', 'devices.read', 'events.read', 'organization.read', 'sites.read', 'spaces.read'],
  resident: ['organization.read', 'sites.read'],
}

export const orgA = { id: '11111111-1111-4111-8111-111111111111', name: 'Consorcio Alvear' }
export const orgB = { id: '22222222-2222-4222-8222-222222222222', name: 'Barrio Las Lomas' }

/** Un espacio sin reserva (D-43) ni reglas de tiempo (D-46). */
const noReservation = {
  reservationRequired: false,
  reservationScope: null,
  reservationUnit: null,
  reservationMax: null,
  reservationOpensAt: null,
  reservationClosesAt: null,
}

/** `10:00` → `10:00:00`, como serializa la API un `TimeOnly`. */
const normalTime = (value: string) => (value.length === 5 ? `${value}:00` : value)

const problem = (status: number, title: string, code: string, extra: Record<string, unknown> = {}) =>
  HttpResponse.json({ type: 'about:blank', title, status, code, correlationId: `corr-${status}`, ...extra }, { status })

/**
 * API simulada para las pruebas de la SPA. La "cookie" de renovación es <c>sessionValid</c>: jsdom no maneja cookies
 * httpOnly, y lo que importa es que la SPA nunca toca el token de renovación.
 */
export class FakeApi {
  email = 'admin@nexgate.test'
  password = 'contraseña-segura-123'
  organizations = [orgA]
  roles: Record<string, Role> = { [orgA.id]: 'administrator', [orgB.id]: 'administrator' }
  platformOperator = false
  sessionValid = false
  activeOrganization: string | null = null
  tokenCount = 0
  accessToken: string | null = null
  expiresIn = 900
  signInStatus: number | null = null
  sites: Site[] = []
  signInBodies: unknown[] = []
  refreshBodies: unknown[] = []
  logoutCount = 0
  requests: string[] = []
  /** Registro de operaciones de cada organización (add-system-and-audit-logs), del más reciente al más antiguo. */
  operations: Record<string, OperationEntry[]> = {}
  /** Retención del registro de cada organización (365 días por defecto). */
  retention: Record<string, number> = {}
  /** Log de sistema de la plataforma. */
  systemEntries: SystemEntry[] = []
  failNext: { path: string; status: number; body?: Record<string, unknown> } | null = null
  /** Si está, el listado de propiedades espera a que se resuelva (para ver el estado de carga). */
  sitesGate: Promise<void> | null = null
  spaces: Space[] = []
  accessPoints: AccessPoint[] = []
  categories: StoredCategory[] = defaultCategories()
  /**
   * Si el usuario de la sesión tiene el rol administrador de la organización o de la propiedad (cascade-space-deletion):
   * sin él, la vista previa y el borrado con contenido responden 403.
   */
  deleteWithContents = true
  /** Puertas que controla algún dispositivo: no se pueden eliminar. */
  deviceAccessPoints = new Set<string>()
  subjects: Subject[] = []
  /** Padrón global simulado y vínculo sujeto → persona (cambio add-people-registry). */
  people: StoredPerson[] = []
  personLinks = new Map<string, string>()
  /** Si está, la búsqueda por documento responde con ese estado (por ejemplo, 429). */
  lookupStatus: number | null = null
  schedules: Schedule[] = []
  credentials: StoredCredential[] = []
  grants: Grant[] = []
  /** Grupos (add-occupancy-model). */
  groups: Group[] = []
  /** Reservas de espacios comunes (add-common-space-reservations). */
  reservations: Reservation[] = []
  devices: Device[] = []
  events: AccessEvent[] = []
  /** Códigos de reclamo emitidos (la API real solo los devuelve una vez; acá quedan para verificar). */
  claimCodes: string[] = []
  /** Cuerpos de las pruebas de acceso recibidas (para verificar qué envía la SPA). */
  simulationBodies: unknown[] = []
  /** Si está, reemplaza los permisos del rol (para probar alcances por espacio). */
  permissionsOverride: Permission[] | null = null
  /** Miembros de cada organización (add-members-screen). El usuario de la sesión es el administrador de cada una. */
  members: Record<string, Member[]> = {}
  /** Invitaciones emitidas, con su token (la API real lo devuelve una sola vez). */
  invitations: StoredInvitation[] = []
  /** Correos con cuenta: aceptar una invitación para ellos exige iniciar sesión. */
  accounts = new Set<string>()
  /** Contraseñas de las cuentas creadas al aceptar. */
  createdAccounts: { email: string; password: string }[] = []

  /** Un miembro de la organización con un rol. */
  addOrganizationMember(organizationId: string, email: string, role = 'guard', scope: Partial<RoleAssignment> = {}): Member {
    const member: Member = {
      userId: crypto.randomUUID(),
      email,
      roleAssignments: [
        { id: crypto.randomUUID(), role, scopeType: 'organization', siteId: null, spaceId: null, validFrom: null, validUntil: null, ...scope },
      ],
    }
    this.members[organizationId] = [...this.membersOf(organizationId), member]
    return member
  }

  /** El espacio con sus descendientes y las puertas que se borran con él (como SpaceService.PlanAsync). */
  deletionSet(space: Space): { spaceIds: Set<string>; pointIds: Set<string> } {
    const spaceIds = new Set(this.spaces.filter((s) => s.id === space.id || s.ancestorIds.includes(space.id)).map((s) => s.id))
    const pointIds = new Set(
      this.accessPoints
        .filter((a) => spaceIds.has(a.toSpaceId) || (a.fromSpaceId !== null && spaceIds.has(a.fromSpaceId) && a.toSpaceId === space.parentId))
        .map((a) => a.id),
    )
    return { spaceIds, pointIds }
  }

  deletionPreview(space: Space) {
    const { spaceIds, pointIds } = this.deletionSet(space)
    return {
      spaces: spaceIds.size,
      accessPoints: pointIds.size,
      grants: this.grants.filter((g) => spaceIds.has(g.targetId) || pointIds.has(g.targetId)).length,
      authorizations: 0,
      affectedOccupancies: 0,
      removedOccupancies: 0,
      reservations: 0,
      roleAssignments: 0,
      invitations: 0,
      devices: [...pointIds].filter((id) => this.deviceAccessPoints.has(id)).length,
    }
  }

  /** La raíz no se borra con contenido (409) y sin el rol administrador de la organización o la propiedad, 403. */
  deletionDenied(space: Space) {
    if (space.parentId === null) return problem(409, 'La raíz se elimina solo junto con su propiedad.', 'space_root_managed')
    if (!this.deleteWithContents || this.roles[this.activeOrganization ?? ''] !== 'administrator') {
      return problem(403, 'Solo un administrador de la organización o de la propiedad elimina un espacio con su contenido.', 'permission_denied')
    }
    return null
  }

  /** Miembros de la organización, con el usuario de la sesión como administrador. */
  membersOf(organizationId: string): Member[] {
    this.members[organizationId] ??= [
      {
        userId: '99999999-9999-4999-8999-999999999999',
        email: this.email,
        roleAssignments: [
          { id: crypto.randomUUID(), role: 'administrator', scopeType: 'organization', siteId: null, spaceId: null, validFrom: null, validUntil: null },
        ],
      },
    ]
    return this.members[organizationId]
  }

  /** Una invitación ya emitida (para armar escenarios de aceptación). */
  addInvitation(email: string, options: Partial<StoredInvitation> = {}): StoredInvitation {
    const invitation: StoredInvitation = {
      token: `inv-${crypto.randomUUID()}`,
      email,
      organizationId: orgB.id,
      role: 'guard',
      used: false,
      expired: false,
      ...options,
    }
    this.invitations.push(invitation)
    return invitation
  }

  private issue() {
    this.tokenCount += 1
    this.accessToken = `access-${this.tokenCount}`
    return { accessToken: this.accessToken, tokenType: 'Bearer', expiresIn: this.expiresIn, refreshToken: null, organizationId: this.activeOrganization }
  }

  private authorized(request: Request) {
    return request.headers.get('Authorization') === `Bearer ${this.accessToken}`
  }

  private permissions(): Permission[] {
    if (this.activeOrganization === null) {
      return []
    }

    if (this.permissionsOverride) {
      return this.permissionsOverride
    }

    return (permissionsByRole[this.roles[this.activeOrganization] ?? 'resident'] ?? []).map((name) => ({
      name,
      organization: true,
      siteIds: [],
      spaces: [],
    }))
  }

  handlers() {
    const fail = (path: string) => {
      if (this.failNext?.path === path) {
        const { status, body } = this.failNext
        this.failNext = null
        return problem(status, 'Error', status === 500 ? 'internal_error' : 'error', body)
      }

      return null
    }

    return [
      http.post('*/api/v1/auth/token', async ({ request }) => {
        const body = (await request.json()) as { email: string; password: string; refreshTokenInCookie?: boolean }
        this.signInBodies.push(body)
        if (this.signInStatus === 429) {
          return problem(429, 'Demasiados intentos. Probá de nuevo en un minuto.', 'too_many_requests')
        }

        if (body.email !== this.email || body.password !== this.password) {
          return problem(401, 'Credenciales inválidas', 'invalid_credentials')
        }

        this.sessionValid = true
        this.activeOrganization = this.organizations.length === 1 ? this.organizations[0]!.id : null
        return HttpResponse.json(this.issue())
      }),
      http.post('*/api/v1/auth/refresh', async ({ request }) => {
        const body = (await request.json()) as { refreshToken: string | null; organizationId: string | null }
        this.refreshBodies.push(body)
        if (!this.sessionValid) {
          return problem(401, 'Token de renovación inválido', 'invalid_refresh_token')
        }

        if (body.organizationId) {
          if (!this.organizations.some((o) => o.id === body.organizationId)) {
            return problem(403, 'Organización no disponible', 'organization_not_available')
          }

          this.activeOrganization = body.organizationId
        } else if (this.activeOrganization && !this.organizations.some((o) => o.id === this.activeOrganization)) {
          this.activeOrganization = null
        }

        return HttpResponse.json(this.issue())
      }),
      http.post('*/api/v1/auth/logout', () => {
        this.logoutCount += 1
        this.sessionValid = false
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/api/v1/me', ({ request }) => {
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        return HttpResponse.json({
          id: '99999999-9999-4999-8999-999999999999',
          email: this.email,
          platformOperator: this.platformOperator,
          activeOrganizationId: this.activeOrganization,
          organizations: this.organizations,
        })
      }),
      http.get('*/api/v1/me/permissions', ({ request }) => {
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        return HttpResponse.json({ organizationId: this.activeOrganization, permissions: this.permissions() })
      }),
      http.get('*/api/v1/sites', async ({ request }) => {
        this.requests.push('GET /sites')
        await this.sitesGate
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        return fail('/sites') ?? HttpResponse.json(this.sites.filter((s) => s.organizationId === this.activeOrganization))
      }),
      http.post('*/api/v1/sites', async ({ request }) => {
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        const failure = fail('/sites:post')
        if (failure) {
          return failure
        }

        const body = (await request.json()) as { name: string; type: string; timeZone: string }
        const site: Site = {
          id: crypto.randomUUID(),
          organizationId: this.activeOrganization!,
          name: body.name,
          type: body.type,
          timeZone: body.timeZone,
          configuration: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        this.sites.push(site)
        // La raíz nace con la propiedad (D-38).
        this.addSpace(site.id, site.name, 'site')
        return HttpResponse.json(site, { status: 201 })
      }),
      http.put('*/api/v1/sites/:id', async ({ request, params }) => {
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        const site = this.sites.find((s) => s.id === params.id && s.organizationId === this.activeOrganization)
        if (!site) {
          return problem(404, 'No encontrado', 'not_found')
        }

        const body = (await request.json()) as { name: string; timeZone: string }
        Object.assign(site, { name: body.name, timeZone: body.timeZone, updatedAt: new Date().toISOString() })
        for (const root of this.spaces.filter((s) => s.siteId === site.id && s.parentId === null)) {
          root.name = body.name
        }

        return HttpResponse.json(site)
      }),
      http.delete('*/api/v1/sites/:id', ({ request, params }) => {
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        const site = this.sites.find((s) => s.id === params.id && s.organizationId === this.activeOrganization)
        if (!site) {
          return problem(404, 'No encontrado', 'not_found')
        }

        const has: string[] = []
        if (this.spaces.some((s) => s.siteId === site.id && s.parentId !== null)) has.push('espacios')
        if (this.accessPoints.some((a) => a.siteId === site.id)) has.push('puertas')
        if (this.devices.some((d) => d.siteId === site.id)) has.push('dispositivos')
        if (has.length > 0) {
          const list = has.length === 1 ? has[0] : `${has.slice(0, -1).join(', ')} y ${has.at(-1)}`
          return problem(409, `La propiedad tiene ${list}. Para eliminarla tiene que estar vacía.`, 'site_not_empty')
        }

        this.sites = this.sites.filter((s) => s.id !== site.id)
        this.spaces = this.spaces.filter((s) => s.siteId !== site.id)
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/api/v1/space-categories', ({ request }) => {
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        const usage = (id: string) => [...this.spaces, ...this.accessPoints].filter((x) => x.categoryId === id).length
        return HttpResponse.json(
          [...this.categories]
            .sort((a, b) => a.weight - b.weight || a.name.localeCompare(b.name, 'es'))
            .map((c) => ({ ...c, usageCount: usage(c.id) })),
        )
      }),
      http.post('*/api/v1/space-categories', async ({ request }) => {
        if (!this.authorized(request)) {
          return problem(401, 'Se requiere autenticación', 'authentication_required')
        }

        const body = (await request.json()) as { name: string; weight: number }
        const invalid = this.invalidCategory(body)
        if (invalid) {
          return invalid
        }

        const category: StoredCategory = { id: crypto.randomUUID(), name: body.name.trim(), weight: body.weight, defaultKey: null }
        this.categories.push(category)
        return HttpResponse.json({ ...category, usageCount: 0 }, { status: 201 })
      }),
      http.put('*/api/v1/space-categories/:id', async ({ request, params }) => {
        const category = this.categories.find((c) => c.id === params.id)
        if (!this.authorized(request) || !category) {
          return problem(404, 'No encontrado', 'not_found')
        }

        const body = (await request.json()) as { name: string; weight: number }
        const invalid = this.invalidCategory(body, category.id)
        if (invalid) {
          return invalid
        }

        Object.assign(category, { name: body.name.trim(), weight: body.weight })
        return HttpResponse.json({ ...category, usageCount: 0 })
      }),
      http.delete('*/api/v1/space-categories/:id', ({ request, params }) => {
        const category = this.categories.find((c) => c.id === params.id)
        if (!this.authorized(request) || !category) {
          return problem(404, 'No encontrado', 'not_found')
        }

        if (category.defaultKey) {
          return problem(409, 'Las categorías por omisión no se borran: de ellas sale la categoría de cada tipo.', 'space_category_default')
        }

        if ([...this.spaces, ...this.accessPoints].some((x) => x.categoryId === category.id)) {
          return problem(409, 'La categoría la usan espacios o puertas: pasalos antes a otra categoría.', 'space_category_in_use')
        }

        this.categories = this.categories.filter((c) => c.id !== category.id)
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/api/v1/sites/:siteId/spaces', ({ request, params }) => {
        this.requests.push(`GET /sites/${params.siteId as string}/spaces`)
        return this.guard(request, params.siteId as string) ?? HttpResponse.json(this.spaces.filter((s) => s.siteId === params.siteId).map((s) => this.weighed(s)))
      }),
      http.post('*/api/v1/sites/:siteId/spaces', async ({ request, params }) => {
        const siteId = params.siteId as string
        const denied = this.guard(request, siteId)
        if (denied) {
          return denied
        }

        const body = (await request.json()) as {
          name: string
          type: string
          parentId: string | null
          isCommon: boolean
          categoryId?: string | null
          position?: number | null
        }
        if (!body.name?.trim()) {
          return problem(400, 'Datos inválidos', 'validation', { errors: { Name: ['El nombre es obligatorio.'] } })
        }

        const invalidOrder = this.invalidOrder(body.categoryId, body.position)
        if (invalidOrder) {
          return invalidOrder
        }

        const parent = body.parentId ? this.spaces.find((s) => s.id === body.parentId && s.siteId === siteId) : null
        if (!parent) {
          const message = body.parentId ? 'El espacio padre no existe.' : 'El padre es obligatorio: la raíz se crea con la propiedad.'
          return problem(400, 'Datos inválidos', 'validation', { errors: { ParentId: [message] } })
        }

        if (this.siblingNamed(siteId, body.parentId, body.name)) {
          return problem(409, 'Ya hay un espacio con ese nombre en el mismo lugar.', 'space_name_taken')
        }

        const space = this.addSpace(siteId, body.name, body.type, parent, body.isCommon)
        Object.assign(space, { categoryId: body.categoryId ?? space.categoryId, position: body.position ?? null })
        return HttpResponse.json(this.weighed(space), { status: 201 })
      }),
      http.put('*/api/v1/spaces/:id', async ({ request, params }) => {
        const space = this.spaces.find((s) => s.id === params.id)
        const denied = this.guard(request, space?.siteId)
        if (denied || !space) {
          return denied ?? problem(404, 'No encontrado', 'not_found')
        }

        const body = (await request.json()) as { name: string; type: string; isCommon: boolean; categoryId?: string | null; position?: number | null }
        if (!body.name?.trim()) {
          return problem(400, 'Datos inválidos', 'validation', { errors: { Name: ['El nombre es obligatorio.'] } })
        }

        if (space.parentId === null && (body.categoryId != null || body.position != null)) {
          return problem(400, 'Datos inválidos', 'validation', { errors: { CategoryId: ['La raíz de la propiedad no tiene categoría.'] } })
        }

        const invalidOrder = this.invalidOrder(body.categoryId, body.position)
        if (invalidOrder) {
          return invalidOrder
        }

        if (space.parentId === null && body.name.trim() !== space.name) {
          return problem(400, 'Datos inválidos', 'validation', {
            errors: { Name: ['El nombre de la raíz es el de la propiedad: cambialo desde la propiedad.'] },
          })
        }

        if (this.siblingNamed(space.siteId, space.parentId, body.name, space.id)) {
          return problem(409, 'Ya hay un espacio con ese nombre en el mismo lugar.', 'space_name_taken')
        }

        Object.assign(space, {
          name: body.name,
          type: body.type,
          isCommon: body.isCommon,
          categoryId: space.parentId === null ? null : (body.categoryId ?? space.categoryId),
          position: body.position ?? null,
        })
        if (!body.isCommon) Object.assign(space, noReservation)
        return HttpResponse.json(this.weighed(space))
      }),
      http.put('*/api/v1/spaces/:id/reservation', async ({ request, params }) => {
        const space = this.spaces.find((s) => s.id === params.id)
        const denied = this.guard(request, space?.siteId)
        if (denied || !space) {
          return denied ?? problem(404, 'No encontrado', 'not_found')
        }

        const body = (await request.json()) as {
          required: boolean
          scope: string | null
          unit?: string | null
          maxQuantity?: number | null
          opensAt?: string | null
          closesAt?: string | null
        }
        this.requests.push(`PUT /spaces/${space.id}/reservation`)
        if (!body.required) {
          Object.assign(space, noReservation)
          return HttpResponse.json(space)
        }
        if (!space.isCommon) {
          return problem(400, 'Datos inválidos', 'validation', { errors: { Required: ['Solo un espacio común puede requerir reserva.'] } })
        }
        const limit = body.unit === 'days' ? 30 : 24
        if (!body.maxQuantity || body.maxQuantity < 1 || body.maxQuantity > limit) {
          return problem(400, 'Datos inválidos', 'validation', { errors: { MaxQuantity: [`El máximo va de 1 a ${limit}.`] } })
        }
        if (body.unit === 'hours' && (!body.opensAt || !body.closesAt)) {
          return problem(400, 'Datos inválidos', 'validation', { errors: { ClosesAt: ['Por horas, el cierre del horario es obligatorio.'] } })
        }

        Object.assign(space, {
          reservationRequired: true,
          reservationScope: body.scope,
          reservationUnit: body.unit,
          reservationMax: body.maxQuantity,
          reservationOpensAt: body.unit === 'hours' ? normalTime(body.opensAt!) : null,
          reservationClosesAt: body.unit === 'hours' ? normalTime(body.closesAt!) : null,
        })
        return HttpResponse.json(space)
      }),
      http.get('*/api/v1/spaces/:id/deletion-preview', ({ request, params }) => {
        this.requests.push(`GET /spaces/${params.id as string}/deletion-preview`)
        const space = this.spaces.find((s) => s.id === params.id)
        const denied = this.guard(request, space?.siteId)
        if (denied || !space) {
          return denied ?? problem(404, 'No encontrado', 'not_found')
        }

        return this.deletionDenied(space) ?? HttpResponse.json(this.deletionPreview(space))
      }),
      http.delete('*/api/v1/spaces/:id', ({ request, params }) => {
        const space = this.spaces.find((s) => s.id === params.id)
        const denied = this.guard(request, space?.siteId)
        if (denied || !space) {
          return denied ?? problem(404, 'No encontrado', 'not_found')
        }

        if (space.parentId === null) {
          return problem(409, 'La raíz se elimina solo junto con su propiedad.', 'space_root_managed')
        }

        if (new URL(request.url).searchParams.get('withContents') === 'true') {
          const refused = this.deletionDenied(space)
          if (refused) return refused
          const { spaceIds, pointIds } = this.deletionSet(space)
          this.requests.push(`DELETE /spaces/${space.id}?withContents=true`)
          this.grants = this.grants.filter((g) => !spaceIds.has(g.targetId) && !pointIds.has(g.targetId))
          for (const id of pointIds) this.deviceAccessPoints.delete(id)
          this.accessPoints = this.accessPoints
            .filter((a) => !pointIds.has(a.id))
            .map((a) => (a.fromSpaceId && spaceIds.has(a.fromSpaceId) ? { ...a, fromSpaceId: space.parentId } : a))
          this.spaces = this.spaces.filter((s) => !spaceIds.has(s.id))
          return new HttpResponse(null, { status: 204 })
        }

        const used =
          this.spaces.some((s) => s.parentId === space.id) ||
          this.accessPoints.some((a) => a.toSpaceId === space.id || a.fromSpaceId === space.id)
        if (used) {
          return problem(409, 'El espacio tiene espacios o puertas adentro.', 'space_in_use')
        }

        this.spaces = this.spaces.filter((s) => s.id !== space.id)
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('*/api/v1/spaces/:id/access-path', ({ request, params }) => {
        this.requests.push(`GET /spaces/${params.id as string}/access-path`)
        const space = this.spaces.find((s) => s.id === params.id)
        const denied = this.guard(request, space?.siteId)
        if (denied || !space) {
          return denied ?? problem(404, 'No encontrado', 'not_found')
        }

        const path = [...space.ancestorIds, space.id]
        const depth = (id: string) => this.spaces.find((s) => s.id === id)!.depth
        return HttpResponse.json(
          this.accessPoints
            .filter((a) => path.includes(a.toSpaceId))
            .map((a) => ({ ...a, toSpaceDepth: depth(a.toSpaceId) }))
            .sort((a, b) => a.toSpaceDepth - b.toSpaceDepth || a.name.localeCompare(b.name)),
        )
      }),
      http.get('*/api/v1/sites/:siteId/access-points', ({ request, params }) => {
        return (
          this.guard(request, params.siteId as string) ??
          HttpResponse.json(
            this.accessPoints
              .filter((a) => a.siteId === params.siteId)
              .map((a) => this.weighed(a))
              .sort(
                (a, b) =>
                  a.weight - b.weight ||
                  (a.position ?? noPosition) - (b.position ?? noPosition) ||
                  a.name.localeCompare(b.name, 'es', { numeric: true }),
              ),
          )
        )
      }),
      http.post('*/api/v1/sites/:siteId/access-points', async ({ request, params }) => {
        const siteId = params.siteId as string
        const denied = this.guard(request, siteId)
        if (denied) {
          return denied
        }

        const body = (await request.json()) as AccessPointBody
        const invalid = this.invalidAccessPoint(siteId, body)
        if (invalid) {
          return invalid
        }

        const point: AccessPoint = {
          id: crypto.randomUUID(),
          siteId,
          ...body,
          categoryId: body.categoryId ?? this.categoryOf(body.type),
          position: body.position ?? null,
          weight: 0,
        }
        this.accessPoints.push(point)
        return HttpResponse.json(this.weighed(point), { status: 201 })
      }),
      http.put('*/api/v1/access-points/:id', async ({ request, params }) => {
        const point = this.accessPoints.find((a) => a.id === params.id)
        const denied = this.guard(request, point?.siteId)
        if (denied || !point) {
          return denied ?? problem(404, 'No encontrado', 'not_found')
        }

        const body = (await request.json()) as AccessPointBody
        const invalid = this.invalidAccessPoint(point.siteId, body, point.id)
        if (invalid) {
          return invalid
        }

        Object.assign(point, { ...body, categoryId: body.categoryId ?? point.categoryId, position: body.position ?? null })
        return HttpResponse.json(this.weighed(point))
      }),
      http.delete('*/api/v1/access-points/:id', ({ request, params }) => {
        const point = this.accessPoints.find((a) => a.id === params.id)
        const denied = this.guard(request, point?.siteId)
        if (denied || !point) {
          return denied ?? problem(404, 'No encontrado', 'not_found')
        }

        if (this.deviceAccessPoints.has(point.id)) {
          return problem(409, 'La puerta la controla un dispositivo.', 'access_point_in_use')
        }

        this.accessPoints = this.accessPoints.filter((a) => a.id !== point.id)
        return new HttpResponse(null, { status: 204 })
      }),
      ...this.accessHandlers(),
      ...this.groupHandlers(),
      ...this.reservationHandlers(),
      ...this.memberHandlers(),
      ...this.auditHandlers(),
      ...this.deviceAndEventHandlers(),
    ]
  }

  /** Dispositivos y eventos de acceso (cambio add-device-and-event-screens). */
  private deviceAndEventHandlers() {
    const notFound = () => problem(404, 'No encontrado', 'not_found')
    const issue = (device: Device) => {
      const claimCode = `CLAIM-${String(this.claimCodes.length + 1).padStart(4, '0')}-XK7P`
      this.claimCodes.push(claimCode)
      const claimExpiresAt = '2026-11-30T17:00:00Z'
      Object.assign(device, { status: 'pending', claimExpiresAt })
      return { device, claimCode, claimExpiresAt }
    }

    return [
      http.get('*/api/v1/sites/:siteId/devices', ({ request, params }) => {
        this.requests.push(`GET /sites/${params.siteId as string}/devices`)
        return (
          this.guard(request, params.siteId as string) ??
          HttpResponse.json(this.devices.filter((d) => d.siteId === params.siteId).sort((a, b) => a.name.localeCompare(b.name)))
        )
      }),
      http.post('*/api/v1/sites/:siteId/devices', async ({ request, params }) => {
        const siteId = params.siteId as string
        const denied = this.guard(request, siteId)
        if (denied) return denied
        const body = (await request.json()) as { name: string }
        if (!body.name?.trim()) return problem(400, 'Datos inválidos', 'validation', { errors: { Name: ['El nombre es obligatorio.'] } })
        if (this.devices.some((d) => d.siteId === siteId && d.name.toLowerCase() === body.name.trim().toLowerCase())) {
          return problem(409, 'Ya hay un dispositivo con ese nombre en la propiedad.', 'device_name_taken')
        }
        return HttpResponse.json(issue(this.addDevice(siteId, body.name.trim())), { status: 201 })
      }),
      http.put('*/api/v1/devices/:id', async ({ request, params }) => {
        const device = this.devices.find((d) => d.id === params.id)
        const denied = this.guard(request, device?.siteId)
        if (denied || !device) return denied ?? notFound()
        const body = (await request.json()) as { name: string }
        if (!body.name?.trim()) return problem(400, 'Datos inválidos', 'validation', { errors: { Name: ['El nombre es obligatorio.'] } })
        device.name = body.name.trim()
        return HttpResponse.json(device)
      }),
      http.delete('*/api/v1/devices/:id', ({ request, params }) => {
        const device = this.devices.find((d) => d.id === params.id)
        const denied = this.guard(request, device?.siteId)
        if (denied || !device) return denied ?? notFound()
        this.devices = this.devices.filter((d) => d.id !== device.id)
        return new HttpResponse(null, { status: 204 })
      }),
      http.put('*/api/v1/devices/:id/access-points', async ({ request, params }) => {
        const device = this.devices.find((d) => d.id === params.id)
        const denied = this.guard(request, device?.siteId)
        if (denied || !device) return denied ?? notFound()
        const body = (await request.json()) as { accessPointIds: string[] }
        if (body.accessPointIds.some((id) => !this.accessPoints.some((a) => a.id === id && a.siteId === device.siteId))) {
          return problem(400, 'Datos inválidos', 'validation', { errors: { AccessPointIds: ['Puerta inválida.'] } })
        }
        if (this.devices.some((d) => d.id !== device.id && d.accessPointIds.some((id) => body.accessPointIds.includes(id)))) {
          return problem(409, 'Otra puerta ya la controla otro dispositivo.', 'access_point_taken')
        }
        device.accessPointIds = body.accessPointIds
        return HttpResponse.json(device)
      }),
      http.post('*/api/v1/devices/:id/claim-code', ({ request, params }) => {
        const device = this.devices.find((d) => d.id === params.id)
        const denied = this.guard(request, device?.siteId)
        if (denied || !device) return denied ?? notFound()
        return HttpResponse.json(issue(device))
      }),
      http.post('*/api/v1/devices/:id/revocation', ({ request, params }) => {
        const device = this.devices.find((d) => d.id === params.id)
        const denied = this.guard(request, device?.siteId)
        if (denied || !device) return denied ?? notFound()
        Object.assign(device, { status: 'revoked', claimExpiresAt: null })
        return HttpResponse.json(device)
      }),

      http.get('*/api/v1/sites/:siteId/access-events', ({ request, params }) => {
        const url = new URL(request.url)
        this.requests.push(`GET /sites/${params.siteId as string}/access-events${url.search}`)
        const denied = this.guard(request, params.siteId as string)
        if (denied) return denied
        const q = url.searchParams
        const limit = Number(q.get('limit') ?? 50)
        const offset = Number(q.get('cursor') ?? 0)
        const matching = this.events
          .filter(
            (e) =>
              e.siteId === params.siteId &&
              (!q.get('accessPointId') || e.accessPointId === q.get('accessPointId')) &&
              (!q.get('subjectId') || e.subjectId === q.get('subjectId')) &&
              (!q.get('from') || e.occurredAt >= q.get('from')!) &&
              (!q.get('to') || e.occurredAt < q.get('to')!),
          )
          .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        const items = matching.slice(offset, offset + limit)
        return HttpResponse.json({ items, nextCursor: offset + limit < matching.length ? String(offset + limit) : null })
      }),
    ]
  }

  addDevice(siteId: string, name: string, options: Partial<Device> = {}): Device {
    const device: Device = {
      id: crypto.randomUUID(),
      siteId,
      name,
      status: 'active',
      accessPointIds: [],
      lastSeenAt: null,
      firmwareVersion: null,
      reportedPolicyVersion: null,
      policyVersion: null,
      certificateExpiresAt: null,
      claimExpiresAt: null,
      ...options,
    }
    this.devices.push(device)
    return device
  }

  addEvent(device: Device, point: { id: string }, occurredAt: string, options: Partial<AccessEvent> = {}): AccessEvent {
    const event: AccessEvent = {
      id: crypto.randomUUID(),
      siteId: device.siteId,
      deviceId: device.id,
      accessPointId: point.id,
      occurredAt,
      receivedAt: occurredAt,
      decision: 'allow',
      reason: 'allowed',
      credentialId: null,
      subjectId: null,
      policyVersion: 1,
      ...options,
    }
    this.events.push(event)
    return event
  }

  /** Sujetos, horarios, credenciales, permisos y prueba de acceso (cambio add-access-screens). */
  private accessHandlers() {
    const notFound = () => problem(404, 'No encontrado', 'not_found')
    const invalid = (errors: Record<string, string[]>) => problem(400, 'Datos inválidos', 'validation', { errors })
    const siteOf = (siteId: string) => this.sites.find((s) => s.id === siteId)!

    return [
      http.get('*/api/v1/sites/:siteId/subjects', ({ request, params }) => {
        this.requests.push(`GET /sites/${params.siteId as string}/subjects`)
        return (
          this.guard(request, params.siteId as string) ??
          HttpResponse.json(
            this.subjects
              .filter((s) => s.siteId === params.siteId)
              .sort((a, b) => Number(!a.recordComplete) - Number(!b.recordComplete) || nameOf(a).localeCompare(nameOf(b), 'es')),
          )
        )
      }),
      http.post('*/api/v1/sites/:siteId/subjects', async ({ request, params }) => {
        const denied = this.guard(request, params.siteId as string)
        if (denied) return denied
        if (!this.can('people.manage')) return problem(403, 'Sin permiso', 'permission_denied')
        const body = (await request.json()) as { alias: string | null; person: PersonRecord | null }
        this.personBodies.push(body)
        if (!body.person) return invalid({ Person: ['La ficha de la persona es obligatoria.'] })
        const errors = invalidRecord(body.person, 'Person.')
        if (errors) return invalid(errors)
        const holder = this.findPerson(body.person)
        if (holder && this.subjects.some((x) => x.siteId === params.siteId && this.personLinks.get(x.id) === holder.id)) {
          return problem(409, 'Esta persona ya tiene un sujeto en la propiedad.', 'person_already_in_site')
        }
        const subject = this.addSubject(params.siteId as string, body.alias ?? '', 'person', body.person)
        // El documento es un método de ingreso automático (D-40).
        this.addDocument(subject.id, body.person.documentNumber ?? '')
        return HttpResponse.json(subject, { status: 201 })
      }),
      http.put('*/api/v1/subjects/:id', async ({ request, params }) => {
        const subject = this.subjects.find((s) => s.id === params.id)
        const denied = this.guard(request, subject?.siteId)
        if (denied || !subject) return denied ?? notFound()
        const body = (await request.json()) as { alias: string | null }
        if ((body.alias ?? '').length > 100) return invalid({ Alias: ['El alias no puede superar 100 caracteres.'] })
        const custom = body.alias?.trim() || null
        Object.assign(subject, { customAlias: custom, alias: custom ?? (subject.person ? nameOf(subject) : subject.alias) })
        return HttpResponse.json(subject)
      }),
      http.delete('*/api/v1/subjects/:id', ({ request, params }) => {
        const subject = this.subjects.find((s) => s.id === params.id)
        const denied = this.guard(request, subject?.siteId)
        if (denied || !subject) return denied ?? notFound()
        if (this.credentials.some((c) => c.subjectId === subject.id && c.origin === 'manual') || this.grants.some((g) => g.subjectId === subject.id)) {
          return problem(409, 'El sujeto tiene credenciales o permisos.', 'subject_in_use')
        }
        this.credentials = this.credentials.filter((c) => c.subjectId !== subject.id)
        this.subjects = this.subjects.filter((s) => s.id !== subject.id)
        this.personLinks.delete(subject.id)
        return new HttpResponse(null, { status: 204 })
      }),

      http.get('*/api/v1/subjects/:id/person', ({ request, params }) => {
        const subject = this.subjects.find((s) => s.id === params.id)
        const denied = this.guard(request, subject?.siteId)
        if (denied || !subject) return denied ?? notFound()
        if (!this.can('people.read')) return problem(403, 'Sin permiso', 'permission_denied')
        this.requests.push(`GET /subjects/${subject.id}/person`)
        const person = this.people.find((x) => x.id === this.personLinks.get(subject.id))
        return person ? HttpResponse.json(person.record) : notFound()
      }),
      http.put('*/api/v1/subjects/:id/person', async ({ request, params }) => {
        const subject = this.subjects.find((s) => s.id === params.id)
        const denied = this.guard(request, subject?.siteId)
        if (denied || !subject) return denied ?? notFound()
        if (!this.can('people.manage')) return problem(403, 'Sin permiso', 'permission_denied')
        const record = (await request.json()) as PersonRecord
        this.personBodies.push(record)
        const errors = invalidRecord(record, '')
        if (errors) return invalid(errors)
        const linked = this.personLinks.get(subject.id)
        const holder = this.findPerson(record)
        if (linked && holder && holder.id !== linked) {
          return problem(409, 'El documento corresponde a otra persona del padrón.', 'person_document_in_use')
        }
        if (linked) {
          this.people.find((x) => x.id === linked)!.record = normalized(record)
        } else {
          this.linkPerson(subject, record)
        }
        this.refreshSummaries()
        return HttpResponse.json(subject)
      }),
      http.post('*/api/v1/people/lookup', async ({ request }) => {
        if (!this.authorized(request)) return problem(401, 'Se requiere autenticación', 'authentication_required')
        if (!this.can('people.manage')) return problem(403, 'Sin permiso', 'permission_denied')
        const key = (await request.json()) as { documentType: string; issuingCountry: string; documentNumber: string }
        this.lookups.push(key)
        if (this.lookupStatus === 429) return problem(429, 'Demasiados intentos. Probá de nuevo en un minuto.', 'too_many_requests')
        const person = this.findPerson(key)
        return person ? HttpResponse.json(person.record) : notFound()
      }),

      http.get('*/api/v1/sites/:siteId/schedules', ({ request, params }) => {
        return this.guard(request, params.siteId as string) ?? HttpResponse.json(this.schedules.filter((s) => s.siteId === params.siteId))
      }),
      http.post('*/api/v1/sites/:siteId/schedules', async ({ request, params }) => {
        const siteId = params.siteId as string
        const denied = this.guard(request, siteId)
        if (denied) return denied
        const body = (await request.json()) as { name: string; windows: Schedule['windows'] }
        const error = this.invalidSchedule(siteId, body)
        if (error) return error
        return HttpResponse.json(this.addSchedule(siteId, body.name, body.windows), { status: 201 })
      }),
      http.put('*/api/v1/schedules/:id', async ({ request, params }) => {
        const schedule = this.schedules.find((s) => s.id === params.id)
        const denied = this.guard(request, schedule?.siteId)
        if (denied || !schedule) return denied ?? notFound()
        const body = (await request.json()) as { name: string; windows: Schedule['windows'] }
        const error = this.invalidSchedule(schedule.siteId, body, schedule.id)
        if (error) return error
        Object.assign(schedule, { name: body.name, windows: body.windows })
        return HttpResponse.json(schedule)
      }),
      http.delete('*/api/v1/schedules/:id', ({ request, params }) => {
        const schedule = this.schedules.find((s) => s.id === params.id)
        const denied = this.guard(request, schedule?.siteId)
        if (denied || !schedule) return denied ?? notFound()
        if (this.grants.some((g) => g.scheduleId === schedule.id)) {
          return problem(409, 'Un permiso usa este horario.', 'schedule_in_use')
        }
        this.schedules = this.schedules.filter((s) => s.id !== schedule.id)
        return new HttpResponse(null, { status: 204 })
      }),

      http.get('*/api/v1/sites/:siteId/credentials', ({ request, params }) => {
        const denied = this.guard(request, params.siteId as string)
        if (denied) return denied
        const subjectId = new URL(request.url).searchParams.get('subjectId')
        return HttpResponse.json(
          this.credentials.filter((c) => c.siteId === params.siteId && (!subjectId || c.subjectId === subjectId)).map(publicCredential),
        )
      }),
      http.post('*/api/v1/sites/:siteId/credentials', async ({ request, params }) => {
        const siteId = params.siteId as string
        const denied = this.guard(request, siteId)
        if (denied) return denied
        const body = (await request.json()) as { subjectId: string; type: string; value: string; validFrom: string | null; validUntil: string | null }
        if (!body.value) return invalid({ Value: ['El valor es obligatorio.'] })
        if (!this.subjects.some((s) => s.id === body.subjectId && s.siteId === siteId)) return invalid({ SubjectId: ['Sujeto inválido.'] })
        if (this.credentials.some((c) => c.siteId === siteId && c.type === body.type && c.value === body.value)) {
          return problem(409, 'Ya hay una credencial con ese valor en la propiedad.', 'credential_taken')
        }
        const credential = this.addCredential(body.subjectId, body.type, body.value, body.validFrom, body.validUntil)
        return HttpResponse.json(publicCredential(credential), { status: 201 })
      }),
      http.put('*/api/v1/credentials/:id', async ({ request, params }) => {
        const credential = this.credentials.find((c) => c.id === params.id)
        const denied = this.guard(request, credential?.siteId)
        if (denied || !credential) return denied ?? notFound()
        if (credential.origin === 'registry') return invalid({ Type: ['El documento se toma de la ficha de la persona.'] })
        const body = (await request.json()) as { validFrom: string | null; validUntil: string | null }
        if (body.validFrom && body.validUntil && body.validUntil <= body.validFrom) {
          return invalid({ ValidUntil: ['La vigencia termina antes de empezar.'] })
        }
        Object.assign(credential, body)
        return HttpResponse.json(publicCredential(credential))
      }),
      http.delete('*/api/v1/credentials/:id', ({ request, params }) => {
        const credential = this.credentials.find((c) => c.id === params.id)
        const denied = this.guard(request, credential?.siteId)
        if (denied || !credential) return denied ?? notFound()
        if (credential.origin === 'registry') return invalid({ Type: ['El documento se toma de la ficha de la persona.'] })
        this.credentials = this.credentials.filter((c) => c.id !== credential.id)
        return new HttpResponse(null, { status: 204 })
      }),
      http.put('*/api/v1/credentials/:id/suspension', async ({ request, params }) => {
        const credential = this.credentials.find((c) => c.id === params.id)
        const denied = this.guard(request, credential?.siteId)
        if (denied || !credential) return denied ?? notFound()
        const body = (await request.json()) as { suspended: boolean }
        credential.suspended = body.suspended
        return HttpResponse.json(publicCredential(credential))
      }),

      http.get('*/api/v1/sites/:siteId/grants', ({ request, params }) => {
        const denied = this.guard(request, params.siteId as string)
        if (denied) return denied
        const subjectId = new URL(request.url).searchParams.get('subjectId')
        return HttpResponse.json(this.grants.filter((g) => g.siteId === params.siteId && (!subjectId || g.subjectId === subjectId)))
      }),
      http.post('*/api/v1/sites/:siteId/grants', async ({ request, params }) => {
        const siteId = params.siteId as string
        const denied = this.guard(request, siteId)
        if (denied) return denied
        const body = (await request.json()) as {
          subjectId: string
          targetType: string
          targetId: string
          scheduleId: string | null
          validFrom: string | null
          validUntil: string | null
          effect: string
          maxUses: number | null
        }
        if (body.effect === 'deny' && body.maxUses !== null) return invalid({ MaxUses: ['Una denegación no tiene usos.'] })
        const grant: Grant = {
          id: crypto.randomUUID(),
          siteId,
          subjectId: body.subjectId,
          targetType: body.targetType,
          targetId: body.targetId,
          scheduleId: body.scheduleId,
          validFrom: body.validFrom,
          validUntil: body.validUntil,
          effect: body.effect,
          origin: 'manual',
          remainingUses: body.maxUses,
        }
        this.grants.push(grant)
        return HttpResponse.json(grant, { status: 201 })
      }),
      http.delete('*/api/v1/grants/:id', ({ request, params }) => {
        const grant = this.grants.find((g) => g.id === params.id)
        const denied = this.guard(request, grant?.siteId)
        if (denied || !grant) return denied ?? notFound()
        this.grants = this.grants.filter((g) => g.id !== grant.id)
        return new HttpResponse(null, { status: 204 })
      }),

      http.post('*/api/v1/access-points/:id/simulations', async ({ request, params }) => {
        const point = this.accessPoints.find((a) => a.id === params.id)
        const denied = this.guard(request, point?.siteId)
        if (denied || !point) return denied ?? notFound()
        const body = (await request.json()) as {
          credentialType: string
          credentialValue: string
          at: string | null
          presentation?: string | null
          pin?: string | null
        }
        this.simulationBodies.push(body)
        const at = body.at ?? new Date().toISOString()
        const result = (decision: string, reason: string) => HttpResponse.json({ decision, reason, policyHash: 'hash-fake' })
        const within = (from: string | null, until: string | null) => (!from || from <= at) && (!until || at < until)
        const value = body.credentialType === 'document' ? body.credentialValue.replace(/[.\s-]/g, '') : body.credentialValue
        const credential = this.credentials.find(
          (c) => c.siteId === point.siteId && c.type === body.credentialType && c.value === value && !c.suspended,
        )
        if (!credential || !within(credential.validFrom, credential.validUntil)) return result('deny', 'credential_invalid')
        if (credential.type === 'document' && body.presentation === 'typed') {
          const pin = this.credentials.find(
            (c) => c.subjectId === credential.subjectId && c.type === 'pin' && c.value === body.pin && !c.suspended && within(c.validFrom, c.validUntil),
          )
          if (!pin) return result('deny', 'pin_required')
        }

        const { day, minute } = siteDayAndMinute(at, siteOf(point.siteId).timeZone)
        const applying = this.grants.filter((g) => {
          if (g.subjectId !== credential.subjectId || !within(g.validFrom, g.validUntil)) return false
          const space = g.targetType === 'space' ? this.spaces.find((s) => s.id === g.targetId) : null
          // Un permiso a un espacio cubre las puertas de su camino de acceso: las que dan a él o a uno de sus ancestros.
          const covers = g.targetType === 'access_point' ? g.targetId === point.id : !!space && [...space.ancestorIds, space.id].includes(point.toSpaceId)
          if (!covers) return false
          const schedule = this.schedules.find((s) => s.id === g.scheduleId)
          return !schedule || schedule.windows.some((w) => w.days.includes(day) && minutes(w.from) <= minute && minute < minutes(w.to))
        })
        if (applying.some((g) => g.effect === 'deny')) return result('deny', 'explicit_deny')
        if (applying.some((g) => g.effect === 'allow' && (g.remainingUses === null || g.remainingUses > 0))) return result('allow', 'allowed')
        return result('deny', 'no_permission')
      }),
    ]
  }

  private invalidSchedule(siteId: string, body: { name: string; windows: Schedule['windows'] }, except?: string) {
    if (!body.name?.trim()) return problem(400, 'Datos inválidos', 'validation', { errors: { Name: ['El nombre es obligatorio.'] } })
    if (!body.windows?.length || body.windows.some((w) => w.days.length === 0 || minutes(w.to) <= minutes(w.from))) {
      return problem(400, 'Datos inválidos', 'validation', { errors: { Windows: ['Revisá las ventanas.'] } })
    }
    const wanted = body.name.trim().toLowerCase()
    if (this.schedules.some((s) => s.siteId === siteId && s.id !== except && s.name.toLowerCase() === wanted)) {
      return problem(409, 'Ya hay un horario con ese nombre en la propiedad.', 'schedule_name_taken')
    }
    return null
  }

  /** Cuerpos recibidos con fichas (para verificar qué se mandó) y búsquedas por documento. */
  personBodies: unknown[] = []
  lookups: { documentType: string; issuingCountry: string; documentNumber: string }[] = []

  /**
   * Sujeto de la propiedad. Sin ficha queda como un sujeto anterior al padrón (ficha incompleta) y se muestra por su alias; con
   * ficha, se vincula a la persona del padrón (la reutiliza si el documento ya existe).
   */
  addSubject(siteId: string, alias: string, kind = 'person', person?: PersonRecord): Subject {
    const custom = alias.trim() || null
    const subject: Subject = {
      id: crypto.randomUUID(),
      siteId,
      kind,
      alias: custom ?? 'Sujeto sin ficha',
      customAlias: person ? custom : null,
      person: null,
      recordComplete: false,
    }
    this.subjects.push(subject)
    if (person) {
      this.linkPerson(subject, person)
      this.refreshSummaries()
    }
    return subject
  }

  private can(permission: string) {
    return this.permissions().some((p) => p.name === permission)
  }

  private findPerson(key: { documentType?: string | null; issuingCountry?: string | null; documentNumber?: string | null }) {
    const wanted = documentKey(key)
    return this.people.find((p) => documentKey(p.record) === wanted)
  }

  private linkPerson(subject: Subject, record: PersonRecord) {
    let person = this.findPerson(record)
    if (person) person.record = normalized(record)
    else {
      person = { id: crypto.randomUUID(), record: normalized(record) }
      this.people.push(person)
    }
    this.personLinks.set(subject.id, person.id)
  }

  /** Como la API: cada sujeto muestra el resumen actual de su persona y su alias o "Apellidos, Nombres". */
  private refreshSummaries() {
    for (const subject of this.subjects) {
      const person = this.people.find((p) => p.id === this.personLinks.get(subject.id))
      if (!person) continue
      const r = person.record
      subject.person = {
        lastNames: r.lastNames!,
        firstNames: r.firstNames!,
        documentType: r.documentType!,
        issuingCountry: r.issuingCountry!,
        documentNumber: r.documentNumber!,
      }
      subject.recordComplete = true
      subject.alias = subject.customAlias ?? `${r.lastNames}, ${r.firstNames}`
    }
  }

  addSchedule(siteId: string, name: string, windows: Schedule['windows']): Schedule {
    const schedule: Schedule = { id: crypto.randomUUID(), siteId, name, windows }
    this.schedules.push(schedule)
    return schedule
  }

  addCredential(subjectId: string, type: string, value: string, validFrom: string | null = null, validUntil: string | null = null) {
    const subject = this.subjects.find((s) => s.id === subjectId)!
    const credential: StoredCredential = {
      id: crypto.randomUUID(),
      siteId: subject.siteId,
      subjectId,
      type,
      value,
      validFrom,
      validUntil,
      origin: 'manual',
      suspended: false,
    }
    this.credentials.push(credential)
    return credential
  }

  /** El método de ingreso "documento" que el sistema mantiene desde la ficha (D-40). */
  addDocument(subjectId: string, documentNumber: string) {
    const credential = this.addCredential(subjectId, 'document', documentNumber.replace(/[.\s-]/g, ''))
    credential.origin = 'registry'
    return credential
  }

  addGrant(subject: Subject, target: { id: string }, options: Partial<Grant> = {}): Grant {
    const grant: Grant = {
      id: crypto.randomUUID(),
      siteId: subject.siteId,
      subjectId: subject.id,
      targetType: this.accessPoints.some((a) => a.id === target.id) ? 'access_point' : 'space',
      targetId: target.id,
      scheduleId: null,
      validFrom: null,
      validUntil: null,
      effect: 'allow',
      origin: 'manual',
      remainingUses: null,
      ...options,
    }
    this.grants.push(grant)
    return grant
  }

  /** 401 sin sesión y 404 si la propiedad no es de la organización activa o no existe. */
  /** Una ocupación con su titular, nacida en un espacio (D-47), para armar escenarios. */
  addGroup(siteId: string, holder: Subject, space: { id: string }): Group {
    const group: Group = {
      id: crypto.randomUUID(),
      siteId,
      holderSubjectId: holder.id,
      members: [{ id: crypto.randomUUID(), subjectId: holder.id, role: 'holder', validFrom: null, validUntil: null }],
      occupancies: [],
      delegations: [],
    }
    this.groups.push(group)
    this.occupy(group, space)
    return group
  }

  addMember(group: Group, subject: Subject, role: 'member' | 'co_holder' = 'member') {
    group.members.push({ id: crypto.randomUUID(), subjectId: subject.id, role, validFrom: null, validUntil: null })
    this.syncGroupGrants(group)
  }

  occupy(group: Group, space: { id: string }) {
    group.occupancies.push({ id: crypto.randomUUID(), spaceId: space.id, validFrom: null, validUntil: null })
    this.syncGroupGrants(group)
  }

  /** Como Access: un permiso de origen occupancy por integrante y espacio ocupado. */
  private syncGroupGrants(group: Group) {
    this.grants = this.grants.filter((g) => !(g.origin === 'occupancy' && (g as Grant & { originId?: string }).originId === group.id))
    for (const member of group.members) {
      for (const occupancy of group.occupancies) {
        const grant = {
          id: crypto.randomUUID(),
          siteId: group.siteId,
          subjectId: member.subjectId,
          targetType: 'space',
          targetId: occupancy.spaceId,
          scheduleId: null,
          validFrom: null,
          validUntil: null,
          effect: 'allow',
          origin: 'occupancy',
          remainingUses: null,
          originId: group.id,
        } as unknown as Grant
        this.grants.push(grant)
      }
    }
  }

  /** Una reserva (para armar escenarios). */
  addReservation(group: Group, space: { id: string }, startsAt: string, endsAt: string, options: Partial<Reservation> = {}): Reservation {
    const reservation: Reservation = {
      id: crypto.randomUUID(),
      siteId: group.siteId,
      spaceId: space.id,
      unitId: group.id,
      requestedBy: group.holderSubjectId,
      startsAt,
      endsAt,
      status: 'pending',
      decidedBy: null,
      decidedAt: null,
      decisionNote: null,
      guestSubjectIds: [],
      ...options,
    }
    this.reservations.push(reservation)
    return reservation
  }

  /** Una operación registrada en la organización activa (o la indicada). */
  addOperation(entry: Partial<OperationEntry> & Pick<OperationEntry, 'action' | 'entityType'>, organizationId = this.activeOrganization ?? orgA.id) {
    const full: OperationEntry = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      userId: '99999999-9999-4999-8999-999999999999',
      siteId: null,
      entityId: null,
      entityName: null,
      result: 200,
      correlationId: null,
      changes: [],
      ...entry,
    }
    this.operations[organizationId] = [full, ...(this.operations[organizationId] ?? [])]
    return full
  }

  /** Registro de operaciones, retención y log de sistema, como Audit. */
  private auditHandlers() {
    const unauthorized = () => problem(401, 'Se requiere autenticación', 'authentication_required')
    const forbidden = () => problem(403, 'No tenés permiso para esta operación', 'permission_denied')
    const can = (permission: string) =>
      !!this.activeOrganization && (permissionsByRole[this.roles[this.activeOrganization]!] ?? []).includes(permission)
    const window = (at: string, from: string | null, to: string | null) => (!from || at >= from) && (!to || at < to)
    const page = <T extends { id: string }>(items: T[], url: URL) => {
      const limit = Number(url.searchParams.get('limit') ?? 50)
      const start = Number(url.searchParams.get('cursor') ?? 0)
      const slice = items.slice(start, start + limit)
      return { items: slice, nextCursor: start + limit < items.length ? String(start + limit) : null }
    }
    return [
      http.get('*/api/v1/audit/operations', ({ request }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        const url = new URL(request.url)
        this.requests.push(`GET /audit/operations${url.search}`)
        const ownOnly = !can('audit.read')
        const userId = ownOnly ? '99999999-9999-4999-8999-999999999999' : url.searchParams.get('userId')
        const filter = (key: 'siteId' | 'entityType' | 'action', e: OperationEntry) =>
          !url.searchParams.get(key) || e[key] === url.searchParams.get(key)
        const items = (this.operations[this.activeOrganization] ?? []).filter(
          (e) =>
            (!userId || e.userId === userId) &&
            filter('siteId', e) &&
            filter('entityType', e) &&
            filter('action', e) &&
            window(e.at, url.searchParams.get('from'), url.searchParams.get('to')),
        )
        return HttpResponse.json({ ...page(items, url), ownOnly })
      }),
      http.get('*/api/v1/audit/retention', ({ request }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        if (!can('audit.read')) return forbidden()
        return HttpResponse.json({ operationDays: this.retention[this.activeOrganization] ?? 365 })
      }),
      http.put('*/api/v1/audit/retention', async ({ request }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        if (!can('audit.manage')) return forbidden()
        const body = (await request.json()) as { operationDays: number }
        if (!(body.operationDays >= 30 && body.operationDays <= 3650)) {
          return problem(400, 'Error de validación', 'validation_error', { errors: { OperationDays: ['La retención va de 30 a 3650 días.'] } })
        }
        this.retention[this.activeOrganization] = body.operationDays
        return HttpResponse.json({ operationDays: body.operationDays })
      }),
      http.get('*/api/v1/platform/system-log', ({ request }) => {
        if (!this.authorized(request)) return unauthorized()
        if (!this.platformOperator) return forbidden()
        const url = new URL(request.url)
        this.requests.push(`GET /platform/system-log${url.search}`)
        const level = url.searchParams.get('level')
        const correlationId = url.searchParams.get('correlationId')
        const items = this.systemEntries.filter(
          (e) =>
            (!level || e.level === level) &&
            (!correlationId || e.correlationId === correlationId) &&
            window(e.at, url.searchParams.get('from'), url.searchParams.get('to')),
        )
        return HttpResponse.json(page(items, url))
      }),
    ]
  }

  /** Miembros, invitaciones y roles (add-members-screen), como Identity. */
  private memberHandlers() {
    const unauthorized = () => problem(401, 'Se requiere autenticación', 'authentication_required')
    const invalid = (errors: Record<string, string[]>) => problem(400, 'Datos inválidos', 'validation_error', { errors })
    const scopeErrors = (body: { scopeType?: string | null; siteId?: string | null; spaceId?: string | null }): Record<string, string[]> | null => {
      if (body.scopeType === 'site' && !this.sites.some((s) => s.id === body.siteId && s.organizationId === this.activeOrganization)) {
        return { SiteId: ['La propiedad no existe en la organización.'] }
      }
      if (body.scopeType === 'space' && !this.spaces.some((s) => s.id === body.spaceId)) {
        return { SpaceId: ['El espacio no existe en la organización.'] }
      }
      if (!['organization', 'site', 'space'].includes(body.scopeType ?? '')) {
        return { ScopeType: ['Alcance inválido: organization, site o space.'] }
      }
      return null
    }
    const assignmentOf = (body: { role: string; scopeType: string; siteId?: string | null; spaceId?: string | null; validFrom?: string | null; validUntil?: string | null }) => ({
      id: crypto.randomUUID(),
      role: body.role,
      scopeType: body.scopeType,
      siteId: body.scopeType === 'organization' ? null : (body.siteId ?? null),
      spaceId: body.scopeType === 'space' ? (body.spaceId ?? null) : null,
      validFrom: body.validFrom ?? null,
      validUntil: body.validUntil ?? null,
    })
    const isAdministrator = (m: Member) => m.roleAssignments.some((a) => a.role === 'administrator' && a.scopeType === 'organization')
    const lastAdministrator = () =>
      problem(409, 'La organización no puede quedarse sin administrador.', 'last_administrator')

    return [
      http.get('*/api/v1/members', ({ request }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        this.requests.push('GET /members')
        return HttpResponse.json(this.membersOf(this.activeOrganization))
      }),
      http.post('*/api/v1/invitations', async ({ request }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        const body = (await request.json()) as { email: string; role: string; scopeType: string; siteId: string | null; spaceId: string | null }
        this.requests.push('POST /invitations')
        if (!/^[^@\s]+@[^@\s]+$/.test(body.email ?? '')) return invalid({ Email: ['Correo inválido.'] })
        const errors = scopeErrors(body)
        if (errors) return invalid(errors)
        const invitation = this.addInvitation(body.email.trim().toLowerCase(), { organizationId: this.activeOrganization, role: body.role })
        return HttpResponse.json(
          {
            id: crypto.randomUUID(),
            email: invitation.email,
            role: body.role,
            scopeType: body.scopeType,
            siteId: body.siteId,
            spaceId: body.spaceId,
            expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
            token: invitation.token,
          },
          { status: 201 },
        )
      }),
      http.post('*/api/v1/invitations/accept', async ({ request }) => {
        const body = (await request.json()) as { token: string | null; password: string | null }
        const invitation = this.invitations.find((i) => i.token === body.token)
        if (!invitation || invitation.used || invitation.expired) {
          return problem(400, 'La invitación no es válida o ya venció.', 'invalid_invitation')
        }
        if (this.accounts.has(invitation.email) || invitation.email === this.email) {
          if (!this.authorized(request) || invitation.email !== this.email) return unauthorized()
          const organization = [orgA, orgB].find((o) => o.id === invitation.organizationId)!
          if (!this.organizations.some((o) => o.id === organization.id)) this.organizations = [...this.organizations, organization]
          this.roles[organization.id] = (invitation.role as Role) ?? 'guard'
        } else {
          if (!body.password || body.password.length < 12) {
            return invalid({ Password: ['La contraseña debe tener al menos 12 caracteres.'] })
          }
          this.createdAccounts.push({ email: invitation.email, password: body.password })
          this.accounts.add(invitation.email)
        }
        invitation.used = true
        return HttpResponse.json({ userId: crypto.randomUUID(), organizationId: invitation.organizationId })
      }),
      http.post('*/api/v1/members/:userId/role-assignments', async ({ request, params }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        const member = this.membersOf(this.activeOrganization).find((m) => m.userId === params.userId)
        if (!member) return problem(404, 'No encontrado', 'not_found')
        const body = (await request.json()) as Parameters<typeof assignmentOf>[0]
        const errors = scopeErrors(body)
        if (errors) return invalid(errors)
        const assignment = assignmentOf(body)
        member.roleAssignments = [...member.roleAssignments, assignment]
        this.requests.push(`POST /members/${member.userId}/role-assignments`)
        return HttpResponse.json(assignment, { status: 201 })
      }),
      http.delete('*/api/v1/members/:userId/role-assignments/:assignmentId', ({ request, params }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        const members = this.membersOf(this.activeOrganization)
        const member = members.find((m) => m.userId === params.userId)
        const assignment = member?.roleAssignments.find((a) => a.id === params.assignmentId)
        if (!member || !assignment) return problem(404, 'No encontrado', 'not_found')
        if (assignment.role === 'administrator' && assignment.scopeType === 'organization' && members.filter(isAdministrator).length === 1) {
          return lastAdministrator()
        }
        member.roleAssignments = member.roleAssignments.filter((a) => a.id !== assignment.id)
        return new HttpResponse(null, { status: 204 })
      }),
      http.delete('*/api/v1/members/:userId', ({ request, params }) => {
        if (!this.authorized(request) || !this.activeOrganization) return unauthorized()
        const members = this.membersOf(this.activeOrganization)
        const member = members.find((m) => m.userId === params.userId)
        if (!member) return problem(404, 'No encontrado', 'not_found')
        if (isAdministrator(member) && members.filter(isAdministrator).length === 1) return lastAdministrator()
        this.members[this.activeOrganization] = members.filter((m) => m.userId !== member.userId)
        return new HttpResponse(null, { status: 204 })
      }),
    ]
  }

  /** Reservas de espacios comunes (add-common-space-reservations). */
  private reservationHandlers() {
    const notFound = () => problem(404, 'No encontrado', 'not_found')
    const find = (id: unknown) => this.reservations.find((r) => r.id === id)
    const decide = (reservation: Reservation, status: string, note: string | null = null) =>
      Object.assign(reservation, { status, decidedBy: 'user-admin', decidedAt: new Date().toISOString(), decisionNote: note })
    const change = (path: string, run: (reservation: Reservation, body: Record<string, unknown>) => Response | null) =>
      http.post(`*/api/v1/reservations/:id/${path}`, async ({ request, params }) => {
        const reservation = find(params.id)
        const denied = this.guard(request, reservation?.siteId)
        if (denied || !reservation) return denied ?? notFound()
        this.requests.push(`POST /reservations/${reservation.id}/${path}`)
        const body = ((await request.json().catch(() => ({}))) ?? {}) as Record<string, unknown>
        return run(reservation, body) ?? HttpResponse.json(reservation)
      })
    const stateConflict = () => problem(409, 'La reserva ya está rechazada o cancelada.', 'reservation_state')
    return [
      http.get('*/api/v1/sites/:siteId/reservations', ({ request, params }) => {
        const url = new URL(request.url)
        const spaceId = url.searchParams.get('spaceId')
        const from = url.searchParams.get('from')
        const to = url.searchParams.get('to')
        this.requests.push(`GET /sites/${params.siteId as string}/reservations${spaceId ? `?spaceId=${spaceId}` : ''}`)
        return (
          this.guard(request, params.siteId as string) ??
          HttpResponse.json(
            this.reservations
              .filter((r) => r.siteId === params.siteId && (!spaceId || r.spaceId === spaceId))
              .filter((r) => (!from || Date.parse(r.endsAt) > Date.parse(from)) && (!to || Date.parse(r.startsAt) < Date.parse(to)))
              .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
          )
        )
      }),
      http.post('*/api/v1/sites/:siteId/reservations', async ({ request, params }) => {
        const siteId = params.siteId as string
        const denied = this.guard(request, siteId)
        if (denied) return denied
        const body = (await request.json()) as {
          spaceId: string
          requestedBy: string
          unitId: string | null
          date: string
          startHour: number | null
          quantity: number
        }
        const invalid = (field: string, message: string, code = 'validation') =>
          problem(400, 'Datos inválidos', code, { errors: { [field]: [message] } })
        const space = this.spaces.find((s) => s.id === body.spaceId && s.siteId === siteId)
        if (!space?.reservationRequired) return invalid('SpaceId', 'El espacio no requiere reserva en esta propiedad.')
        const now = Date.now()
        const groups = this.groups.filter(
          (g) =>
            g.siteId === siteId &&
            g.members.some(
              (m) =>
                m.subjectId === body.requestedBy &&
                (!m.validFrom || Date.parse(m.validFrom) <= now) &&
                (!m.validUntil || now < Date.parse(m.validUntil)),
            ),
        )
        if (groups.length === 0) {
          return invalid('RequestedBy', 'La persona no integra ninguna ocupación vigente de la propiedad.', 'requester_without_unit')
        }
        const group = groups.length === 1 && !body.unitId ? groups[0] : groups.find((g) => g.id === body.unitId)
        if (!group) return invalid('UnitId', 'La persona integra varias ocupaciones: hay que elegir una de ellas.', 'unit_required')
        const rules = rulesOf(space)
        if (body.quantity < 1 || body.quantity > rules.max) return invalid('Quantity', `El espacio se reserva por hasta ${rules.max}.`)
        if (rules.unit === 'hours' && (body.startHour === null || !startHours(rules).includes(body.startHour) || body.quantity > maxHoursFrom(rules, body.startHour))) {
          return invalid('StartHour', 'La reserva tiene que entrar en el horario del espacio.')
        }
        const timeZone = this.sites.find((s) => s.id === siteId)?.timeZone ?? 'America/Argentina/Cordoba'
        const slot = slotOf(rules, body.date, body.startHour, body.quantity, timeZone)
        if (Date.parse(slot.startsAt) < now) return invalid('Date', 'La reserva no puede empezar en el pasado.')
        this.requests.push(`POST /sites/${siteId}/reservations`)
        return HttpResponse.json(this.addReservation(group, space, slot.startsAt, slot.endsAt, { requestedBy: body.requestedBy }), { status: 201 })
      }),
      change('approval', (r) => {
        if (r.status !== 'pending') return stateConflict()
        const overlaps = this.reservations.some(
          (o) => o.id !== r.id && o.spaceId === r.spaceId && o.status === 'approved' && Date.parse(o.startsAt) < Date.parse(r.endsAt) && Date.parse(r.startsAt) < Date.parse(o.endsAt),
        )
        if (overlaps) return problem(409, 'Se pisa con otra reserva aprobada del mismo espacio.', 'reservation_overlap')
        decide(r, 'approved')
        return null
      }),
      change('rejection', (r, body) => {
        if (r.status !== 'pending') return stateConflict()
        decide(r, 'rejected', (body.note as string | null | undefined) ?? null)
        return null
      }),
      change('cancellation', (r) => {
        if (r.status !== 'pending' && r.status !== 'approved') return stateConflict()
        decide(r, 'cancelled')
        return null
      }),
      change('guests', (r, body) => {
        const subjectId = body.subjectId as string
        if (r.guestSubjectIds.includes(subjectId)) return problem(409, 'La persona ya está autorizada en la reserva.', 'reservation_guest_conflict')
        r.guestSubjectIds = [...r.guestSubjectIds, subjectId]
        return null
      }),
      http.delete('*/api/v1/reservations/:id/guests/:subjectId', ({ request, params }) => {
        const reservation = find(params.id)
        const denied = this.guard(request, reservation?.siteId)
        if (denied || !reservation) return denied ?? notFound()
        reservation.guestSubjectIds = reservation.guestSubjectIds.filter((s) => s !== params.subjectId)
        return HttpResponse.json(reservation)
      }),
    ]
  }

  /** Grupos (add-occupancy-model). */
  private groupHandlers() {
    const notFound = () => problem(404, 'No encontrado', 'not_found')
    const find = (id: unknown) => this.groups.find((g) => g.id === id)
    return [
      http.get('*/api/v1/sites/:siteId/groups', ({ request, params }) => {
        this.requests.push(`GET /sites/${params.siteId as string}/groups`)
        return this.guard(request, params.siteId as string) ?? HttpResponse.json(this.groups.filter((g) => g.siteId === params.siteId))
      }),
      http.post('*/api/v1/sites/:siteId/groups', async ({ request, params }) => {
        const denied = this.guard(request, params.siteId as string)
        if (denied) return denied
        const body = (await request.json()) as { holderSubjectId: string; spaceId: string }
        const invalid = this.unoccupiable(params.siteId as string, body.spaceId)
        if (invalid) return invalid
        const holder = this.subjects.find((s) => s.id === body.holderSubjectId)!
        this.requests.push(`POST /sites/${params.siteId as string}/groups`)
        return HttpResponse.json(this.addGroup(params.siteId as string, holder, { id: body.spaceId }), { status: 201 })
      }),
      http.get('*/api/v1/groups/:id/grants', ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const members = new Set(group.members.map((m) => m.subjectId))
        return HttpResponse.json(this.grants.filter((g) => members.has(g.subjectId)).map((grant) => ({ subjectId: grant.subjectId, grant })))
      }),
      http.post('*/api/v1/groups/:id/members', async ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const body = (await request.json()) as { subjectId: string; role: 'member' | 'co_holder' | null }
        if (body.role === 'co_holder' && group.members.some((m) => m.role === 'co_holder')) {
          return problem(409, 'El grupo ya tiene co-titular.', 'co_holder_taken')
        }
        this.addMember(group, this.subjects.find((s) => s.id === body.subjectId)!, body.role ?? 'member')
        return HttpResponse.json(group)
      }),
      http.put('*/api/v1/groups/:id/members/:membershipId/role', async ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const body = (await request.json()) as { role: 'member' | 'co_holder' }
        const member = group.members.find((m) => m.id === params.membershipId)!
        if (body.role === 'co_holder' && group.members.some((m) => m.role === 'co_holder' && m.id !== member.id)) {
          return problem(409, 'El grupo ya tiene co-titular.', 'co_holder_taken')
        }
        member.role = body.role
        return HttpResponse.json(group)
      }),
      http.put('*/api/v1/groups/:id/holder', ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const target = group.members.find((m) => m.id === new URL(request.url).searchParams.get('membershipId'))!
        group.members.find((m) => m.role === 'holder')!.role = 'member'
        target.role = 'holder'
        group.holderSubjectId = target.subjectId
        return HttpResponse.json(group)
      }),
      http.delete('*/api/v1/groups/:id/members/:membershipId', ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const member = group.members.find((m) => m.id === params.membershipId)!
        if (member.role === 'holder') return problem(409, 'Pasá la titularidad antes de quitar al titular.', 'holder_required')
        group.members = group.members.filter((m) => m.id !== member.id)
        this.syncGroupGrants(group)
        return HttpResponse.json(group)
      }),
      http.post('*/api/v1/groups/:id/occupancies', async ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const body = (await request.json()) as { spaceId: string }
        const invalid = this.unoccupiable(group.siteId, body.spaceId)
        if (invalid) return invalid
        this.occupy(group, { id: body.spaceId })
        return HttpResponse.json(group)
      }),
      http.delete('*/api/v1/groups/:id/occupancies/:occupancyId', ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        if (group.occupancies.length === 1) {
          // El último espacio se lleva la ocupación (D-47), salvo que tenga reservas.
          if (this.reservations.some((r) => r.unitId === group.id)) {
            return problem(409, 'La ocupación tiene reservas: no se le puede quitar su último espacio.', 'unit_in_use')
          }
          group.occupancies = []
          group.members = []
          this.syncGroupGrants(group)
          this.groups = this.groups.filter((g) => g.id !== group.id)
          return new HttpResponse(null, { status: 204 })
        }
        group.occupancies = group.occupancies.filter((o) => o.id !== params.occupancyId)
        this.syncGroupGrants(group)
        return HttpResponse.json(group)
      }),
      http.post('*/api/v1/groups/:id/delegations', async ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const body = (await request.json()) as { subjectId: string; grantedBy: string; validUntil: string | null }
        group.delegations.push({
          id: crypto.randomUUID(),
          subjectId: body.subjectId,
          grantedBy: body.grantedBy,
          validFrom: null,
          validUntil: body.validUntil,
          revokedAt: null,
          inForce: true,
        })
        return HttpResponse.json(group)
      }),
      http.delete('*/api/v1/groups/:id/delegations/:delegationId', ({ request, params }) => {
        const group = find(params.id)
        const denied = this.guard(request, group?.siteId)
        if (denied || !group) return denied ?? notFound()
        const delegation = group.delegations.find((d) => d.id === params.delegationId)!
        Object.assign(delegation, { revokedAt: new Date().toISOString(), inForce: false })
        return HttpResponse.json(group)
      }),
      http.get('*/api/v1/subjects/:subjectId/groups', ({ request, params }) => {
        const subject = this.subjects.find((s) => s.id === params.subjectId)
        const denied = this.guard(request, subject?.siteId)
        if (denied || !subject) return denied ?? notFound()
        return HttpResponse.json(
          this.groups
            .filter((g) => g.members.some((m) => m.subjectId === subject.id))
            .map((g) => ({
              unitId: g.id,
              role: g.members.find((m) => m.subjectId === subject.id)!.role,
              holderSubjectId: g.holderSubjectId,
              spaceIds: g.occupancies.map((o) => o.spaceId),
            })),
        )
      }),
    ]
  }

  /** Un espacio que una ocupación no puede ocupar: de otra propiedad, común o la raíz (D-47). */
  private unoccupiable(siteId: string, spaceId: string) {
    const space = this.spaces.find((s) => s.id === spaceId && s.siteId === siteId)
    if (!space) return problem(400, 'Datos inválidos', 'validation_error', { errors: { SpaceId: ['El espacio no existe en la propiedad.'] } })
    if (space.isCommon) return problem(400, 'Datos inválidos', 'validation_error', { errors: { SpaceId: ['Un espacio común no se ocupa.'] } })
    if (space.parentId === null) return problem(400, 'Datos inválidos', 'validation_error', { errors: { SpaceId: ['La raíz de la propiedad no se ocupa.'] } })
    return null
  }

  private guard(request: Request, siteId: string | undefined) {
    if (!this.authorized(request)) {
      return problem(401, 'Se requiere autenticación', 'authentication_required')
    }

    const site = this.sites.find((s) => s.id === siteId && s.organizationId === this.activeOrganization)
    return site ? null : problem(404, 'No encontrado', 'not_found')
  }

  private invalidCategory(body: { name: string; weight: number }, except?: string) {
    const errors: Record<string, string[]> = {}
    if (!body.name?.trim()) errors.Name = ['El nombre es obligatorio.']
    if (!Number.isInteger(body.weight) || body.weight < 1 || body.weight > 99) errors.Weight = ['El peso va de 1 a 99.']
    if (Object.keys(errors).length > 0) {
      return problem(400, 'Datos inválidos', 'validation', { errors })
    }

    const wanted = body.name.trim().toLowerCase()
    return this.categories.some((c) => c.id !== except && c.name.toLowerCase() === wanted)
      ? problem(409, 'Ya existe una categoría con ese nombre.', 'space_category_name_conflict')
      : null
  }

  private siblingNamed(siteId: string, parentId: string | null, name: string, except?: string) {
    const wanted = name.trim().toLowerCase()
    return this.spaces.some((s) => s.siteId === siteId && s.parentId === parentId && s.id !== except && s.name.toLowerCase() === wanted)
  }

  private invalidAccessPoint(siteId: string, body: AccessPointBody, except?: string) {
    const errors: Record<string, string[]> = {}
    if (!body.name?.trim()) errors.Name = ['El nombre es obligatorio.']
    if (!body.failMode) errors.FailMode = ['Elegí qué hace la puerta sin energía.']
    if (!this.spaces.some((s) => s.id === body.toSpaceId && s.siteId === siteId)) errors.ToSpaceId = ['Elegí a qué espacio da.']
    if (body.categoryId != null && !this.categories.some((c) => c.id === body.categoryId)) errors.CategoryId = ['La categoría no existe en la organización.']
    if (positionOutOfRange(body.position)) errors.Position = ['La posición va de 1 a 99.']
    if (Object.keys(errors).length > 0) {
      return problem(400, 'Datos inválidos', 'validation', { errors })
    }

    const wanted = body.name.trim().toLowerCase()
    if (this.accessPoints.some((a) => a.siteId === siteId && a.id !== except && a.name.toLowerCase() === wanted)) {
      return problem(409, 'Ya hay una puerta con ese nombre en la propiedad.', 'access_point_name_taken')
    }

    return null
  }

  addSpace(siteId: string, name: string, type: string, parent: Space | null = null, isCommon = false): Space {
    const space: Space = {
      id: crypto.randomUUID(),
      siteId,
      parentId: parent?.id ?? null,
      type,
      name,
      isCommon,
      ...noReservation,
      depth: parent ? parent.depth + 1 : 0,
      ancestorIds: parent ? [...parent.ancestorIds, parent.id] : [],
      weight: 0,
      categoryId: parent ? this.categoryOf(type) : null,
      position: null,
    }
    this.spaces.push(space)
    return space
  }

  /** Identificador de la categoría por omisión de un tipo (D-50). */
  categoryOf(type: string): string {
    const key = apiDefaultCategoryKeys[type] ?? 'sector'
    return this.categories.find((c) => c.defaultKey === key)!.id
  }

  /** El elemento con el peso de su categoría, como lo calcula la API; la raíz pesa 0. */
  weighed<T extends { categoryId?: string | null; weight: number }>(item: T): T {
    const weight = item.categoryId ? (this.categories.find((c) => c.id === item.categoryId)?.weight ?? 100) : 0
    item.weight = weight
    return { ...item }
  }

  private invalidOrder(categoryId: string | null | undefined, position: number | null | undefined) {
    const errors: Record<string, string[]> = {}
    if (categoryId != null && !this.categories.some((c) => c.id === categoryId)) errors.CategoryId = ['La categoría no existe en la organización.']
    if (positionOutOfRange(position)) errors.Position = ['La posición va de 1 a 99.']
    return Object.keys(errors).length > 0 ? problem(400, 'Datos inválidos', 'validation', { errors }) : null
  }

  addAccessPoint(name: string, to: Space, from: Space | null = null, type = 'door', failMode = 'fail_secure'): AccessPoint {
    const point: AccessPoint = {
      id: crypto.randomUUID(),
      siteId: to.siteId,
      name,
      type,
      toSpaceId: to.id,
      fromSpaceId: from?.id ?? null,
      failMode,
      categoryId: this.categoryOf(type),
      position: null,
      weight: 0,
    }
    this.weighed(point)
    this.accessPoints.push(point)
    return point
  }

  addSite(name: string, organizationId = orgA.id): Site {
    const site: Site = {
      id: crypto.randomUUID(),
      organizationId,
      name,
      type: 'building',
      timeZone: 'America/Argentina/Cordoba',
      configuration: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    this.sites.push(site)
    return site
  }
}
