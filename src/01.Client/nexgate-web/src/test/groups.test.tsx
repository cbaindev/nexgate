import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA, personRecord, type Role } from './fakeApi'
import { renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

/** Torre Norte con 5B, la familia García (titular Laura, integrante Pedro) que ocupa 5B, y un permiso manual a la pileta. */
function building() {
  const site = fake.addSite('Torre Norte')
  const root = fake.addSpace(site.id, 'Torre Norte', 'site')
  const unit = fake.addSpace(site.id, '5B', 'unit', root)
  const pool = fake.addSpace(site.id, 'Pileta', 'common_area', root, true)
  const laura = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'García', firstNames: 'Laura' }))
  const pedro = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'García', firstNames: 'Pedro' }))
  const ana = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'Ruiz', firstNames: 'Ana' }))
  const family = fake.addGroup(site.id, 'Familia García', laura)
  fake.addMember(family, pedro)
  fake.occupy(family, unit)
  fake.addGrant(pedro, pool)
  return { site, unit, pool, laura, pedro, ana, family }
}

const groupList = () => screen.findByRole('list', { name: 'Grupos de la propiedad' })

describe('Grupos (D-41, D-42)', () => {
  it('lista los grupos con tipo, titular e integrantes', async () => {
    signedInAs('administrator')
    const { site } = building()
    renderApp(`/propiedades/${site.id}/grupos`)

    const item = within(await groupList()).getByRole('button', { name: /Familia García/ })
    expect(item).toHaveTextContent('Vivienda')
    expect(item).toHaveTextContent('Titular: García, Laura')
    expect(item).toHaveTextContent('2 integrantes')
  })

  it('los permisos del grupo muestran a cada integrante con el origen', async () => {
    signedInAs('administrator')
    const { site, family } = building()
    const { user } = renderApp(`/propiedades/${site.id}/grupos?grupo=${family.id}`)

    await user.click(await screen.findByRole('tab', { name: 'Permisos del grupo' }))
    const list = await screen.findByRole('list', { name: 'Permisos del grupo Familia García' })
    const items = within(list).getAllByRole('listitem')

    expect(items).toHaveLength(3)
    expect(items.filter((i) => i.textContent?.includes('Por el grupo'))).toHaveLength(2)
    expect(items.find((i) => i.textContent?.includes('Manual'))).toHaveTextContent('García, Pedro')
  })

  it('pasar la titularidad pide confirmación y deja al titular anterior como integrante', async () => {
    signedInAs('administrator')
    const { site, family } = building()
    const { user } = renderApp(`/propiedades/${site.id}/grupos?grupo=${family.id}`)

    const members = await screen.findByRole('list', { name: 'Integrantes del hogar Familia García' })
    const pedro = within(members).getAllByRole('listitem').find((i) => i.textContent?.includes('Pedro'))!
    await user.click(within(pedro).getByRole('button', { name: 'Pasar titularidad' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Pasar la titularidad a García, Pedro?' })
    await user.click(within(dialog).getByRole('button', { name: 'Pasar titularidad' }))

    await waitFor(() => expect(fake.groups[0]!.holderSubjectId).toBe(family.members[1]!.subjectId))
    expect(await within(await groupList()).findByRole('button', { name: /Titular: García, Pedro/ })).toBeInTheDocument()
  })

  it('en una oficina se habla del equipo', async () => {
    signedInAs('administrator')
    const { site, ana } = building()
    const office = fake.addGroup(site.id, 'Estudio Ruiz', ana, 'office')
    renderApp(`/propiedades/${site.id}/grupos?grupo=${office.id}`)

    expect(await screen.findByRole('tab', { name: 'Integrantes del equipo' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Integrantes del equipo Estudio Ruiz' })).toBeInTheDocument()
  })

  it('el guardia ve el grupo sin acciones', async () => {
    signedInAs('guard')
    const { site, family } = building()
    renderApp(`/propiedades/${site.id}/grupos?grupo=${family.id}`)

    await screen.findByRole('list', { name: 'Integrantes del hogar Familia García' })
    expect(screen.queryByRole('button', { name: 'Nuevo grupo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pasar titularidad' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sumar' })).not.toBeInTheDocument()
  })

  it('crear un grupo con su titular lo muestra y lo elige', async () => {
    signedInAs('administrator')
    const { site, ana } = building()
    const { user } = renderApp(`/propiedades/${site.id}/grupos`)

    await groupList()
    await user.click(screen.getByRole('button', { name: 'Nuevo grupo' }))
    const form = screen.getByRole('form', { name: 'Nuevo grupo' })
    await user.type(within(form).getByLabelText('Nombre'), 'Estudio Ruiz')
    await user.selectOptions(within(form).getByLabelText('Tipo'), 'office')
    await user.selectOptions(within(form).getByLabelText('Titular'), ana.id)
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('heading', { level: 2, name: 'Estudio Ruiz' })).toBeInTheDocument()
    expect(fake.groups.find((g) => g.name === 'Estudio Ruiz')).toMatchObject({ kind: 'office', holderSubjectId: ana.id })
  })

  it('la ficha de la persona muestra sus grupos con el rol', async () => {
    signedInAs('administrator')
    const { site, laura, ana } = building()
    const office = fake.addGroup(site.id, 'Estudio Ruiz', ana, 'office')
    fake.addMember(office, laura)
    renderApp(`/propiedades/${site.id}/accesos?sujeto=${laura.id}`)

    const list = await screen.findByRole('list', { name: 'Grupos de García, Laura' })
    const items = within(list).getAllByRole('listitem')
    expect(items.find((i) => i.textContent?.includes('Familia García'))).toHaveTextContent('Titular')
    expect(items.find((i) => i.textContent?.includes('Estudio Ruiz'))).toHaveTextContent('Integrante')
  })
})
