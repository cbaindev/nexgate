import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { defaultCategoryKeys } from '@/features/spaces/model'
import { hasPermissionOnSpace, type Session } from '@/session/session'
import { orgA, type Role } from './fakeApi'
import { location, renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

/** Torre Norte: raíz, torres A y B, pisos 5 y 6 en A con sus unidades, una pileta común y sus puertas. */
function towers() {
  const site = fake.addSite('Torre Norte')
  const root = fake.addSpace(site.id, 'Torre Norte', 'site')
  const a = fake.addSpace(site.id, 'Torre A', 'building', root)
  const b = fake.addSpace(site.id, 'Torre B', 'building', root)
  const floor5 = fake.addSpace(site.id, 'Piso 5', 'floor', a)
  const unit5a = fake.addSpace(site.id, '5A', 'unit', floor5)
  const unit5b = fake.addSpace(site.id, '5B', 'unit', floor5)
  const floor6 = fake.addSpace(site.id, 'Piso 6', 'floor', a)
  const unit6a = fake.addSpace(site.id, '6A', 'unit', floor6)
  const pool = fake.addSpace(site.id, 'Pileta', 'common_area', root, true)
  const gate = fake.addAccessPoint('Portón principal', root, null, 'gate')
  const hall = fake.addAccessPoint('Hall Torre A', a, root)
  const hallB = fake.addAccessPoint('Hall Torre B', b, root)
  fake.addAccessPoint('Puerta piso 5', floor5, a)
  fake.addAccessPoint('Puerta 5B', unit5b, floor5, 'door', 'fail_safe')
  return { site, root, a, b, floor5, unit5a, unit5b, floor6, unit6a, pool, gate, hall, hallB }
}

const tree = () => screen.findByRole('list', { name: 'Árbol de la propiedad' })
const node = async (name: string) => within(await tree()).findByRole('button', { name: new RegExp(`^${name}( Área común)?$`) })
const detail = (name: string) => screen.findByRole('heading', { level: 2, name })

describe('Árbol de espacios', () => {
  it('muestra el edificio, sus pisos y las unidades de cada piso con el nombre de su tipo', async () => {
    signedInAs('administrator')
    const { site } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios`)

    expect(await node('Edificio Torre A')).toBeInTheDocument()
    expect(await node('Piso Piso 5')).toBeInTheDocument()
    expect(within(await tree()).queryByRole('button', { name: 'Unidad 5B' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Desplegar Piso 5' }))
    await user.click(screen.getByRole('button', { name: 'Desplegar Piso 6' }))

    expect(await node('Unidad 5A')).toBeInTheDocument()
    expect(await node('Unidad 5B')).toBeInTheDocument()
    expect(await node('Unidad 6A')).toBeInTheDocument()
    expect(await node('Área común Pileta')).toHaveTextContent('Área común')
  })

  it('abre los ancestros del espacio elegido y no los pliega al elegir uno de ellos', async () => {
    signedInAs('administrator')
    const { site, unit5b } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${unit5b.id}`)

    expect(await node('Unidad 5B')).toHaveAttribute('aria-current', 'true')
    await user.click(await node('Piso Piso 5'))

    expect(await node('Piso Piso 5')).toHaveAttribute('aria-current', 'true')
    expect(await node('Unidad 5B')).toBeInTheDocument()
  })

  it('el filtro muestra la coincidencia y los espacios que la contienen, sin distinguir mayúsculas', async () => {
    signedInAs('administrator')
    const { site } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios`)
    await node('Edificio Torre A')

    await user.type(screen.getByLabelText('Filtrar espacios y puertas por nombre'), '5b')

    const list = await tree()
    expect(within(list).getByRole('button', { name: 'Unidad 5B' })).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Piso Piso 5' })).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Edificio Torre A' })).toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Unidad 5A' })).not.toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Edificio Torre B' })).not.toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: /Pileta/ })).not.toBeInTheDocument()
  })

  it('el filtro no distingue tildes', async () => {
    signedInAs('administrator')
    const { site } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios`)
    await node('Edificio Torre A')

    // "porton" encuentra la puerta "Portón principal" (D-48).
    await user.type(screen.getByLabelText('Filtrar espacios y puertas por nombre'), 'porton')
    expect(await within(await tree()).findByRole('button', { name: 'Portón Portón principal' })).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Filtrar espacios y puertas por nombre'))
    await user.type(screen.getByLabelText('Filtrar espacios y puertas por nombre'), 'xyz')
    expect(await screen.findByText('Ningún espacio ni puerta coincide con la búsqueda.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Filtrar espacios y puertas por nombre'))
    await user.type(screen.getByLabelText('Filtrar espacios y puertas por nombre'), 'PILETA')
    expect(await node('Área común Pileta')).toBeInTheDocument()
  })

  it('el detalle muestra tipo, área común, puertas que entran y el camino de acceso en orden', async () => {
    signedInAs('administrator')
    const { site, unit5b } = towers()
    renderApp(`/propiedades/${site.id}/espacios?espacio=${unit5b.id}`)

    expect(await detail('5B')).toBeInTheDocument()
    const card = (await detail('5B')).closest('[aria-labelledby="space-detail-title"]') as HTMLElement
    expect(within(card).getByText('Unidad')).toBeInTheDocument()
    expect(within(card).getByText('Torre A › Piso 5')).toBeInTheDocument()
    const entering = within(card).getByRole('heading', { name: 'Puertas que entran' }).parentElement!
    expect(within(entering).getByText('Puerta 5B')).toBeInTheDocument()

    const path = await screen.findByRole('list', { name: 'Camino de acceso a 5B' })
    const steps = within(path)
      .getAllByRole('listitem')
      .map((li) => li.querySelector('.font-medium')?.textContent ?? li.textContent)
    expect(steps).toEqual(['Afuera', 'Portón principal', 'Hall Torre A', 'Puerta piso 5', 'Puerta 5B'])
  })

  it('un espacio común lo dice en el detalle', async () => {
    signedInAs('administrator')
    const { site, pool } = towers()
    renderApp(`/propiedades/${site.id}/espacios?espacio=${pool.id}`)

    const card = (await detail('Pileta')).closest('[aria-labelledby="space-detail-title"]') as HTMLElement
    expect(within(card).getAllByText('Área común').length).toBeGreaterThan(0)
    expect(await within(card).findByText('Portón principal')).toBeInTheDocument()
  })

  it('una propiedad nueva muestra su raíz y ofrece agregar adentro, sin crear otra raíz (D-38)', async () => {
    signedInAs('administrator')
    const { user } = renderApp('/propiedades')
    await screen.findByText('Todavía no hay propiedades.')
    await user.click(screen.getByRole('button', { name: 'Nueva propiedad' }))
    const siteForm = screen.getByRole('form', { name: 'Nueva propiedad' })
    await user.type(within(siteForm).getByLabelText('Nombre'), 'Torre Sur')
    await user.click(within(siteForm).getByRole('button', { name: 'Guardar' }))
    await screen.findByRole('heading', { name: 'Torre Sur' })
    const site = fake.sites.find((s) => s.name === 'Torre Sur')!
    const root = fake.spaces.find((s) => s.siteId === site.id)!

    renderApp(`/propiedades/${site.id}/espacios?espacio=${root.id}`)

    expect(await node('Propiedad Torre Sur')).toBeInTheDocument()
    expect(await screen.findAllByRole('button', { name: 'Agregar adentro' })).not.toHaveLength(0)
    expect(screen.queryByRole('button', { name: /raíz/ })).not.toBeInTheDocument()
  })

  it('la raíz no se renombra ni se elimina: solo cambia si es área común', async () => {
    signedInAs('administrator')
    const { site, root } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${root.id}`)

    await detail('Torre Norte')
    expect(screen.queryByRole('button', { name: 'Eliminar Torre Norte' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Editar Torre Norte' }))
    const form = screen.getByRole('form', { name: 'Editar espacio' })
    expect(within(form).getByLabelText('Nombre')).toHaveAttribute('readonly')
    expect(within(form).getByText('Es el nombre de la propiedad: se cambia desde Propiedades.')).toBeInTheDocument()
    await user.click(within(form).getByLabelText('Es un área común'))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(fake.spaces.find((s) => s.id === root.id)).toMatchObject({ name: 'Torre Norte', isCommon: true }))
  })

  it('una propiedad sin raíz lo explica y no ofrece crear espacios', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Sur')
    renderApp(`/propiedades/${site.id}/espacios`)

    expect(await screen.findByText('Esta propiedad todavía no tiene su árbol de espacios.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Crear|Agregar/ })).not.toBeInTheDocument()
  })

  it('agregar un piso dentro de un edificio lo muestra sin recargar', async () => {
    signedInAs('administrator')
    const { site, b } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${b.id}`)

    await user.click(await screen.findByRole('button', { name: 'Agregar adentro' }))
    const form = screen.getByRole('form', { name: 'Nuevo espacio' })
    expect(within(form).getByText('Dentro de Torre B.')).toBeInTheDocument()
    // Dentro de un edificio se sugiere un piso.
    expect(within(form).getByLabelText('Tipo')).toHaveValue('space:floor')
    await user.type(within(form).getByLabelText('Nombre'), 'Piso 1')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await node('Piso Piso 1')).toBeInTheDocument()
    expect(await detail('Piso 1')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Nuevo espacio' })).not.toBeInTheDocument()
  })

  it('un nombre repetido muestra el mensaje del servidor y conserva lo cargado', async () => {
    signedInAs('administrator')
    const { site, a } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${a.id}`)

    await user.click(await screen.findByRole('button', { name: 'Agregar adentro' }))
    const form = screen.getByRole('form', { name: 'Nuevo espacio' })
    await user.type(within(form).getByLabelText('Nombre'), 'piso 5')
    await user.selectOptions(within(form).getByLabelText('Tipo'), 'space:floor')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await within(form).findByText('Ya hay un espacio con ese nombre en el mismo lugar.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Nombre')).toHaveValue('piso 5')
    expect(within(form).getByLabelText('Tipo')).toHaveValue('space:floor')
  })

  it('un nombre vacío se marca junto al campo', async () => {
    signedInAs('administrator')
    const { site, a } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${a.id}`)

    await user.click(await screen.findByRole('button', { name: 'Agregar adentro' }))
    const form = screen.getByRole('form', { name: 'Nuevo espacio' })
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(within(form).getByLabelText('Nombre')).toHaveAccessibleDescription('El nombre es obligatorio.')
  })

  it('editar renombra el espacio y lo marca como área común', async () => {
    signedInAs('administrator')
    const { site, unit6a } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${unit6a.id}`)

    await user.click(await screen.findByRole('button', { name: 'Editar 6A' }))
    const form = screen.getByRole('form', { name: 'Editar espacio' })
    await user.clear(within(form).getByLabelText('Nombre'))
    await user.type(within(form).getByLabelText('Nombre'), 'SUM')
    await user.selectOptions(within(form).getByLabelText('Tipo'), 'common_area')
    await user.click(within(form).getByLabelText('Es un área común'))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await node('Área común SUM')).toHaveTextContent('Área común')
    expect(fake.spaces.find((s) => s.id === unit6a.id)).toMatchObject({ name: 'SUM', type: 'common_area', isCommon: true })
  })

  it('eliminar pide confirmación: cancelar no elimina y confirmar lo saca del árbol', async () => {
    signedInAs('administrator')
    const { site, unit6a } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${unit6a.id}`)

    await user.click(await screen.findByRole('button', { name: 'Eliminar 6A' }))
    let dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar 6A?' })
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(fake.spaces.some((s) => s.id === unit6a.id)).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Eliminar 6A' }))
    dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar 6A?' })
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(within(await tree()).queryByRole('button', { name: 'Unidad 6A' })).not.toBeInTheDocument()
    expect(await detail('Piso 6')).toBeInTheDocument()
  })

  it('sin el rol administrador de la organización o la propiedad, un espacio con hijos no se elimina y el mensaje del servidor queda en el diálogo', async () => {
    signedInAs('administrator')
    fake.deleteWithContents = false
    const { site, floor5 } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${floor5.id}`)

    await user.click(await screen.findByRole('button', { name: 'Eliminar Piso 5' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar Piso 5?' })
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }))

    expect(await within(dialog).findByText('El espacio tiene espacios o puertas adentro.')).toBeInTheDocument()
    expect(fake.spaces.some((s) => s.id === floor5.id)).toBe(true)
  })

  it('al administrador le advierte qué se pierde y elimina con todo recién al escribir el nombre', async () => {
    signedInAs('administrator')
    const { site, root } = towers()
    const parking = fake.addSpace(site.id, 'Estacionamiento', 'parking', root)
    fake.addAccessPoint('Portón del estacionamiento', parking, root, 'gate')
    const basement = fake.addSpace(site.id, '1er subsuelo', 'floor', parking)
    const parking1 = fake.addSpace(site.id, 'Cochera 1', 'parking', basement)
    fake.addGrant(fake.addSubject(site.id, 'Mecánico'), parking1, { targetType: 'space' })
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${parking.id}`)

    await user.click(await screen.findByRole('button', { name: 'Eliminar Estacionamiento' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar Estacionamiento con todo su contenido?' })
    const items = within(within(dialog).getByRole('list', { name: 'Lo que se elimina' })).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['3 espacios', '1 puerta', '1 permiso'])
    expect(dialog).toHaveTextContent('Los dispositivos de esas puertas se desasignan y los eventos se conservan. No se puede deshacer.')
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()

    const confirm = within(dialog).getByRole('button', { name: 'Eliminar todo' })
    await user.type(within(dialog).getByLabelText('Para confirmar, escribí Estacionamiento'), 'Estacionamient')
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Para confirmar, escribí Estacionamiento'), 'o')
    expect(confirm).toBeEnabled()
    await user.click(confirm)

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(fake.requests).toContain(`DELETE /spaces/${parking.id}?withContents=true`)
    expect(fake.spaces.some((s) => [parking.id, basement.id, parking1.id].includes(s.id))).toBe(false)
    expect(fake.grants).toHaveLength(0)
    expect(within(await tree()).queryByRole('button', { name: /Cochera 1/ })).not.toBeInTheDocument()
    expect(await detail('Torre Norte')).toBeInTheDocument()
  })

  it('cancelar la advertencia no elimina nada', async () => {
    signedInAs('administrator')
    const { site, floor5 } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${floor5.id}`)

    await user.click(await screen.findByRole('button', { name: 'Eliminar Piso 5' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar Piso 5 con todo su contenido?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(fake.spaces.some((s) => s.id === floor5.id)).toBe(true)
    expect(fake.requests.some((r) => r.includes('withContents'))).toBe(false)
  })

  it('el guardia ve el árbol, el detalle y el camino sin acciones', async () => {
    signedInAs('guard')
    const { site, unit5b } = towers()
    renderApp(`/propiedades/${site.id}/espacios?espacio=${unit5b.id}`)

    expect(await screen.findByRole('list', { name: 'Camino de acceso a 5B' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar adentro' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Editar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Eliminar/ })).not.toBeInTheDocument()
  })

  it('quien maneja solo la torre A ve todo el árbol pero solo modifica dentro de la torre A', async () => {
    signedInAs('administrator')
    const { site, a, b, root, floor5 } = towers()
    fake.permissionsOverride = [
      { name: 'organization.read', organization: true, siteIds: [], spaces: [] },
      { name: 'sites.read', organization: false, siteIds: [], spaces: [{ siteId: site.id, spaceId: a.id }] },
      { name: 'spaces.read', organization: false, siteIds: [], spaces: [{ siteId: site.id, spaceId: a.id }] },
      { name: 'spaces.manage', organization: false, siteIds: [], spaces: [{ siteId: site.id, spaceId: a.id }] },
    ]
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${floor5.id}`)

    expect(await screen.findByRole('button', { name: 'Agregar adentro' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar Piso 5' })).toBeInTheDocument()

    await user.click(await node('Edificio Torre B'))
    expect(await detail('Torre B')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar adentro' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar Torre B' })).not.toBeInTheDocument()

    await user.click(await node('Propiedad Torre Norte'))
    expect(screen.queryByRole('button', { name: 'Editar Torre Norte' })).not.toBeInTheDocument()
    expect(b.id).not.toBe(root.id)
  })
})

describe('Puertas en el árbol (D-48)', () => {
  it('cada puerta cuelga del espacio al que da acceso y su detalle dice a dónde da, desde dónde y qué hace sin energía', async () => {
    signedInAs('administrator')
    const { site, unit5b } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${unit5b.id}`)

    const unit = (await node('Unidad 5B')).closest('li')!
    await user.click(within(unit).getByRole('button', { name: 'Desplegar 5B' }))
    await user.click(within(unit).getByRole('button', { name: 'Puerta Puerta 5B' }))

    expect(await detail('Puerta 5B')).toBeInTheDocument()
    const card = screen.getByRole('heading', { level: 2, name: 'Puerta 5B' }).closest('[aria-labelledby]') as HTMLElement
    expect(card).toHaveTextContent('Torre A › Piso 5 › 5B')
    expect(card).toHaveTextContent('Se entra desdeTorre A › Piso 5')
    expect(card).toHaveTextContent('Se abre sin energía (fail-safe)')
    expect(location.current).toContain('puerta=')
    expect(location.current).not.toContain('espacio=')
  })

  it('la entrada de la propiedad cuelga de la raíz y se entra desde afuera', async () => {
    signedInAs('administrator')
    const { site, gate } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios`)

    await user.click(await within(await tree()).findByRole('button', { name: 'Portón Portón principal' }))

    const card = (await detail('Portón principal')).closest('[aria-labelledby]') as HTMLElement
    expect(card).toHaveTextContent('Desde afuera')
    expect(card).toHaveTextContent('Queda cerrada')
    expect(location.current).toBe(`/propiedades/${site.id}/espacios?puerta=${gate.id}`)
  })

  it('el filtro encuentra una puerta y muestra los espacios que la contienen', async () => {
    signedInAs('administrator')
    const { site } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios`)

    await user.type(await screen.findByLabelText('Filtrar espacios y puertas por nombre'), 'puerta 5b')

    const list = await tree()
    expect(within(list).getByRole('button', { name: 'Puerta Puerta 5B' })).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Unidad 5B' })).toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Edificio Torre B' })).not.toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Unidad 5A' })).not.toBeInTheDocument()
  })

  it('las puertas que entran a un espacio llevan a cada puerta', async () => {
    signedInAs('administrator')
    const { site, a } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${a.id}`)

    await user.click(await screen.findByRole('button', { name: 'Hall Torre A' }))

    expect(await detail('Hall Torre A')).toBeInTheDocument()
  })

  it('agregar adentro ofrece en una lista los tipos de espacio y de puerta', async () => {
    signedInAs('administrator')
    const { site, unit5b } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${unit5b.id}`)

    await user.click(await screen.findByRole('button', { name: 'Agregar adentro' }))
    const type = screen.getByLabelText('Tipo')
    const groups = within(type).getAllByRole('group').map((g) => g.getAttribute('label'))
    expect(groups).toEqual(['Espacios', 'Puertas'])
    expect(within(within(type).getAllByRole('group')[1]!).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Puerta',
      'Portón',
      'Barrera',
      'Molinete',
      'Ascensor',
    ])
  })

  it('con un tipo de puerta carga una puerta que da acceso a ese espacio, sin modo de fallo elegido', async () => {
    signedInAs('administrator')
    const { site, unit5a, floor5 } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${unit5a.id}`)

    await user.click(await screen.findByRole('button', { name: 'Agregar adentro' }))
    await user.selectOptions(screen.getByLabelText('Tipo'), 'point:door')
    const form = screen.getByRole('form', { name: 'Nueva puerta' })
    expect(form).toHaveTextContent('Da a: Torre A › Piso 5 › 5A')
    const safe = within(form).getByRole('radio', { name: /Se abre sin energía/ })
    const secure = within(form).getByRole('radio', { name: /Queda cerrada sin energía/ })
    expect(safe).not.toBeChecked()
    expect(secure).not.toBeChecked()
    expect(within(form).getByText(/salidas de emergencia/)).toBeInTheDocument()

    await user.type(within(form).getByLabelText('Nombre'), 'Puerta 5A')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))
    expect(within(form).getByText('Elegí qué hace la puerta sin energía.')).toBeInTheDocument()

    await user.selectOptions(within(form).getByLabelText('Se entra desde'), floor5.id)
    await user.click(secure)
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await detail('Puerta 5A')).toBeInTheDocument()
    const unit = (await node('Unidad 5A')).closest('li')!
    expect(within(unit).getByRole('button', { name: 'Puerta Puerta 5A' })).toBeInTheDocument()
    expect(fake.accessPoints.find((p) => p.name === 'Puerta 5A')).toMatchObject({
      type: 'door',
      toSpaceId: unit5a.id,
      fromSpaceId: floor5.id,
      failMode: 'fail_secure',
    })
  })

  it('editar una puerta cambia su tipo y a dónde da, y la mueve en el árbol', async () => {
    signedInAs('administrator')
    const { site, hallB, a } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?puerta=${hallB.id}`)

    await user.click(await screen.findByRole('button', { name: 'Editar Hall Torre B' }))
    const form = screen.getByRole('form', { name: 'Editar puerta' })
    await user.selectOptions(within(form).getByLabelText('Tipo'), 'turnstile')
    await user.selectOptions(within(form).getByLabelText('Da a'), a.id)
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    const building = (await node('Edificio Torre A')).closest('li')!
    expect(await within(building).findByRole('button', { name: 'Molinete Hall Torre B' })).toBeInTheDocument()
  })

  it('una puerta controlada por un dispositivo no se elimina y el mensaje queda a la vista', async () => {
    signedInAs('administrator')
    const { site, gate } = towers()
    fake.deviceAccessPoints.add(gate.id)
    const { user } = renderApp(`/propiedades/${site.id}/espacios?puerta=${gate.id}`)

    await user.click(await screen.findByRole('button', { name: 'Eliminar Portón principal' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Eliminar Portón principal?' })
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }))

    expect(await within(dialog).findByText('La puerta la controla un dispositivo.')).toBeInTheDocument()
    expect(fake.accessPoints.some((p) => p.id === gate.id)).toBe(true)
  })

  it('eliminar una puerta libre la saca del árbol y elige su espacio', async () => {
    signedInAs('administrator')
    const { site, hallB, b } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?puerta=${hallB.id}`)

    await user.click(await screen.findByRole('button', { name: 'Eliminar Hall Torre B' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Eliminar' }))

    expect(await detail('Torre B')).toBeInTheDocument()
    expect(within(await tree()).queryByRole('button', { name: 'Puerta Hall Torre B' })).not.toBeInTheDocument()
    expect(fake.accessPoints.some((p) => p.id === hallB.id)).toBe(false)
    expect(location.current).toBe(`/propiedades/${site.id}/espacios?espacio=${b.id}`)
  })

  it('el guardia ve la puerta sin acciones', async () => {
    signedInAs('guard')
    const { site, gate } = towers()
    renderApp(`/propiedades/${site.id}/espacios?puerta=${gate.id}`)

    expect(await detail('Portón principal')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Editar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Eliminar/ })).not.toBeInTheDocument()
  })

  it('quien maneja solo la torre A modifica solo las puertas que dan a la torre A', async () => {
    signedInAs('administrator')
    const { site, a, hall, hallB } = towers()
    fake.permissionsOverride = [
      { name: 'spaces.read', organization: false, siteIds: [], spaces: [{ siteId: site.id, spaceId: a.id }] },
      { name: 'spaces.manage', organization: false, siteIds: [], spaces: [{ siteId: site.id, spaceId: a.id }] },
    ]
    renderApp(`/propiedades/${site.id}/espacios?puerta=${hall.id}`)
    expect(await screen.findByRole('button', { name: 'Editar Hall Torre A' })).toBeInTheDocument()

    renderApp(`/propiedades/${site.id}/espacios?puerta=${hallB.id}`)
    await screen.findAllByRole('heading', { level: 2, name: 'Hall Torre B' })
    expect(screen.queryByRole('button', { name: 'Editar Hall Torre B' })).not.toBeInTheDocument()
  })

  it('la dirección vieja de la pestaña de puertas abre la sección con su árbol', async () => {
    signedInAs('administrator')
    const { site } = towers()
    renderApp(`/propiedades/${site.id}/espacios?vista=puertas`)

    expect(await tree()).toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    await waitFor(() => expect(location.current).toBe(`/propiedades/${site.id}/espacios`))
  })
})

/** Nombres de lo que cuelga directamente de un nodo del árbol, en el orden en que se ven. */
function childrenOf(parent: HTMLElement): string[] {
  const group = parent.closest('li')!.querySelector(':scope > ul')!
  return Array.from(group.children).map((li) => Array.from(li.querySelectorAll(':scope > div > button')).at(-1)!.textContent ?? '')
}

describe('Orden del árbol por categorías (D-50)', () => {
  const category = () => screen.getByLabelText('Categoría en el árbol')
  const selected = () => (category() as HTMLSelectElement).selectedOptions[0]?.textContent

  it('bajo la raíz van la entrada, el ascensor y después los edificios, cada uno con lo suyo adentro', async () => {
    signedInAs('administrator')
    const { site, root } = towers()
    fake.addAccessPoint('Ascensor', root, null, 'elevator')
    renderApp(`/propiedades/${site.id}/espacios`)

    const rootNode = await node('Propiedad Torre Norte')
    expect(childrenOf(rootNode)).toEqual(['Portón principal', 'Ascensor', 'Torre A', 'Torre B', 'PiletaÁrea común'])
    expect(childrenOf(await node('Edificio Torre A'))).toEqual(['Hall Torre A', 'Piso 5', 'Piso 6'])
  })

  it('cambiar la categoría de un elemento lo reordena sin recargar', async () => {
    signedInAs('administrator')
    const { site, root } = towers()
    const elevator = fake.addAccessPoint('Ascensor', root, null, 'elevator')
    const { user } = renderApp(`/propiedades/${site.id}/espacios?puerta=${elevator.id}`)

    await user.click(await screen.findByRole('button', { name: 'Editar Ascensor' }))
    const form = screen.getByRole('form', { name: 'Editar puerta' })
    await waitFor(() => expect(selected()).toBe('Circulación · 2'))
    await user.selectOptions(category(), 'Acceso · 1')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await waitFor(async () =>
      expect(childrenOf(await node('Propiedad Torre Norte')).slice(0, 3)).toEqual(['Ascensor', 'Portón principal', 'Torre A']),
    )
    expect(fake.accessPoints.find((p) => p.id === elevator.id)?.categoryId).toBe('cat-access')
  })

  it('la categoría sigue al tipo hasta que se elige otra, también al pasar de espacio a puerta', async () => {
    signedInAs('administrator')
    const { site, a } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${a.id}`)

    await user.click(await screen.findByRole('button', { name: 'Agregar adentro' }))
    // Al pasar de espacio a puerta cambia el formulario: los campos se buscan de nuevo cada vez.
    const type = () => screen.getByLabelText('Tipo')
    await waitFor(() => expect(selected()).toBe('Nivel · 4'))
    await user.selectOptions(type(), 'space:common_area')
    expect(selected()).toBe('Común · 5')
    await user.selectOptions(type(), 'point:elevator')
    expect(selected()).toBe('Circulación · 2')

    await user.selectOptions(category(), 'Sector · 3')
    await user.selectOptions(type(), 'space:floor')
    expect(selected()).toBe('Sector · 3')

    const form = screen.getByRole('form', { name: 'Nuevo espacio' })
    await user.type(within(form).getByLabelText('Nombre'), 'Subsuelo')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await detail('Subsuelo')).toBeInTheDocument()
    expect(fake.spaces.find((s) => s.name === 'Subsuelo')).toMatchObject({ type: 'floor', categoryId: 'cat-sector' })
    // Sector (3) antes que los pisos (Nivel, 4); el hall (Acceso, 1) primero.
    expect(childrenOf(await node('Edificio Torre A'))).toEqual(['Hall Torre A', 'Subsuelo', 'Piso 5', 'Piso 6'])
  })

  it('la posición ordena dentro de la categoría', async () => {
    signedInAs('administrator')
    const { site, floor6 } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${floor6.id}`)

    await user.click(await screen.findByRole('button', { name: 'Editar Piso 6' }))
    const form = screen.getByRole('form', { name: 'Editar espacio' })
    await user.click(within(form).getByText('Avanzado'))
    await user.type(within(form).getByLabelText('Posición dentro de la categoría'), '1')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await waitFor(async () => expect(childrenOf(await node('Edificio Torre A'))).toEqual(['Hall Torre A', 'Piso 6', 'Piso 5']))
    expect(fake.spaces.find((s) => s.id === floor6.id)?.position).toBe(1)
  })

  it('una posición fuera de rango muestra el mensaje junto al campo', async () => {
    signedInAs('administrator')
    const { site, b } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${b.id}`)

    await user.click(await screen.findByRole('button', { name: 'Editar Torre B' }))
    const form = screen.getByRole('form', { name: 'Editar espacio' })
    await user.click(within(form).getByText('Avanzado'))
    const position = within(form).getByLabelText('Posición dentro de la categoría')
    await user.type(position, '100')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await within(form).findByText('La posición va de 1 a 99.')).toBeInTheDocument()
    expect(position).toHaveAttribute('aria-invalid', 'true')
  })

  it('las categorías por omisión de cada tipo son las de la tabla fija de la API (SpaceCategoryDefaults.KeyOf)', () => {
    expect(defaultCategoryKeys).toEqual({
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
    })
  })

  it('la raíz no muestra la categoría ni la posición', async () => {
    signedInAs('administrator')
    const { site, root } = towers()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${root.id}`)

    await user.click(await screen.findByRole('button', { name: 'Editar Torre Norte' }))

    const form = screen.getByRole('form', { name: 'Editar espacio' })
    expect(within(form).queryByLabelText('Categoría en el árbol')).not.toBeInTheDocument()
    expect(within(form).queryByText('Avanzado')).not.toBeInTheDocument()
  })

  it('estacionamiento y cochera son tipos distintos y el portón aclara qué protege', async () => {
    signedInAs('administrator')
    const { site, root } = towers()
    const carPark = fake.addSpace(site.id, 'Estacionamiento', 'car_park', root)
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${carPark.id}`)

    await user.click(await screen.findByRole('button', { name: 'Agregar adentro' }))
    const type = () => screen.getByLabelText('Tipo')
    expect(within(type()).getByRole('option', { name: 'Estacionamiento' })).toHaveValue('space:car_park')
    expect(within(type()).getByRole('option', { name: 'Cochera' })).toHaveValue('space:parking')
    await user.selectOptions(type(), 'point:gate')

    expect(screen.getByText('Esta puerta protege la entrada a «Estacionamiento» y a todo lo que contiene.')).toBeInTheDocument()
  })
})

describe('Permiso por espacio', () => {
  const site = 's1'
  const session = (grant: Partial<{ organization: boolean; siteIds: string[]; spaces: { siteId: string; spaceId: string }[] }>): Session => ({
    status: 'active',
    user: { id: 'u', email: 'x@nexgate.test', platformOperator: false, activeOrganizationId: 'o', organizations: [] },
    organizationId: 'o',
    permissions: [{ name: 'spaces.manage', organization: false, siteIds: [], spaces: [], ...grant }],
  })
  const unit = { id: 'u5b', siteId: site, ancestorIds: ['root', 'a', 'p5'] }

  it.each([
    ['toda la organización', { organization: true }, true],
    ['la propiedad del espacio', { siteIds: [site] }, true],
    ['otra propiedad', { siteIds: ['s2'] }, false],
    ['el espacio mismo', { spaces: [{ siteId: site, spaceId: 'u5b' }] }, true],
    ['un ancestro', { spaces: [{ siteId: site, spaceId: 'a' }] }, true],
    ['otra rama', { spaces: [{ siteId: site, spaceId: 'b' }] }, false],
    ['el mismo id en otra propiedad', { spaces: [{ siteId: 's2', spaceId: 'a' }] }, false],
  ])('con alcance de %s', (_, grant, expected) => {
    expect(hasPermissionOnSpace(session(grant), 'spaces.manage', unit)).toBe(expected)
  })

  it('sin el permiso no alcanza', () => {
    expect(hasPermissionOnSpace(session({ organization: true }), 'spaces.read', unit)).toBe(false)
  })
})
