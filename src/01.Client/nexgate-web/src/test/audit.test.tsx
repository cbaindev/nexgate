import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA, type Role } from './fakeApi'
import { renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

const table = () => screen.findByRole('table', { name: 'Operaciones' })
const rows = async () => within(await table()).getAllByRole('row').slice(1)

describe('Registro de operaciones (D-53)', () => {
  it('el administrador filtra por un usuario y por fecha', async () => {
    signedInAs('administrator')
    const guard = fake.addOrganizationMember(orgA.id, 'guardia@nexgate.test', 'guard')
    const site = fake.addSite('Torre Norte')
    fake.addOperation({ action: 'create', entityType: 'site', entityName: 'Torre Norte', siteId: site.id })
    fake.addOperation({ action: 'update', entityType: 'access_point', entityName: 'Portón', siteId: site.id, userId: guard.userId })
    fake.addOperation({
      action: 'update',
      entityType: 'space',
      entityName: 'Viejo',
      userId: guard.userId,
      at: new Date(Date.now() - 30 * 86_400_000).toISOString(),
    })
    const { user } = renderApp('/registro-de-operaciones')

    expect(await screen.findByRole('heading', { name: 'Registro de operaciones' })).toBeInTheDocument()
    await waitFor(async () => expect(await rows()).toHaveLength(3))

    await user.selectOptions(screen.getByLabelText('Usuario'), 'guardia@nexgate.test')
    const weekAgo = new Date(Date.now() - 7 * 86_400_000)
    const day = `${weekAgo.getFullYear()}-${String(weekAgo.getMonth() + 1).padStart(2, '0')}-${String(weekAgo.getDate()).padStart(2, '0')}`
    await user.type(screen.getByLabelText('Desde'), day)

    await waitFor(async () => expect(await rows()).toHaveLength(1))
    const [row] = await rows()
    expect(row).toHaveTextContent('guardia@nexgate.test')
    expect(row).toHaveTextContent('Modificación')
    expect(row).toHaveTextContent('Portón')
    expect(row).toHaveTextContent('Puerta')
    expect(row).toHaveTextContent('Torre Norte')
    expect(row).toHaveTextContent('Hecha (200)')
    expect(fake.requests.some((r) => r.includes(`userId=${guard.userId}`) && r.includes('from='))).toBe(true)
  })

  it('el detalle muestra el nombre antes y después', async () => {
    signedInAs('administrator')
    fake.addOperation({
      action: 'update',
      entityType: 'space',
      entityName: 'Estacionamiento',
      correlationId: 'ref-cocheras',
      changes: [
        {
          entityType: 'space',
          entityId: crypto.randomUUID(),
          kind: 'update',
          entityName: 'Estacionamiento',
          fields: [{ name: 'name', before: 'Cocheras', after: 'Estacionamiento', personal: false }],
        },
      ],
    })
    const { user } = renderApp('/registro-de-operaciones')

    await user.click(await screen.findByRole('button', { name: 'Ver el detalle de Modificación: Estacionamiento' }))

    const fields = await screen.findByRole('table', { name: 'Campos cambiados de Estacionamiento' })
    const [, field] = within(fields).getAllByRole('row')
    expect(within(field!).getAllByRole('cell').map((c) => c.textContent)).toEqual(['name', 'Cocheras', 'Estacionamiento'])
    expect(screen.getByText('ref-cocheras')).toBeInTheDocument()
  })

  it('la corrección de una ficha muestra los campos sin sus valores', async () => {
    signedInAs('administrator')
    fake.addOperation({
      action: 'save',
      entityType: 'subject_person',
      changes: [
        {
          entityType: 'person',
          entityId: crypto.randomUUID(),
          kind: 'update',
          entityName: null,
          fields: [
            { name: 'lastNames', before: null, after: null, personal: true },
            { name: 'phone', before: null, after: null, personal: true },
          ],
        },
      ],
    })
    const { user } = renderApp('/registro-de-operaciones')

    await user.click(await screen.findByRole('button', { name: 'Ver el detalle de Guardado: Ficha de persona' }))

    const fields = await screen.findByRole('table', { name: 'Campos cambiados de Ficha de persona' })
    const cells = within(fields).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))
    expect(cells).toEqual([
      ['lastNames', 'Dato personal: cambió, sin mostrar el valor'],
      ['phone', 'Dato personal: cambió, sin mostrar el valor'],
    ])
  })

  it('sin audit.read se titula "Tus operaciones", lista solo las propias y no filtra por usuario', async () => {
    signedInAs('guard')
    fake.addOperation({ action: 'sign_in', entityType: 'session' })
    fake.addOperation({ action: 'create', entityType: 'site', entityName: 'De otro', userId: crypto.randomUUID() })
    renderApp('/registro-de-operaciones')

    expect(await screen.findByRole('heading', { name: 'Tus operaciones' })).toBeInTheDocument()
    await waitFor(async () => expect(await rows()).toHaveLength(1))
    expect((await rows())[0]).toHaveTextContent('Inicio de sesión')
    expect(screen.queryByLabelText('Usuario')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Retención del registro (días)')).not.toBeInTheDocument()
    expect(fake.requests).not.toContain('GET /members')
  })

  it('la sección se ofrece a todo integrante', async () => {
    signedInAs('resident')
    renderApp('/')

    const organization = await screen.findByRole('region', { name: 'Tu organización' })
    expect(within(organization).getByRole('link', { name: /Registro de operaciones/ })).toBeInTheDocument()
  })

  it('cambia la retención y marca un valor fuera de rango', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/registro-de-operaciones')

    const field = await screen.findByLabelText('Retención del registro (días)')
    expect(field).toHaveValue(365)
    await user.clear(field)
    await user.type(field, '20')
    await user.click(screen.getByRole('button', { name: 'Guardar retención' }))
    expect(await screen.findByText('La retención va de 30 a 3650 días.')).toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')

    await user.clear(field)
    await user.type(field, '730')
    await user.click(screen.getByRole('button', { name: 'Guardar retención' }))
    expect(await screen.findByText('Las operaciones se conservan 730 días y después se borran.')).toBeInTheDocument()
    expect(fake.retention[orgA.id]).toBe(730)
  })
})

describe('Log de sistema (D-53)', () => {
  const failure = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    level: 'error',
    process: 'api',
    category: 'Nexgate.Api.Rest.Middlewares.GlobalExceptionHandler',
    message: 'Excepción no controlada',
    exception: 'System.InvalidOperationException: algo falló',
    correlationId: 'ref-123',
    organizationId: orgA.id,
  }
  const warning = { ...failure, id: crypto.randomUUID(), level: 'warning', message: 'Reintento', exception: null, correlationId: 'ref-456' }

  function asOperator() {
    signedInAs('administrator')
    fake.platformOperator = true
    fake.systemEntries = [failure, warning]
  }

  const systemRows = async () =>
    within(await screen.findByRole('table', { name: 'Entradas del log de sistema' })).getAllByRole('row').slice(1)

  it('encuentra un error por su código de referencia y muestra la excepción', async () => {
    asOperator()
    const { user } = renderApp('/plataforma')

    expect(await screen.findByRole('heading', { name: 'Log de sistema' })).toBeInTheDocument()
    await waitFor(async () => expect(await systemRows()).toHaveLength(2))
    await user.type(screen.getByLabelText('Código de referencia'), 'ref-123{Enter}')

    await waitFor(async () => expect(await systemRows()).toHaveLength(1))
    await user.click(screen.getByRole('button', { name: 'Ver el detalle de Excepción no controlada' }))
    expect(await screen.findByLabelText('Excepción')).toHaveTextContent('System.InvalidOperationException: algo falló')
  })

  it('filtra por nivel', async () => {
    asOperator()
    const { user } = renderApp('/plataforma')

    await waitFor(async () => expect(await systemRows()).toHaveLength(2))
    await user.selectOptions(screen.getByLabelText('Nivel'), 'Error')

    await waitFor(async () => expect(await systemRows()).toHaveLength(1))
    expect((await systemRows())[0]).toHaveTextContent('Error')
  })

  it('sin ser operador de plataforma muestra "sin permiso" y no pide datos', async () => {
    signedInAs('administrator')
    renderApp('/plataforma')

    expect(await screen.findByText(/No tenés permiso/)).toBeInTheDocument()
    expect(fake.requests.some((r) => r.startsWith('GET /platform/system-log'))).toBe(false)
  })
})
