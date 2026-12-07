import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { toSiteInstant, toSiteLocal } from '@/lib/zoned-time'
import { orgA, personRecord, type Role } from './fakeApi'
import { renderApp } from './render'
import { fake } from './setup'

const zone = 'America/Argentina/Cordoba'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

/** Fecha local de la propiedad dentro de `days` días, como `aaaa-mm-dd`. */
function localDay(days: number) {
  return toSiteLocal(new Date(Date.now() + days * 86_400_000).toISOString(), zone).slice(0, 10)
}

const at = (days: number, time: string) => toSiteInstant(`${localDay(days)}T${time}`, zone)

/**
 * Torre Norte con el SUM (con reserva por horas, hasta 8, de 10:00 a 02:00), la pileta (sin reserva), la familia García
 * y una reserva pendiente mañana.
 */
function building() {
  const site = fake.addSite('Torre Norte')
  const root = fake.addSpace(site.id, 'Torre Norte', 'site')
  const sum = fake.addSpace(site.id, 'SUM', 'common_area', root, true)
  Object.assign(sum, {
    reservationRequired: true,
    reservationScope: 'guests',
    reservationUnit: 'hours',
    reservationMax: 8,
    reservationOpensAt: '10:00:00',
    reservationClosesAt: '02:00:00',
  })
  const pool = fake.addSpace(site.id, 'Pileta', 'common_area', root, true)
  const laura = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'García', firstNames: 'Laura', documentNumber: '30111222' }))
  const ana = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'Ruiz', firstNames: 'Ana' }))
  const unit = fake.addSpace(site.id, '5B', 'unit', root)
  const family = fake.addGroup(site.id, laura, unit)
  const pending = fake.addReservation(family, sum, at(1, '18:00'), at(1, '20:00'))
  return { site, root, sum, pool, laura, ana, family, pending }
}

const reservationCard = (name: RegExp) => screen.findByRole('generic', { name })

describe('Reservas de espacios comunes (D-43, D-44, D-46)', () => {
  it('muestra la agenda por día con el espacio, la franja, el grupo y el estado', async () => {
    signedInAs('administrator')
    const { site } = building()
    renderApp(`/propiedades/${site.id}/reservas`)

    const card = await reservationCard(/Reserva de SUM a las 18:00/)
    expect(card).toHaveTextContent('18:00–20:00')
    expect(card).toHaveTextContent('5B · García, Laura · la pidió García, Laura')
    expect(card).toHaveTextContent('Pendiente')
    expect(screen.getAllByRole('link', { name: /Reservas/ }).length).toBeGreaterThan(0)
  })

  it('aprobar y rechazar con motivo cambian el estado', async () => {
    signedInAs('administrator')
    const { site, family, sum } = building()
    const other = fake.addReservation(family, sum, at(2, '10:00'), at(2, '12:00'))
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    const first = await reservationCard(/a las 18:00/)
    await user.click(within(first).getByRole('button', { name: 'Aprobar' }))
    await waitFor(() => expect(within(first).getByText('Aprobada')).toBeInTheDocument())

    const second = await reservationCard(/a las 10:00/)
    await user.click(within(second).getByRole('button', { name: 'Rechazar' }))
    await user.type(within(second).getByLabelText('Motivo del rechazo (opcional)'), 'El SUM está en obra')
    await user.click(within(second).getByRole('button', { name: 'Rechazar reserva' }))

    await waitFor(() => expect(within(second).getByText('Rechazada')).toBeInTheDocument())
    expect(second).toHaveTextContent('Motivo: El SUM está en obra')
    expect(fake.reservations.find((r) => r.id === other.id)!.decisionNote).toBe('El SUM está en obra')
  })

  it('una aprobación que se pisa con otra aprobada muestra el conflicto', async () => {
    signedInAs('administrator')
    const { site, family, sum } = building()
    fake.addReservation(family, sum, at(1, '19:00'), at(1, '21:00'), { status: 'approved' })
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    const pending = await reservationCard(/a las 18:00/)
    await user.click(within(pending).getByRole('button', { name: 'Aprobar' }))

    expect(await within(pending).findByText('Se pisa con otra reserva aprobada del mismo espacio.')).toBeInTheDocument()
  })

  it('suma y quita autorizados de la reserva', async () => {
    signedInAs('administrator')
    const { site, pending, ana } = building()
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    const card = await reservationCard(/a las 18:00/)
    await user.selectOptions(within(card).getByLabelText('Autorizar'), ana.id)
    await user.click(within(card).getByRole('button', { name: 'Autorizar' }))

    const guests = await within(card).findByRole('list', { name: 'Autorizados de la reserva de SUM' })
    expect(guests).toHaveTextContent('Ruiz, Ana')
    expect(fake.reservations.find((r) => r.id === pending.id)!.guestSubjectIds).toEqual([ana.id])

    await user.click(within(guests).getByRole('button', { name: 'Quitar a Ruiz, Ana de la reserva' }))
    await waitFor(() => expect(within(card).getByText('Sin autorizados todavía.')).toBeInTheDocument())
  })

  it('cancelar pide confirmación', async () => {
    signedInAs('administrator')
    const { site } = building()
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    const card = await reservationCard(/a las 18:00/)
    await user.click(within(card).getByRole('button', { name: 'Cancelar reserva' }))
    const dialog = screen.getByRole('alertdialog', { name: '¿Cancelar la reserva de SUM?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar reserva' }))

    await waitFor(() => expect(fake.reservations[0]!.status).toBe('cancelled'))
  })

  it('pide por persona, buscada por documento, y muestra la franja calculada', async () => {
    signedInAs('administrator')
    const { site, sum, family, laura } = building()
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    await user.click(await screen.findByRole('button', { name: 'Pedir reserva' }))
    const form = screen.getByRole('form', { name: 'Pedir una reserva' })
    await user.selectOptions(within(form).getByLabelText('Espacio'), sum.id)
    expect(form).toHaveTextContent('Por horas, hasta 8, de 10:00 a 02:00')
    await user.type(within(form).getByLabelText('Persona'), '30.111')
    await user.click(within(within(form).getByRole('list', { name: 'Personas encontradas' })).getByRole('button', { name: /García, Laura/ }))
    expect(within(form).queryByLabelText('Ocupación')).not.toBeInTheDocument()
    expect(form).toHaveTextContent('Ocupación: 5B · García, Laura')
    fireEvent.change(within(form).getByLabelText('Día'), { target: { value: localDay(3) } })
    await user.selectOptions(within(form).getByLabelText('Desde'), '20')
    await user.selectOptions(within(form).getByLabelText('Horas'), '6')
    expect(within(form).getByRole('status')).toHaveTextContent('de 20:00 a 02:00')
    await user.click(within(form).getByRole('button', { name: 'Pedir' }))

    await waitFor(() => expect(fake.reservations).toHaveLength(2))
    expect(fake.reservations[1]).toMatchObject({
      spaceId: sum.id,
      unitId: family.id,
      requestedBy: laura.id,
      startsAt: at(3, '20:00'),
      endsAt: at(4, '02:00'),
      status: 'pending',
    })
    expect(await reservationCard(/a las 20:00/)).toBeInTheDocument()
  })

  it('con una persona en varias ocupaciones pide elegir una de ellas', async () => {
    signedInAs('administrator')
    const { site, root, sum, laura } = building()
    const office = fake.addGroup(site.id, laura, fake.addSpace(site.id, 'Estudio 1', 'unit', root))
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    await user.click(await screen.findByRole('button', { name: 'Pedir reserva' }))
    const form = screen.getByRole('form', { name: 'Pedir una reserva' })
    await user.selectOptions(within(form).getByLabelText('Espacio'), sum.id)
    await user.type(within(form).getByLabelText('Persona'), 'laura')
    await user.click(within(form).getByRole('button', { name: /García, Laura/ }))
    const groups = within(form).getByLabelText('Ocupación')
    expect(within(groups).getAllByRole('option').map((o) => o.textContent)).toEqual(['Elegí una ocupación', '5B · García, Laura', 'Estudio 1 · García, Laura'])
    await user.selectOptions(groups, office.id)
    fireEvent.change(within(form).getByLabelText('Día'), { target: { value: localDay(3) } })
    await user.selectOptions(within(form).getByLabelText('Desde'), '10')
    await user.selectOptions(within(form).getByLabelText('Horas'), '2')
    await user.click(within(form).getByRole('button', { name: 'Pedir' }))

    await waitFor(() => expect(fake.reservations).toHaveLength(2))
    expect(fake.reservations[1]).toMatchObject({ unitId: office.id })
  })

  it('ofrece solo las horas del horario y lo que entra antes del cierre', async () => {
    signedInAs('administrator')
    const { site, sum } = building()
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    await user.click(await screen.findByRole('button', { name: 'Pedir reserva' }))
    const form = screen.getByRole('form', { name: 'Pedir una reserva' })
    await user.selectOptions(within(form).getByLabelText('Espacio'), sum.id)
    const starts = within(within(form).getByLabelText('Desde')).getAllByRole('option').slice(1).map((o) => o.textContent)
    expect(starts[0]).toBe('10:00')
    expect(starts.at(-1)).toBe('01:00')
    expect(starts).not.toContain('02:00')
    expect(starts).not.toContain('09:00')
    await user.selectOptions(within(form).getByLabelText('Desde'), '22')

    const hours = within(within(form).getByLabelText('Horas')).getAllByRole('option').slice(1).map((o) => o.textContent)
    expect(hours).toEqual(['1 hora', '2 horas', '3 horas', '4 horas'])
  })

  it('a una persona sin ocupación no la deja pedir', async () => {
    signedInAs('administrator')
    const { site, sum } = building()
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    await user.click(await screen.findByRole('button', { name: 'Pedir reserva' }))
    const form = screen.getByRole('form', { name: 'Pedir una reserva' })
    await user.selectOptions(within(form).getByLabelText('Espacio'), sum.id)
    await user.type(within(form).getByLabelText('Persona'), 'Ruiz')
    await user.click(within(form).getByRole('button', { name: /Ruiz, Ana/ }))

    expect(form).toHaveTextContent('La persona no integra ninguna ocupación de la propiedad')
    expect(within(form).getByRole('button', { name: 'Pedir' })).toBeDisabled()
  })

  it('el formulario marca los datos que faltan', async () => {
    signedInAs('administrator')
    const { site } = building()
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    await user.click(await screen.findByRole('button', { name: 'Pedir reserva' }))
    const form = screen.getByRole('form', { name: 'Pedir una reserva' })
    await user.click(within(form).getByRole('button', { name: 'Pedir' }))

    expect(within(form).getAllByText('Este dato es obligatorio.')).toHaveLength(5)
    expect(fake.reservations).toHaveLength(1)
  })

  it('sin espacios con reserva explica dónde configurarla', async () => {
    signedInAs('administrator')
    const site = fake.addSite('Torre Sur')
    fake.addSpace(site.id, 'Torre Sur', 'site')
    renderApp(`/propiedades/${site.id}/reservas`)

    expect(await screen.findByText('Ningún espacio común requiere reserva.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pedir reserva' })).not.toBeInTheDocument()
  })

  it('con solo lectura se ve la agenda sin acciones', async () => {
    signedInAs('guard')
    const { site } = building()
    renderApp(`/propiedades/${site.id}/reservas`)

    const card = await reservationCard(/a las 18:00/)
    expect(within(card).queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pedir reserva' })).not.toBeInTheDocument()
  })

  it('en el detalle de un espacio común se configuran la reserva y sus reglas de tiempo', async () => {
    signedInAs('administrator')
    const { site, pool } = building()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${pool.id}`)

    const select = await screen.findByLabelText('Uso del espacio')
    expect(select).toHaveValue('none')
    await user.selectOptions(select, 'everyone')
    const region = screen.getByRole('region', { name: 'Reserva' })
    await user.selectOptions(within(region).getByLabelText('Se reserva'), 'hours')
    await user.clear(within(region).getByLabelText('Máximo'))
    await user.type(within(region).getByLabelText('Máximo'), '8')
    await user.selectOptions(within(region).getByLabelText('Desde'), '10')
    await user.selectOptions(within(region).getByLabelText('Hasta'), '2')
    expect(region).toHaveTextContent('El horario pasa la medianoche')
    await user.click(within(region).getByRole('button', { name: 'Guardar' }))

    await waitFor(() =>
      expect(fake.spaces.find((s) => s.id === pool.id)).toMatchObject({
        reservationRequired: true,
        reservationScope: 'everyone',
        reservationUnit: 'hours',
        reservationMax: 8,
        reservationOpensAt: '10:00:00',
        reservationClosesAt: '02:00:00',
      }),
    )
    expect(await screen.findByText('Con reserva')).toBeInTheDocument()
    expect(await within(region).findByText(/Por horas, hasta 8, de 10:00 a 02:00/)).toBeInTheDocument()
  })

  it('un máximo fuera de rango no se guarda', async () => {
    signedInAs('administrator')
    const { site, pool } = building()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${pool.id}`)

    await user.selectOptions(await screen.findByLabelText('Uso del espacio'), 'guests')
    const region = screen.getByRole('region', { name: 'Reserva' })
    await user.clear(within(region).getByLabelText('Máximo'))
    await user.type(within(region).getByLabelText('Máximo'), '30')

    expect(region).toHaveTextContent('De 1 a 24 horas.')
    expect(within(region).getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })
})
