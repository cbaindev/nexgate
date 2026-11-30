import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA } from './fakeApi'
import { location, renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: 'administrator' | 'resident') {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

/** Tarjeta de una propiedad del listado. */
async function siteCard(name: string) {
  return (await screen.findByRole('heading', { name })).closest('li')!
}

describe('Pantalla de propiedades', () => {
  it('se llama Propiedades y la dirección vieja /sitios lleva a /propiedades con su consulta (D-37)', async () => {
    signedInAs('administrator')
    fake.addSite('Torre Alvear')
    renderApp('/sitios?origen=marcador')

    expect(await screen.findByRole('heading', { name: 'Propiedades', level: 1 })).toBeInTheDocument()
    await waitFor(() => expect(location.current).toBe('/propiedades?origen=marcador'))
  })

  it('lista las propiedades con su tipo y zona horaria', async () => {
    signedInAs('administrator')
    fake.addSite('Torre Alvear')
    renderApp('/propiedades')

    const card = await siteCard('Torre Alvear')
    expect(within(card).getByText('Edificio')).toBeInTheDocument()
    expect(within(card).getByText('America/Argentina/Cordoba')).toBeInTheDocument()
  })

  it('el administrador crea una propiedad y aparece sin recargar', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/propiedades')
    await screen.findByText('Todavía no hay propiedades.')

    await user.click(screen.getByRole('button', { name: 'Nueva propiedad' }))
    const form = screen.getByRole('form', { name: 'Nueva propiedad' })
    await user.type(within(form).getByLabelText('Nombre'), 'Edificio Mitre')
    await user.selectOptions(within(form).getByLabelText('Tipo'), 'gated_community')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    const card = await siteCard('Edificio Mitre')
    expect(within(card).getByText('Barrio cerrado')).toBeInTheDocument()
    expect(within(card).getByText('America/Argentina/Cordoba')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Nueva propiedad' })).not.toBeInTheDocument()
  })

  it('sin permiso de gestión no muestra acciones', async () => {
    signedInAs('resident')
    fake.addSite('Torre Alvear')
    renderApp('/propiedades')

    expect(await screen.findByText('Torre Alvear')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva propiedad' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument()
  })

  it('un nombre vacío se marca junto al campo, y el mensaje del servidor también', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/propiedades')
    await screen.findByText('Todavía no hay propiedades.')
    await user.click(screen.getByRole('button', { name: 'Nueva propiedad' }))
    const form = screen.getByRole('form', { name: 'Nueva propiedad' })

    await user.click(within(form).getByRole('button', { name: 'Guardar' }))
    expect(within(form).getByText('El nombre es obligatorio.')).toBeInTheDocument()

    fake.failNext = { path: '/sites:post', status: 400, body: { errors: { Name: ['Ya existe una propiedad con ese nombre.'] } } }
    await user.type(within(form).getByLabelText('Nombre'), 'Torre')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))
    expect(await within(form).findByText('Ya existe una propiedad con ese nombre.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
  })

  it('un error inesperado muestra el código de referencia', async () => {
    signedInAs('administrator')
    fake.failNext = { path: '/sites', status: 500 }
    renderApp('/propiedades')

    expect(await screen.findByText('Ocurrió un error inesperado.')).toBeInTheDocument()
    expect(screen.getByText('Código de referencia: corr-500')).toBeInTheDocument()
  })

  it('un 403 dice que no hay permiso', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/propiedades')
    await screen.findByText('Todavía no hay propiedades.')
    await user.click(screen.getByRole('button', { name: 'Nueva propiedad' }))
    const form = screen.getByRole('form', { name: 'Nueva propiedad' })
    fake.failNext = { path: '/sites:post', status: 403 }

    await user.type(within(form).getByLabelText('Nombre'), 'Torre')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await within(form).findByText('No tenés permiso para esta operación.')).toBeInTheDocument()
  })
})

describe('Eliminar una propiedad (D-38)', () => {
  it('una propiedad vacía se elimina tras confirmar; cancelar no la elimina', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Alvear')
    fake.addSpace(site.id, 'Torre Alvear', 'site')
    const { user } = renderApp('/propiedades')
    await siteCard('Torre Alvear')

    await user.click(screen.getByRole('button', { name: 'Eliminar Torre Alvear' }))
    let dialog = screen.getByRole('alertdialog', { name: '¿Eliminar Torre Alvear?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(fake.sites.some((s) => s.id === site.id)).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Eliminar Torre Alvear' }))
    dialog = screen.getByRole('alertdialog', { name: '¿Eliminar Torre Alvear?' })
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Torre Alvear' })).not.toBeInTheDocument())
    expect(fake.sites.some((s) => s.id === site.id)).toBe(false)
    expect(fake.spaces.some((s) => s.siteId === site.id)).toBe(false)
  })

  it('una propiedad con contenido no se elimina y el mensaje del servidor queda en el diálogo', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Alvear')
    const root = fake.addSpace(site.id, 'Torre Alvear', 'site')
    fake.addSpace(site.id, 'Torre A', 'building', root)
    const { user } = renderApp('/propiedades')
    await siteCard('Torre Alvear')

    await user.click(screen.getByRole('button', { name: 'Eliminar Torre Alvear' }))
    const dialog = screen.getByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }))

    expect(await within(dialog).findByText('La propiedad tiene espacios. Para eliminarla tiene que estar vacía.')).toBeInTheDocument()
    expect(fake.sites.some((s) => s.id === site.id)).toBe(true)
  })

  it('sin permiso de gestión no ofrece eliminar', async () => {
    signedInAs('resident')
    fake.addSite('Torre Alvear')
    renderApp('/propiedades')

    await siteCard('Torre Alvear')
    expect(screen.queryByRole('button', { name: /Eliminar/ })).not.toBeInTheDocument()
  })

  it('renombrar la propiedad renombra su raíz', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Alvear')
    const root = fake.addSpace(site.id, 'Torre Alvear', 'site')
    const { user } = renderApp('/propiedades')
    await siteCard('Torre Alvear')

    await user.click(screen.getByRole('button', { name: 'Editar Torre Alvear' }))
    const form = screen.getByRole('form', { name: 'Editar propiedad' })
    await user.clear(within(form).getByLabelText('Nombre'))
    await user.type(within(form).getByLabelText('Nombre'), 'Torre Alvear II')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await screen.findByRole('heading', { name: 'Torre Alvear II' })
    expect(fake.spaces.find((s) => s.id === root.id)?.name).toBe('Torre Alvear II')
  })
})

describe('Estados de carga y vacíos', () => {
  it('mientras llega el listado muestra esqueletos y anuncia la carga', async () => {
    signedInAs('administrator')
    fake.addSite('Torre Alvear')
    let release!: () => void
    fake.sitesGate = new Promise((resolve) => (release = resolve))
    renderApp('/propiedades')

    expect(await screen.findAllByTestId('site-skeleton')).toHaveLength(3)
    expect(screen.getByRole('status')).toHaveTextContent('Cargando…')
    expect(screen.getByRole('status').closest('[aria-busy="true"]')).not.toBeNull()

    release()
    expect(await screen.findByText('Torre Alvear')).toBeInTheDocument()
    expect(screen.queryByTestId('site-skeleton')).not.toBeInTheDocument()
  })

  it('sin propiedades, el administrador ve el estado vacío con la acción de crear la primera', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/propiedades')

    expect(await screen.findByRole('heading', { name: 'Todavía no hay propiedades.' })).toBeInTheDocument()
    expect(screen.getByText(/Una propiedad es un edificio/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crear la primera propiedad' }))
    expect(screen.getByRole('form', { name: 'Nueva propiedad' })).toBeInTheDocument()
  })

  it('sin permiso de gestión, el estado vacío no ofrece crear', async () => {
    signedInAs('resident')
    renderApp('/propiedades')

    expect(await screen.findByRole('heading', { name: 'Todavía no hay propiedades.' })).toBeInTheDocument()
    expect(screen.getByText('Cuando tengas acceso a una propiedad, la vas a ver acá.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Crear la primera propiedad' })).not.toBeInTheDocument()
  })
})

describe('Formulario en el panel lateral', () => {
  it('se cierra con Escape sin guardar y edita una propiedad existente', async () => {
    signedInAs('administrator')
    fake.addSite('Torre Alvear')
    const { user } = renderApp('/propiedades')
    await siteCard('Torre Alvear')

    await user.click(screen.getByRole('button', { name: 'Nueva propiedad' }))
    expect(screen.getByRole('dialog', { name: 'Nueva propiedad' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Editar Torre Alvear' }))
    const form = screen.getByRole('form', { name: 'Editar propiedad' })
    expect(within(form).getByLabelText('Nombre')).toHaveValue('Torre Alvear')
    await user.clear(within(form).getByLabelText('Nombre'))
    await user.type(within(form).getByLabelText('Nombre'), 'Torre Alvear II')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('heading', { name: 'Torre Alvear II' })).toBeInTheDocument()
  })
})
