import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA, orgB, type Role } from './fakeApi'
import { location, renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

/** Torre Norte con un piso, una guardia de la propiedad y un empleado del piso. */
function organization() {
  const site = fake.addSite('Torre Norte')
  const root = fake.addSpace(site.id, 'Torre Norte', 'site')
  const floor = fake.addSpace(site.id, 'Piso 5', 'floor', root)
  const guard = fake.addOrganizationMember(orgA.id, 'guardia@nexgate.test', 'guard', { scopeType: 'site', siteId: site.id })
  const employee = fake.addOrganizationMember(orgA.id, 'empleado@nexgate.test', 'employee', { scopeType: 'space', spaceId: floor.id })
  return { site, root, floor, guard, employee }
}

async function openMember(user: ReturnType<typeof renderApp>['user'], email: string) {
  const list = await screen.findByRole('list', { name: 'Miembros de la organización' })
  await user.click(within(list).getByRole('button', { name: new RegExp(email) }))
  return screen.findByRole('list', { name: `Roles de ${email}` })
}

describe('Miembros de la organización', () => {
  it('lista los miembros con sus roles y el alcance en palabras', async () => {
    signedInAs('administrator')
    const { guard } = organization()
    const { user } = renderApp('/miembros')

    const list = await screen.findByRole('list', { name: 'Miembros de la organización' })
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'admin@nexgate.testAdministrador',
      'empleado@nexgate.testEmpleado',
      'guardia@nexgate.testGuardia',
    ])

    const roles = await openMember(user, 'guardia@nexgate.test')
    expect(roles).toHaveTextContent('Guardia')
    expect(roles).toHaveTextContent('Propiedad Torre Norte')
    expect(location.current).toBe(`/miembros?miembro=${guard.userId}`)
  })

  it('un rol con alcance de espacio muestra la propiedad y el camino', async () => {
    signedInAs('administrator')
    organization()
    const { user } = renderApp('/miembros')

    const roles = await openMember(user, 'empleado@nexgate.test')
    expect(await within(roles).findByText('Espacio Torre Norte › Piso 5')).toBeInTheDocument()
  })

  it('filtra por correo', async () => {
    signedInAs('administrator')
    organization()
    const { user } = renderApp('/miembros')

    await user.type(await screen.findByLabelText('Buscar un miembro'), 'guard')
    const list = screen.getByRole('list', { name: 'Miembros de la organización' })
    expect(within(list).getAllByRole('button')).toHaveLength(1)
    expect(list).toHaveTextContent('guardia@nexgate.test')
  })

  it('al cambiar de organización muestra solo los miembros de la nueva', async () => {
    signedInAs('administrator')
    organization()
    fake.organizations = [orgA, orgB]
    fake.addOrganizationMember(orgB.id, 'lomas@nexgate.test')
    const { user } = renderApp('/miembros')

    expect(await screen.findByText('guardia@nexgate.test')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Menú de la cuenta' }))
    await user.click(await screen.findByRole('menuitem', { name: orgB.name }))

    expect(await screen.findByText('lomas@nexgate.test')).toBeInTheDocument()
    expect(screen.queryByText('guardia@nexgate.test')).not.toBeInTheDocument()
  })

  it('sin permiso para gestionar se ve la lista sin acciones', async () => {
    signedInAs('guard')
    fake.permissionsOverride = [{ name: 'members.read', organization: true, siteIds: [], spaces: [] }]
    organization()
    const { user } = renderApp('/miembros')

    await openMember(user, 'guardia@nexgate.test')
    expect(screen.queryByRole('button', { name: 'Invitar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Asignar rol' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Revocar/ })).not.toBeInTheDocument()
  })
})

describe('Invitaciones', () => {
  it('invita a un guardia de una propiedad y muestra el enlace una sola vez', async () => {
    signedInAs('administrator')
    const { site } = organization()
    const { user } = renderApp('/miembros')

    await user.click(await screen.findByRole('button', { name: 'Invitar' }))
    const form = screen.getByRole('form', { name: 'Invitar a una persona' })
    await user.type(within(form).getByLabelText('Correo electrónico'), 'nueva@nexgate.test')
    await user.selectOptions(within(form).getByLabelText('Rol'), 'guard')
    await user.selectOptions(within(form).getByLabelText('Alcance'), 'site')
    await user.selectOptions(within(form).getByLabelText('Propiedad'), site.id)
    await user.click(within(form).getByRole('button', { name: 'Crear invitación' }))

    const dialog = await screen.findByRole('dialog', { name: 'Invitación creada' })
    const token = fake.invitations.at(-1)!.token
    expect(dialog).toHaveTextContent('nueva@nexgate.test, como Guardia · Propiedad Torre Norte')
    expect(within(dialog).getByLabelText('Enlace de la invitación')).toHaveTextContent(`/invitacion#token=${token}`)
    expect(dialog).toHaveTextContent('Vence el')
    expect(dialog).toHaveTextContent('no se vuelve a mostrar')
    expect(within(dialog).getByRole('button', { name: 'Copiar enlace' })).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Listo' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(document.body.textContent).not.toContain(token)
    expect(location.current).toBe('/miembros')
    expect(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).not.toContain(token)
  })

  it('con alcance de espacio pide la propiedad y ofrece sus espacios por camino', async () => {
    signedInAs('administrator')
    const { site, floor } = organization()
    const { user } = renderApp('/miembros')

    await user.click(await screen.findByRole('button', { name: 'Invitar' }))
    const form = screen.getByRole('form', { name: 'Invitar a una persona' })
    await user.selectOptions(within(form).getByLabelText('Alcance'), 'space')
    expect(within(form).getByLabelText('Espacio')).toBeDisabled()
    await user.selectOptions(within(form).getByLabelText('Propiedad'), site.id)

    const spaces = within(form).getByLabelText('Espacio')
    await waitFor(() => expect(within(spaces).getAllByRole('option').map((o) => o.textContent)).toEqual(['Elegí un espacio', 'Torre Norte', 'Piso 5']))
    await user.type(within(form).getByLabelText('Correo electrónico'), 'piso@nexgate.test')
    await user.selectOptions(within(form).getByLabelText('Rol'), 'employee')
    await user.selectOptions(spaces, floor.id)
    await user.click(within(form).getByRole('button', { name: 'Crear invitación' }))

    expect(await screen.findByRole('dialog', { name: 'Invitación creada' })).toHaveTextContent('Empleado · Espacio Torre Norte › Piso 5')
  })

  it('marca el correo inválido y lo que falta sin enviar nada', async () => {
    signedInAs('administrator')
    organization()
    const { user } = renderApp('/miembros')

    await user.click(await screen.findByRole('button', { name: 'Invitar' }))
    const form = screen.getByRole('form', { name: 'Invitar a una persona' })
    await user.type(within(form).getByLabelText('Correo electrónico'), 'sin-arroba')
    await user.selectOptions(within(form).getByLabelText('Alcance'), 'site')
    await user.click(within(form).getByRole('button', { name: 'Crear invitación' }))

    expect(within(form).getByText('Ingresá un correo válido.')).toBeInTheDocument()
    expect(within(form).getAllByText('Este dato es obligatorio.')).toHaveLength(2)
    expect(fake.requests).not.toContain('POST /invitations')
  })

  it('muestra el error del servidor junto a su campo', async () => {
    signedInAs('administrator')
    const { site } = organization()
    const { user } = renderApp('/miembros')

    await user.click(await screen.findByRole('button', { name: 'Invitar' }))
    const form = screen.getByRole('form', { name: 'Invitar a una persona' })
    await user.type(within(form).getByLabelText('Correo electrónico'), 'nueva@nexgate.test')
    await user.selectOptions(within(form).getByLabelText('Rol'), 'guard')
    await user.selectOptions(within(form).getByLabelText('Alcance'), 'site')
    await user.selectOptions(within(form).getByLabelText('Propiedad'), site.id)
    fake.sites = fake.sites.filter((s) => s.id !== site.id)
    await user.click(within(form).getByRole('button', { name: 'Crear invitación' }))

    expect(await within(form).findByText('La propiedad no existe en la organización.')).toBeInTheDocument()
  })
})

describe('Roles y baja', () => {
  it('asigna un rol con vigencia sin recargar', async () => {
    signedInAs('administrator')
    const { site, guard } = organization()
    const { user } = renderApp('/miembros')

    await openMember(user, 'guardia@nexgate.test')
    await user.click(screen.getByRole('button', { name: 'Asignar rol' }))
    const form = screen.getByRole('form', { name: 'Asignar un rol' })
    await user.selectOptions(within(form).getByLabelText('Rol'), 'employee')
    await user.selectOptions(within(form).getByLabelText('Alcance'), 'site')
    await user.selectOptions(within(form).getByLabelText('Propiedad'), site.id)
    await user.type(within(form).getByLabelText('Hasta (opcional)'), '2030-03-31T18:00')
    await user.click(within(form).getByRole('button', { name: 'Asignar rol' }))

    const roles = await screen.findByRole('list', { name: 'Roles de guardia@nexgate.test' })
    await waitFor(() => expect(within(roles).getAllByRole('listitem')).toHaveLength(2))
    expect(roles).toHaveTextContent('Empleado')
    expect(roles).toHaveTextContent(/Hasta el 31\/3\/30/)
    expect(fake.members[orgA.id]!.find((m) => m.userId === guard.userId)!.roleAssignments[1]).toMatchObject({
      role: 'employee',
      scopeType: 'site',
      siteId: site.id,
      validUntil: new Date('2030-03-31T18:00').toISOString(),
    })
  })

  it('revoca un rol con confirmación', async () => {
    signedInAs('administrator')
    organization()
    const { user } = renderApp('/miembros')

    const roles = await openMember(user, 'guardia@nexgate.test')
    await user.click(within(roles).getByRole('button', { name: 'Revocar Guardia · Propiedad Torre Norte' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Revocar el rol?' })
    await user.click(within(dialog).getByRole('button', { name: 'Revocar rol' }))

    expect(await screen.findAllByText('Sin roles')).not.toHaveLength(0)
  })

  it('da de baja a un miembro con confirmación', async () => {
    signedInAs('administrator')
    organization()
    const { user } = renderApp('/miembros')

    await openMember(user, 'guardia@nexgate.test')
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Dar de baja a guardia@nexgate.test?' })
    expect(dialog).toHaveTextContent('Su cuenta sigue existiendo')
    await user.click(within(dialog).getByRole('button', { name: 'Dar de baja' }))

    await waitFor(() => expect(screen.queryByText('guardia@nexgate.test')).not.toBeInTheDocument())
    expect(screen.getByText('Elegí un miembro')).toBeInTheDocument()
  })

  it('no deja a la organización sin administrador', async () => {
    signedInAs('administrator')
    organization()
    const { user } = renderApp('/miembros')

    const roles = await openMember(user, 'admin@nexgate.test')
    expect(screen.getByText('Es el único administrador de la organización.')).toBeInTheDocument()
    await user.click(within(roles).getByRole('button', { name: 'Revocar Administrador · Toda la organización' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Revocar el rol?' })
    await user.click(within(dialog).getByRole('button', { name: 'Revocar rol' }))

    expect(await within(dialog).findByText('La organización no puede quedarse sin administrador.')).toBeInTheDocument()
    expect(roles).toHaveTextContent('Administrador')
  })
})
