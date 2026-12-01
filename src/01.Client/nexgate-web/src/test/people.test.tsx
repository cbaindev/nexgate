import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { orgA, type PersonRecord, personRecord, type Role } from './fakeApi'
import { location, renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: Role) {
  fake.roles[orgA.id] = role
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

const form = (name: string) => screen.getByRole('form', { name })
const group = (container: HTMLElement, name: string) => within(container).getByRole('group', { name })

async function openNewPerson(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: /^(Nueva persona|Cargar la primera persona)$/ }))
  return form('Nueva persona')
}

/** Completa la ficha en el formulario con los datos de la persona (cambios directos: tipear todo es lento). */
async function fill(user: UserEvent, container: HTMLElement, record: PersonRecord) {
  const field = (label: string | RegExp) => within(container).getByLabelText(label)
  const set = (label: string | RegExp, value: string) => fireEvent.change(field(label), { target: { value } })
  await user.selectOptions(field('Tipo de documento'), record.documentType!)
  await user.selectOptions(field('País emisor'), record.issuingCountry!)
  set('Número de documento', record.documentNumber!)
  set('Apellidos', record.lastNames!)
  set('Nombres', record.firstNames!)
  set('Fecha de nacimiento', record.birthDate!)
  await user.selectOptions(field('Sexo'), record.sex!)
  await user.selectOptions(field('Nacionalidad'), record.nationality!)
  set('Teléfono', record.phone!)
  set('Correo', record.email!)
  set('Calle', record.address!.street!)
  set(/^Número$/, record.address!.number!)
  set('Localidad', record.address!.city!)
  set('Provincia o estado', record.address!.province!)
}

function site() {
  const s = fake.addSite('Torre Norte')
  fake.addSpace(s.id, 'Torre Norte', 'site')
  return s
}

describe('Ficha de la persona', () => {
  it('el alta pide la ficha en secciones y marca cada dato obligatorio que falta junto al campo', async () => {
    signedInAs('administrator')
    const s = site()
    const { user } = renderApp(`/propiedades/${s.id}/permisos`)

    const person = await openNewPerson(user)
    for (const name of ['Documento', 'Persona', 'Contacto', 'Domicilio']) {
      expect(group(person, name)).toBeInTheDocument()
    }
    expect(within(person).getByLabelText('País emisor')).toHaveValue('AR')
    expect(within(person).getByLabelText('Nacionalidad')).toHaveValue('AR')
    expect(within(group(person, 'Domicilio')).getByLabelText('Piso (opcional)')).toBeInTheDocument()
    expect(within(person).getAllByRole('option', { name: 'Uruguay' }).length).toBeGreaterThan(0)

    await user.click(within(person).getByRole('button', { name: 'Guardar' }))

    expect(within(person).getByLabelText('Apellidos')).toHaveAccessibleDescription('Este dato es obligatorio.')
    expect(within(person).getByLabelText('Calle')).toHaveAccessibleDescription('Este dato es obligatorio.')
    expect(within(person).getByLabelText('Sexo')).toHaveAttribute('aria-invalid', 'true')
    expect(within(person).getByLabelText('Piso (opcional)')).toHaveAttribute('aria-invalid', 'false')
    await waitFor(() => expect(within(person).getByLabelText('Número de documento')).toHaveFocus())
    expect(fake.personBodies).toHaveLength(0)
  })

  it('valida el DNI y la fecha de nacimiento antes de enviar', async () => {
    signedInAs('administrator')
    const s = site()
    const { user } = renderApp(`/propiedades/${s.id}/permisos`)
    const person = await openNewPerson(user)

    await user.type(within(person).getByLabelText('Número de documento'), '30A12')
    await user.type(within(person).getByLabelText('Fecha de nacimiento'), '2999-01-01')
    await user.click(within(person).getByRole('button', { name: 'Guardar' }))

    expect(within(person).getByText('El DNI tiene de 7 a 8 dígitos.')).toBeInTheDocument()
    expect(within(person).getByText('La fecha tiene que estar entre 1900 y hoy.')).toBeInTheDocument()
  })

  it('registra a la persona con su ficha completa y la muestra con "Apellidos, Nombres" y su documento', async () => {
    signedInAs('administrator')
    const s = site()
    const { user } = renderApp(`/propiedades/${s.id}/permisos`)
    const person = await openNewPerson(user)
    const record = personRecord({ lastNames: 'Quiroga', firstNames: 'Juan Martín', sex: 'M', documentNumber: '28.555.111' })

    await fill(user, person, record)
    await user.click(within(person).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('heading', { name: 'Quiroga, Juan Martín' })).toBeInTheDocument()
    expect(screen.getByText(/^DNI 28\.555\.111 · Argentina/)).toBeInTheDocument()
    const sent = fake.personBodies.at(-1) as { alias: string | null; person: PersonRecord }
    expect(sent.alias).toBeNull()
    expect(sent.person).toMatchObject({
      documentType: 'dni',
      issuingCountry: 'AR',
      lastNames: 'Quiroga',
      firstNames: 'Juan Martín',
      birthDate: '1985-04-12',
      sex: 'M',
      address: { street: 'Av. Colón', number: '1234', floor: null, apartment: null, postalCode: null, country: 'AR' },
    })
  })

  it('al escribir un documento que ya está en el padrón completa la ficha y avisa que es la misma persona', async () => {
    signedInAs('administrator')
    const s = site()
    const other = fake.addSite('Barrio Las Lomas')
    fake.addSubject(other.id, '', 'person', personRecord({ lastNames: 'Ríos', firstNames: 'Marta', documentNumber: '20111222', phone: '+54 11 4000-0000' }))
    const { user } = renderApp(`/propiedades/${s.id}/permisos`)
    const person = await openNewPerson(user)

    await user.type(within(person).getByLabelText('Número de documento'), '20.111.222')
    await user.tab()

    expect(await within(person).findByText(/Esta persona ya está registrada en Nexgate/)).toBeInTheDocument()
    expect(within(person).getByLabelText('Apellidos')).toHaveValue('Ríos')
    expect(within(person).getByLabelText('Teléfono')).toHaveValue('+54 11 4000-0000')
    expect(fake.lookups).toEqual([{ documentType: 'dni', issuingCountry: 'AR', documentNumber: '20111222' }])

    await user.click(within(person).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('heading', { name: 'Ríos, Marta' })).toBeInTheDocument()
    expect(fake.people).toHaveLength(1)
  })

  it('si se buscan demasiados documentos muestra el mensaje del servidor', async () => {
    signedInAs('administrator')
    const s = site()
    fake.lookupStatus = 429
    const { user } = renderApp(`/propiedades/${s.id}/permisos`)
    const person = await openNewPerson(user)

    await user.type(within(person).getByLabelText('Número de documento'), '20111222')
    await user.tab()

    expect(await within(person).findByText('Demasiados intentos. Probá de nuevo en un minuto.')).toBeInTheDocument()
  })

  it('la misma persona dos veces en la propiedad muestra el mensaje del servidor', async () => {
    signedInAs('administrator')
    const s = site()
    const record = personRecord({ lastNames: 'Ríos', firstNames: 'Marta', documentNumber: '20111222' })
    fake.addSubject(s.id, '', 'person', record)
    const { user } = renderApp(`/propiedades/${s.id}/permisos`)
    const person = await openNewPerson(user)

    await fill(user, person, record)
    await user.click(within(person).getByRole('button', { name: 'Guardar' }))

    expect(await within(person).findByText('Esta persona ya tiene un sujeto en la propiedad.')).toBeInTheDocument()
  })

  it('el administrador ve la ficha completa y la corrige sabiendo que el cambio vale para todas las organizaciones', async () => {
    signedInAs('administrator')
    const s = site()
    const subject = fake.addSubject(s.id, '', 'person', personRecord({ lastNames: 'Ríos', firstNames: 'Marta', documentNumber: '20111222' }))
    const { user } = renderApp(`/propiedades/${s.id}/permisos?sujeto=${subject.id}`)

    const record = (await screen.findByRole('heading', { name: 'Ficha' })).closest('section')!
    expect(await within(record).findByText('+54 351 555-0101')).toBeInTheDocument()
    expect(within(record).getByText('12/04/1985')).toBeInTheDocument()
    expect(within(record).getByText('Femenino')).toBeInTheDocument()
    expect(within(record).getByText('Av. Colón 1234, piso 5 depto. B, 5000 Córdoba, Córdoba, Argentina')).toBeInTheDocument()

    await user.click(within(record).getByRole('button', { name: 'Corregir' }))
    const correction = form('Corregir la ficha')
    expect(within(correction).getByText(/los cambios se ven en todas las organizaciones/)).toBeInTheDocument()
    await user.clear(within(correction).getByLabelText('Teléfono'))
    await user.type(within(correction).getByLabelText('Teléfono'), '+54 9 351 600-0000')
    await user.click(within(correction).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(screen.queryByRole('form', { name: 'Corregir la ficha' })).not.toBeInTheDocument())
    expect(await within(record).findByText('+54 9 351 600-0000')).toBeInTheDocument()
    expect(fake.people[0]!.record.phone).toBe('+54 9 351 600-0000')
    expect(fake.lookups).toHaveLength(0)
  })

  it('el guardia ve solo el nombre y el documento', async () => {
    signedInAs('guard')
    const s = site()
    const subject = fake.addSubject(s.id, '', 'person', personRecord({ lastNames: 'Ríos', firstNames: 'Marta', documentNumber: '20111222' }))
    renderApp(`/propiedades/${s.id}/permisos?sujeto=${subject.id}`)

    expect(await screen.findByRole('heading', { name: 'Ríos, Marta' })).toBeInTheDocument()
    expect(screen.getByText('DNI 20.111.222 · Argentina')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Ficha' })).not.toBeInTheDocument()
    expect(screen.queryByText('+54 351 555-0101')).not.toBeInTheDocument()
    expect(fake.requests.some((r) => r.endsWith('/person'))).toBe(false)
  })

  it('un sujeto anterior al padrón muestra la ficha incompleta y el administrador la completa', async () => {
    signedInAs('administrator')
    const s = site()
    const legacy = fake.addSubject(s.id, 'Delivery', 'anonymous')
    const { user } = renderApp(`/propiedades/${s.id}/permisos?sujeto=${legacy.id}`)

    const section = (await screen.findByRole('heading', { name: 'Ficha' })).closest('section')!
    expect(within(section).getByText(/se cargó antes del padrón/)).toBeInTheDocument()
    expect(screen.getAllByText('Ficha incompleta').length).toBeGreaterThan(0)

    await user.click(within(section).getByRole('button', { name: 'Completar ficha' }))
    const completion = form('Completar la ficha')
    await fill(user, completion, personRecord({ lastNames: 'Acosta', firstNames: 'Luis' }))
    await user.click(within(completion).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('heading', { name: 'Acosta, Luis' })).toBeInTheDocument()
    expect(fake.subjects.find((x) => x.id === legacy.id)).toMatchObject({ recordComplete: true })
  })

  it('el guardia ve la ficha incompleta sin la acción de completarla', async () => {
    signedInAs('guard')
    const s = site()
    const legacy = fake.addSubject(s.id, 'Delivery', 'anonymous')
    renderApp(`/propiedades/${s.id}/permisos?sujeto=${legacy.id}`)

    expect(await screen.findByText(/se cargó antes del padrón/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Completar ficha' })).not.toBeInTheDocument()
  })

  it('los datos de la ficha no quedan en la dirección, el almacenamiento ni la consola', async () => {
    signedInAs('administrator')
    const s = site()
    const subject = fake.addSubject(s.id, '', 'person', personRecord({ lastNames: 'Ríos', firstNames: 'Marta', documentNumber: '20111222' }))
    const logged: unknown[] = []
    const original = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug }
    for (const level of Object.keys(original) as (keyof typeof original)[]) {
      console[level] = (...args: unknown[]) => logged.push(...args)
    }
    try {
      const { user } = renderApp(`/propiedades/${s.id}/permisos?sujeto=${subject.id}`)
      const record = (await screen.findByRole('heading', { name: 'Ficha' })).closest('section')!
      await within(record).findByText('+54 351 555-0101')
      await user.click(within(record).getByRole('button', { name: 'Corregir' }))
      await user.click(within(form('Corregir la ficha')).getByRole('button', { name: 'Guardar' }))
      await waitFor(() => expect(screen.queryByRole('form', { name: 'Corregir la ficha' })).not.toBeInTheDocument())
    } finally {
      Object.assign(console, original)
    }

    const stored = [...Object.values(localStorage), ...Object.values(sessionStorage)].join(' ')
    const consoleText = logged.map((x) => (typeof x === 'string' ? x : JSON.stringify(x) ?? String(x))).join(' ')
    for (const value of ['20111222', 'Ríos', '555-0101', 'ana@ejemplo.test', 'Colón', '1985-04-12']) {
      expect(location.current).not.toContain(value)
      expect(stored).not.toContain(value)
      expect(consoleText).not.toContain(value)
    }
  })
})
