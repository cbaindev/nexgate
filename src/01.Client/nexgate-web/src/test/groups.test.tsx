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

/**
 * Torre Norte con el 5B, la cochera 12 y la pileta; la ocupación de Laura García (con Pedro) en el 5B, y un permiso
 * manual de Pedro a la pileta.
 */
function building() {
  const site = fake.addSite('Torre Norte')
  const root = fake.addSpace(site.id, 'Torre Norte', 'site')
  const unit = fake.addSpace(site.id, '5B', 'unit', root)
  const parking = fake.addSpace(site.id, 'Cochera 12', 'parking', root)
  const pool = fake.addSpace(site.id, 'Pileta', 'common_area', root, true)
  const laura = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'García', firstNames: 'Laura' }))
  const pedro = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'García', firstNames: 'Pedro' }))
  const ana = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'Ruiz', firstNames: 'Ana' }))
  const family = fake.addGroup(site.id, laura, unit)
  fake.addMember(family, pedro)
  fake.addGrant(pedro, pool)
  return { site, root, unit, parking, pool, laura, pedro, ana, family }
}

const spaceAddress = (siteId: string, spaceId: string) => `/propiedades/${siteId}/espacios?espacio=${spaceId}`
const occupancies = (space: string) => screen.findByRole('list', { name: `Ocupaciones de ${space}` })
const section = () => screen.findByRole('region', { name: 'Ocupaciones' })

describe('Ocupaciones en el detalle del espacio (D-42, D-47)', () => {
  it('muestra cada ocupación por sus espacios y su titular, con sus integrantes', async () => {
    signedInAs('administrator')
    const { site, unit, parking, family } = building()
    fake.occupy(family, parking)
    renderApp(spaceAddress(site.id, unit.id))

    const item = within(await occupancies('5B')).getByRole('listitem', { name: '5B, Cochera 12 · García, Laura' })
    expect(item).toHaveTextContent('2 integrantes')
    expect(item).toHaveTextContent('García, Pedro')
  })

  it('agrega una ocupación nueva eligiendo al titular', async () => {
    signedInAs('administrator')
    const { site, parking, ana } = building()
    const { user } = renderApp(spaceAddress(site.id, parking.id))

    await user.click(within(await section()).getByRole('button', { name: 'Sumar' }))
    const form = screen.getByRole('form', { name: 'Ocupación de Cochera 12' })
    await user.type(within(form).getByLabelText('Titular'), 'ruiz')
    await user.click(within(form).getByRole('button', { name: /Ruiz, Ana/ }))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await within(await occupancies('Cochera 12')).findByRole('listitem', { name: 'Cochera 12 · Ruiz, Ana' })).toBeInTheDocument()
    expect(fake.groups.at(-1)).toMatchObject({ holderSubjectId: ana.id, occupancies: [{ spaceId: parking.id }] })
  })

  it('asigna una ocupación que ya existe en la propiedad', async () => {
    signedInAs('administrator')
    const { site, parking, family, ana, unit } = building()
    const orphan = fake.addGroup(site.id, ana, unit)
    orphan.occupancies = []
    const { user } = renderApp(spaceAddress(site.id, parking.id))

    await user.click(within(await section()).getByRole('button', { name: 'Sumar' }))
    const form = screen.getByRole('form', { name: 'Ocupación de Cochera 12' })
    await user.click(within(form).getByLabelText('Una que ya existe en la propiedad'))
    const options = within(within(form).getByLabelText('Ocupación')).getAllByRole('option').map((o) => o.textContent)
    // Una ocupación sin espacio, de antes de D-47, no se ofrece.
    expect(options).toEqual(['Elegí una ocupación', '5B · García, Laura'])
    await user.selectOptions(within(form).getByLabelText('Ocupación'), family.id)
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await within(await occupancies('Cochera 12')).findByRole('listitem', { name: '5B, Cochera 12 · García, Laura' })).toBeInTheDocument()
    expect(fake.groups[0]!.occupancies.map((o) => o.spaceId)).toContain(parking.id)
  })

  it('quitar el último espacio avisa que elimina la ocupación', async () => {
    signedInAs('administrator')
    const { site, unit } = building()
    const { user } = renderApp(spaceAddress(site.id, unit.id))

    const item = within(await occupancies('5B')).getByRole('listitem', { name: '5B · García, Laura' })
    await user.click(within(item).getByRole('button', { name: 'Quitar del espacio' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Quitar 5B · García, Laura de 5B?' })
    expect(dialog).toHaveTextContent('la ocupación se elimina con sus integrantes')
    await user.click(within(dialog).getByRole('button', { name: 'Quitar del espacio' }))

    expect(await within(await section()).findByText('Nadie ocupa este espacio todavía.')).toBeInTheDocument()
    expect(fake.groups).toHaveLength(0)
  })

  it('una ocupación con reservas no pierde su último espacio', async () => {
    signedInAs('administrator')
    const { site, unit, pool, family } = building()
    fake.addReservation(family, pool, new Date(Date.now() + 86_400_000).toISOString(), new Date(Date.now() + 90_000_000).toISOString())
    const { user } = renderApp(spaceAddress(site.id, unit.id))

    const item = within(await occupancies('5B')).getByRole('listitem', { name: '5B · García, Laura' })
    await user.click(within(item).getByRole('button', { name: 'Quitar del espacio' }))
    const dialog = screen.getByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Quitar del espacio' }))

    expect(await within(dialog).findByText('La ocupación tiene reservas: no se le puede quitar su último espacio.')).toBeInTheDocument()
    expect(fake.groups).toHaveLength(1)
  })

  it('pasa la titularidad desde el panel sin salir de espacios', async () => {
    signedInAs('administrator')
    const { site, unit, family, pedro } = building()
    const { user } = renderApp(spaceAddress(site.id, unit.id))

    await user.click(await screen.findByRole('button', { name: 'Gestionar la ocupación 5B · García, Laura' }))
    const panel = await screen.findByRole('dialog', { name: '5B · García, Laura' })
    const members = within(panel).getByRole('list', { name: 'Integrantes de 5B · García, Laura' })
    const item = within(members).getAllByRole('listitem').find((i) => i.textContent?.includes('Pedro'))!
    await user.click(within(item).getByRole('button', { name: 'Pasar titularidad' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Pasar titularidad' }))

    await waitFor(() => expect(fake.groups[0]!.holderSubjectId).toBe(pedro.id))
    expect(await screen.findByRole('dialog', { name: '5B · García, Pedro' })).toBeInTheDocument()
    expect(location.current).toBe(`${spaceAddress(site.id, unit.id)}&ocupacion=${family.id}`)
  })

  it('los permisos de toda la ocupación muestran a cada integrante con el origen', async () => {
    signedInAs('administrator')
    const { site, unit, family } = building()
    const { user } = renderApp(`${spaceAddress(site.id, unit.id)}&ocupacion=${family.id}`)

    const panel = await screen.findByRole('dialog', { name: '5B · García, Laura' })
    await user.click(within(panel).getByRole('tab', { name: 'Permisos' }))
    const items = within(await within(panel).findByRole('list', { name: 'Permisos de la ocupación 5B · García, Laura' })).getAllByRole('listitem')

    expect(items).toHaveLength(3)
    expect(items.filter((i) => i.textContent?.includes('Por la ocupación'))).toHaveLength(2)
    expect(items.find((i) => i.textContent?.includes('Manual'))).toHaveTextContent('García, Pedro')
  })

  it('un espacio común no muestra ocupaciones', async () => {
    signedInAs('administrator')
    const { site, pool } = building()
    renderApp(spaceAddress(site.id, pool.id))

    await screen.findByRole('heading', { name: 'Pileta' })
    expect(screen.queryByRole('region', { name: 'Ocupaciones' })).not.toBeInTheDocument()
  })

  it('el guardia ve las ocupaciones sin acciones', async () => {
    signedInAs('guard')
    const { site, unit } = building()
    renderApp(spaceAddress(site.id, unit.id))

    const region = await section()
    await within(region).findByRole('listitem', { name: '5B · García, Laura' })
    expect(within(region).queryByRole('button', { name: 'Sumar' })).not.toBeInTheDocument()
    expect(within(region).queryByRole('button', { name: 'Quitar del espacio' })).not.toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Gestionar la ocupación 5B · García, Laura' })).toHaveTextContent('Ver')
  })

  it('la sección de ocupaciones ya no está en el menú de la propiedad', async () => {
    signedInAs('administrator')
    const { site, unit } = building()
    renderApp(spaceAddress(site.id, unit.id))

    await section()
    expect(screen.queryByRole('link', { name: 'Ocupaciones' })).not.toBeInTheDocument()
  })
})

describe('Ocupaciones en la ficha y direcciones viejas', () => {
  it('la ficha de la persona muestra sus ocupaciones por espacio, con el rol y el enlace al espacio', async () => {
    signedInAs('administrator')
    const { site, parking, laura, ana, family, unit } = building()
    const office = fake.addGroup(site.id, ana, parking)
    fake.addMember(office, laura)
    renderApp(`/propiedades/${site.id}/permisos?sujeto=${laura.id}`)

    const list = await screen.findByRole('list', { name: 'Ocupaciones de García, Laura' })
    const items = within(list).getAllByRole('listitem')
    const home = items.find((i) => i.textContent?.includes('5B · García, Laura'))!
    expect(home).toHaveTextContent('Titular')
    expect(within(home).getByRole('link')).toHaveAttribute('href', `${spaceAddress(site.id, unit.id)}&ocupacion=${family.id}`)
    expect(items.find((i) => i.textContent?.includes('Cochera 12 · Ruiz, Ana'))).toHaveTextContent('Integrante')
  })

  it('las direcciones de la sección vieja llevan al espacio con la ocupación abierta', async () => {
    signedInAs('administrator')
    const { site, unit, family, laura } = building()
    renderApp(`/propiedades/${site.id}/grupos?grupo=${family.id}`)

    await waitFor(() => expect(location.current).toBe(`${spaceAddress(site.id, unit.id)}&ocupacion=${family.id}`))
    expect(await screen.findByRole('dialog', { name: '5B · García, Laura' })).toBeInTheDocument()

    renderApp(`/propiedades/${site.id}/ocupaciones`)
    await waitFor(() => expect(location.current).toBe(`/propiedades/${site.id}/espacios`))

    renderApp(`/propiedades/${site.id}/accesos?sujeto=${laura.id}`)
    await waitFor(() => expect(location.current).toBe(`/propiedades/${site.id}/permisos?sujeto=${laura.id}`))
  })

  it('la ficha de la persona muestra el origen de un permiso por la ocupación', async () => {
    signedInAs('administrator')
    const { site, laura } = building()
    renderApp(`/propiedades/${site.id}/permisos?sujeto=${laura.id}`)

    expect(await screen.findByText('Origen: Por la ocupación')).toBeInTheDocument()
  })
})
