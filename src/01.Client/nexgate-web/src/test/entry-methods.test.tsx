import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA, personRecord, type Role } from './fakeApi'
import { location, renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

/** Propiedad con portón, una persona con su documento automático, un PIN y permiso en el portón. */
function property() {
  const site = fake.addSite('Torre Norte')
  const root = fake.addSpace(site.id, 'Torre Norte', 'site')
  const gate = fake.addAccessPoint('Portón principal', root, null, 'gate')
  const owner = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'Gómez', firstNames: 'Laura', documentNumber: '30123456' }))
  const document = fake.addDocument(owner.id, '30123456')
  fake.addCredential(owner.id, 'pin', '4321')
  fake.addGrant(owner, root)
  return { site, gate, owner, document }
}

const methods = () => screen.findByRole('list', { name: 'Métodos de ingreso de Gómez, Laura' })

describe('Métodos de ingreso (D-40)', () => {
  it('el documento aparece primero, automático y abreviado, y no se edita ni se elimina', async () => {
    signedInAs('administrator')
    const { site, owner } = property()
    renderApp(`/propiedades/${site.id}/permisos?sujeto=${owner.id}`)

    const list = await methods()
    const [first] = within(list).getAllByRole('listitem')
    expect(first).toHaveTextContent('Documento')
    expect(first).toHaveTextContent('Automático')
    expect(first).toHaveTextContent('DNI ···456')
    expect(within(first!).queryByRole('button', { name: /Eliminar|Cambiar la vigencia/ })).not.toBeInTheDocument()
    expect(within(first!).getByRole('button', { name: 'Suspender Documento' })).toBeInTheDocument()
  })

  it('suspender pide confirmación, lo marca y ofrece habilitarlo de nuevo', async () => {
    signedInAs('administrator')
    const { site, owner, document } = property()
    const { user } = renderApp(`/propiedades/${site.id}/permisos?sujeto=${owner.id}`)

    await user.click(within(await methods()).getByRole('button', { name: 'Suspender Documento' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Suspender el documento?' })
    await user.click(within(dialog).getByRole('button', { name: 'Suspender' }))

    expect(await within(await methods()).findByText('Suspendido')).toBeInTheDocument()
    expect(fake.credentials.find((c) => c.id === document.id)?.suspended).toBe(true)
    await user.click(within(await methods()).getByRole('button', { name: 'Habilitar Documento' }))
    await waitFor(() => expect(fake.credentials.find((c) => c.id === document.id)?.suspended).toBe(false))
  })

  it('el alta manual ofrece tarjeta, llavero y PIN, pero no el documento', async () => {
    signedInAs('administrator')
    const { site, owner } = property()
    const { user } = renderApp(`/propiedades/${site.id}/permisos?sujeto=${owner.id}`)

    const section = (await screen.findByRole('heading', { name: 'Métodos de ingreso' })).closest('section')!
    await user.click(within(section).getByRole('button', { name: 'Agregar' }))
    const form = screen.getByRole('form', { name: 'Nuevo método de ingreso' })
    const options = within(within(form).getByLabelText('Tipo')).getAllByRole('option').map((o) => o.textContent)

    expect(options).toEqual(['Tarjeta', 'Llavero o tag', 'PIN'])
  })

  it('un documento tipeado sin PIN no pasaría y dice que falta el PIN; con el PIN pasaría, y nada queda guardado', async () => {
    signedInAs('administrator')
    const { site, gate } = property()
    const { user } = renderApp(`/propiedades/${site.id}/permisos?vista=probar`)

    const simulation = await screen.findByRole('form', { name: 'Probar acceso' })
    await waitFor(() => expect(within(simulation).getAllByRole('option').length).toBeGreaterThan(2))
    await user.selectOptions(within(simulation).getByLabelText('Puerta'), gate.id)
    await user.selectOptions(within(simulation).getByLabelText('Método'), 'document_typed')
    await user.type(within(simulation).getByLabelText('Número de DNI'), '30.123.456')
    await user.click(within(simulation).getByRole('button', { name: 'Probar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Un documento tipeado necesita además el PIN de la persona.')

    await user.click(within(simulation).getByRole('button', { name: 'Probar otra' }))
    await user.type(within(simulation).getByLabelText('Número de DNI'), '30123456')
    await user.type(within(simulation).getByLabelText('PIN de la persona'), '4321')
    await user.click(within(simulation).getByRole('button', { name: 'Probar' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Pasaría'))
    expect(fake.simulationBodies.at(-1)).toMatchObject({ credentialType: 'document', presentation: 'typed' })
    expect(within(simulation).getByLabelText('Número de DNI')).toHaveValue('')
    expect(within(simulation).getByLabelText('PIN de la persona')).toHaveValue('')
    expect(location.current).not.toContain('30123456')
    expect(location.current).not.toContain('4321')
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('4321')
  })

  it('un documento escaneado pasaría solo', async () => {
    signedInAs('administrator')
    const { site, gate } = property()
    const { user } = renderApp(`/propiedades/${site.id}/permisos?vista=probar`)

    const simulation = await screen.findByRole('form', { name: 'Probar acceso' })
    await waitFor(() => expect(within(simulation).getAllByRole('option').length).toBeGreaterThan(2))
    await user.selectOptions(within(simulation).getByLabelText('Puerta'), gate.id)
    await user.selectOptions(within(simulation).getByLabelText('Método'), 'document_scanned')
    await user.type(within(simulation).getByLabelText('Número de DNI'), '30123456')
    await user.click(within(simulation).getByRole('button', { name: 'Probar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Pasaría')
    expect(within(simulation).queryByLabelText('PIN de la persona')).not.toBeInTheDocument()
  })
})
