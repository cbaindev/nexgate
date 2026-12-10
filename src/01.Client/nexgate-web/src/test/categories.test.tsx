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

const table = () => screen.findByRole('table', { name: 'Categorías del árbol' })
const rows = async () =>
  within(await table())
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell').slice(0, 3).map((cell) => cell.textContent))

describe('Categorías del árbol (D-50)', () => {
  it('lista las categorías por omisión con su peso y cuántos elementos las usan', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Norte')
    const root = fake.addSpace(site.id, 'Torre Norte', 'site')
    fake.addSpace(site.id, 'Torre A', 'building', root)
    fake.addAccessPoint('Portón', root, null, 'gate')
    renderApp('/categorias-del-arbol')

    await waitFor(async () =>
      expect(await rows()).toEqual([
        ['AccesoPor omisión', '1', '1 elemento'],
        ['CirculaciónPor omisión', '2', '0 elementos'],
        ['SectorPor omisión', '3', '1 elemento'],
        ['NivelPor omisión', '4', '0 elementos'],
        ['ComúnPor omisión', '5', '0 elementos'],
        ['UnidadPor omisión', '6', '0 elementos'],
      ]),
    )
  })

  it('el inicio lleva a la pantalla desde la organización', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/')

    // La barra lateral también la ofrece: se elige la tarjeta del inicio.
    const organization = await screen.findByRole('region', { name: 'Tu organización' })
    await user.click(within(organization).getByRole('link', { name: /Categorías del árbol/ }))

    expect(await table()).toBeInTheDocument()
  })

  it('cambiar el peso de una categoría reordena el árbol de las propiedades', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Norte')
    const root = fake.addSpace(site.id, 'Torre Norte', 'site')
    const tower = fake.addSpace(site.id, 'Torre', 'building', root)
    fake.addSpace(site.id, 'Piso 1', 'floor', tower)
    fake.addSpace(site.id, 'Terraza', 'common_area', tower, true)
    const { user } = renderApp('/categorias-del-arbol')

    await user.click(await screen.findByRole('button', { name: 'Editar Común' }))
    const form = screen.getByRole('form', { name: 'Editar categoría' })
    await user.clear(within(form).getByLabelText('Peso'))
    await user.type(within(form).getByLabelText('Peso'), '2')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    // A igual peso, por nombre: Circulación y después Común.
    await waitFor(async () => expect((await rows())[2]).toEqual(['ComúnPor omisión', '2', '1 elemento']))
    expect(fake.categories.find((c) => c.id === 'cat-common')?.weight).toBe(2)
  })

  it('crea una categoría propia, la borra, y no ofrece borrar las por omisión ni las que están en uso', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Norte')
    const root = fake.addSpace(site.id, 'Torre Norte', 'site')
    fake.addSpace(site.id, 'Torre A', 'building', root)
    const { user } = renderApp('/categorias-del-arbol')

    await user.click(await screen.findByRole('button', { name: 'Nueva categoría' }))
    const form = screen.getByRole('form', { name: 'Nueva categoría' })
    await user.type(within(form).getByLabelText('Nombre'), 'Servicios')
    await user.type(within(form).getByLabelText('Peso'), '7')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('button', { name: 'Eliminar Servicios' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar Acceso' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Es una categoría por omisión: de ella sale la categoría de cada tipo, así que no se borra.').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Eliminar Servicios' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Eliminar Servicios' })).not.toBeInTheDocument())
    expect(fake.categories.map((c) => c.name)).not.toContain('Servicios')
  })

  it('un peso fuera de rango se marca junto al campo', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/categorias-del-arbol')

    await user.click(await screen.findByRole('button', { name: 'Nueva categoría' }))
    const form = screen.getByRole('form', { name: 'Nueva categoría' })
    await user.type(within(form).getByLabelText('Nombre'), 'Servicios')
    await user.type(within(form).getByLabelText('Peso'), '100')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(within(form).getByText('El peso va de 1 a 99.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Peso')).toHaveAttribute('aria-invalid', 'true')
  })

  it('el guardia las ve sin acciones', async () => {
    signedInAs('guard')
    renderApp('/categorias-del-arbol')

    expect(await table()).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva categoría' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Editar / })).not.toBeInTheDocument()
    expect(screen.getByText('Solo quien gestiona los espacios de toda la organización puede cambiar las categorías.')).toBeInTheDocument()
  })
})
