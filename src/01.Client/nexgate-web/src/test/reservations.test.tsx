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

/** Torre Norte con el SUM (con reserva), la pileta (sin reserva), la familia García y una reserva pendiente mañana. */
function building() {
  const site = fake.addSite('Torre Norte')
  const root = fake.addSpace(site.id, 'Torre Norte', 'site')
  const sum = fake.addSpace(site.id, 'SUM', 'common_area', root, true)
  Object.assign(sum, { reservationRequired: true, reservationScope: 'guests' })
  const pool = fake.addSpace(site.id, 'Pileta', 'common_area', root, true)
  const laura = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'García', firstNames: 'Laura' }))
  const ana = fake.addSubject(site.id, '', 'person', personRecord({ lastNames: 'Ruiz', firstNames: 'Ana' }))
  const family = fake.addGroup(site.id, 'Familia García', laura)
  const pending = fake.addReservation(family, sum, at(1, '18:00'), at(1, '20:00'))
  return { site, sum, pool, laura, ana, family, pending }
}

const reservationCard = (name: RegExp) => screen.findByRole('generic', { name })

describe('Reservas de espacios comunes (D-43, D-44)', () => {
  it('muestra la agenda por día con el espacio, la franja, el grupo y el estado', async () => {
    signedInAs('administrator')
    const { site } = building()
    renderApp(`/propiedades/${site.id}/reservas`)

    const card = await reservationCard(/Reserva de SUM a las 18:00/)
    expect(card).toHaveTextContent('18:00–20:00')
    expect(card).toHaveTextContent('Familia García · la pidió García, Laura')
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

  it('pide una reserva a nombre de un grupo, con su titular propuesto', async () => {
    signedInAs('administrator')
    const { site, sum, family, laura } = building()
    const { user } = renderApp(`/propiedades/${site.id}/reservas`)

    await user.click(await screen.findByRole('button', { name: 'Pedir reserva' }))
    const form = screen.getByRole('form', { name: 'Pedir una reserva' })
    await user.selectOptions(within(form).getByLabelText('Espacio'), sum.id)
    await user.selectOptions(within(form).getByLabelText('Ocupación'), family.id)
    expect(within(form).getByLabelText('Quién la pide')).toHaveValue(laura.id)
    fireEvent.change(within(form).getByLabelText('Desde'), { target: { value: `${localDay(3)}T09:00` } })
    fireEvent.change(within(form).getByLabelText('Hasta'), { target: { value: `${localDay(3)}T11:00` } })
    await user.click(within(form).getByRole('button', { name: 'Pedir' }))

    await waitFor(() => expect(fake.reservations).toHaveLength(2))
    expect(fake.reservations[1]).toMatchObject({ spaceId: sum.id, unitId: family.id, startsAt: at(3, '09:00'), status: 'pending' })
    expect(await reservationCard(/a las 09:00/)).toBeInTheDocument()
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

  it('en el detalle de un espacio común se configura la reserva', async () => {
    signedInAs('administrator')
    const { site, pool } = building()
    const { user } = renderApp(`/propiedades/${site.id}/espacios?espacio=${pool.id}`)

    const select = await screen.findByLabelText('Uso del espacio')
    expect(select).toHaveValue('none')
    await user.selectOptions(select, 'everyone')
    await user.click(within(screen.getByRole('region', { name: 'Reserva' })).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(fake.spaces.find((s) => s.id === pool.id)).toMatchObject({ reservationRequired: true, reservationScope: 'everyone' }))
    expect(await screen.findByText('Con reserva')).toBeInTheDocument()
  })
})
