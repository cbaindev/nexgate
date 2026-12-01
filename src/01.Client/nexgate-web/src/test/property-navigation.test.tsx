import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA, type Role } from './fakeApi'
import { location, renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

/** Una propiedad con su raíz y una torre. */
function property(name: string) {
  const site = fake.addSite(name)
  const root = fake.addSpace(site.id, name, 'site')
  fake.addSpace(site.id, 'Torre A', 'building', root)
  return { site, root }
}

const sidebar = () => screen.getAllByRole('navigation', { name: 'Navegación principal' })[0]!

describe('Navegación por propiedad (D-39)', () => {
  it('desde la lista se entra a la propiedad, en su primera sección, y la barra dice dónde se está', async () => {
    signedInAs('administrator')
    const { site } = property('Torre Alvear')
    const { user } = renderApp('/propiedades')

    await user.click(await screen.findByRole('link', { name: 'Torre Alvear' }))

    await waitFor(() => expect(location.current).toBe(`/propiedades/${site.id}/espacios`))
    expect(await screen.findByRole('heading', { level: 1, name: 'Espacios y puertas' })).toBeInTheDocument()
    expect(within(sidebar()).getByText('Torre Alvear')).toBeInTheDocument()
    const sections = within(within(sidebar()).getByRole('list', { name: 'Secciones de Torre Alvear' })).getAllByRole('link')
    expect(sections.map((l) => l.textContent)).toEqual(['Espacios y puertas', 'Ocupaciones', 'Reservas', 'Permisos', 'Dispositivos', 'Eventos'])
  })

  it('moverse entre secciones mantiene la propiedad sin preguntar', async () => {
    signedInAs('administrator')
    const { site } = property('Torre Alvear')
    const { user } = renderApp(`/propiedades/${site.id}/espacios`)
    await screen.findByRole('heading', { level: 1, name: 'Espacios y puertas' })

    await user.click(within(sidebar()).getByRole('link', { name: 'Eventos' }))

    await waitFor(() => expect(location.current).toBe(`/propiedades/${site.id}/eventos`))
    expect(await screen.findByText('Todavía no hay eventos en esta propiedad.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Propiedad' })).not.toBeInTheDocument()
  })

  it('cambiar de propiedad lleva a la misma sección de la otra', async () => {
    signedInAs('administrator')
    const { site: a } = property('Torre Alvear')
    const { site: b } = property('Torre Norte')
    fake.addDevice(b.id, 'Controlador del portón')
    const { user } = renderApp(`/propiedades/${a.id}/dispositivos`)
    await screen.findByRole('heading', { level: 1, name: 'Dispositivos' })

    await user.selectOptions(within(sidebar()).getByRole('combobox', { name: 'Cambiar de propiedad' }), b.id)

    await waitFor(() => expect(location.current).toBe(`/propiedades/${b.id}/dispositivos`))
    expect(await screen.findByText('Controlador del portón')).toBeInTheDocument()
  })

  it('"Todas las propiedades" vuelve a la lista', async () => {
    signedInAs('administrator')
    const { site } = property('Torre Alvear')
    const { user } = renderApp(`/propiedades/${site.id}/espacios`)
    await screen.findByRole('heading', { level: 1, name: 'Espacios y puertas' })

    await user.click(within(sidebar()).getByRole('link', { name: 'Todas las propiedades' }))

    await waitFor(() => expect(location.current).toBe('/propiedades'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Propiedades' })).toBeInTheDocument()
  })

  it('una propiedad ajena o inexistente dice que no está disponible y no pide datos de sus secciones', async () => {
    signedInAs('administrator')
    property('Torre Alvear')
    const missing = '99999999-9999-4999-8999-000000000000'
    renderApp(`/propiedades/${missing}/espacios`)

    expect(await screen.findByRole('heading', { name: 'Esta propiedad no está disponible.' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Todas las propiedades' })).toHaveAttribute('href', '/propiedades')
    expect(fake.requests.some((r) => r.includes(missing))).toBe(false)
  })

  it('una dirección vieja con ?propiedad= lleva a la sección de esa propiedad con el resto de la consulta', async () => {
    signedInAs('administrator')
    const { site, root } = property('Torre Alvear')
    renderApp(`/espacios?propiedad=${site.id}&espacio=${root.id}`)

    await waitFor(() => expect(location.current).toBe(`/propiedades/${site.id}/espacios?espacio=${root.id}`))
    expect(await screen.findByRole('heading', { level: 2, name: 'Torre Alvear' })).toBeInTheDocument()
  })

  it('una dirección vieja sin propiedad lleva a la lista', async () => {
    signedInAs('administrator')
    property('Torre Alvear')
    renderApp('/eventos')

    await waitFor(() => expect(location.current).toBe('/propiedades'))
  })

  it('el inicio muestra las propiedades para entrar a cada una', async () => {
    signedInAs('administrator')
    const { site } = property('Torre Alvear')
    property('Torre Norte')
    renderApp('/')

    const section = await screen.findByRole('region', { name: 'Propiedades' })
    const link = await within(section).findByRole('link', { name: 'Entrar a Torre Alvear' })
    expect(link).toHaveAttribute('href', `/propiedades/${site.id}`)
    expect(within(section).getByRole('link', { name: 'Entrar a Torre Norte' })).toBeInTheDocument()
  })

  it('/propiedades/{id} lleva a la primera sección que el usuario puede ver', async () => {
    signedInAs('guard')
    const { site: a } = property('Torre Alvear')
    const { site: b, root } = property('Torre Norte')
    fake.permissionsOverride = [
      { name: 'sites.read', organization: true, siteIds: [], spaces: [] },
      { name: 'spaces.read', organization: false, siteIds: [a.id], spaces: [{ siteId: b.id, spaceId: root.id }] },
      { name: 'access.read', organization: false, siteIds: [a.id], spaces: [{ siteId: b.id, spaceId: root.id }] },
      { name: 'events.read', organization: false, siteIds: [a.id], spaces: [] },
    ]
    renderApp(`/propiedades/${b.id}`)

    // En B el guardia alcanza solo un espacio: ve espacios y puertas, y no accesos, dispositivos ni eventos.
    await waitFor(() => expect(location.current).toBe(`/propiedades/${b.id}/espacios`))
    const sections = within(await within(sidebar()).findByRole('list', { name: 'Secciones de Torre Norte' })).getAllByRole('link')
    expect(sections.map((l) => l.textContent)).toEqual(['Espacios y puertas'])
    expect(fake.requests.some((r) => r.includes(`/sites/${b.id}/access-events`) || r.includes(`/sites/${b.id}/devices`))).toBe(false)
  })
})
