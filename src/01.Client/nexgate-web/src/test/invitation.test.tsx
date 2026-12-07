import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA, orgB } from './fakeApi'
import { location, renderApp } from './render'
import { fake } from './setup'

const Password = 'una-contraseña-larga'

describe('Aceptar una invitación', () => {
  it('con una cuenta nueva elige la contraseña y pasa al inicio de sesión', async () => {
    const invitation = fake.addInvitation('nueva@nexgate.test')
    const { user } = renderApp(`/invitacion#token=${invitation.token}`)

    const form = await screen.findByRole('form', { name: 'Crear la cuenta' })
    await user.type(within(form).getByLabelText('Contraseña'), Password)
    await user.type(within(form).getByLabelText('Repetí la contraseña'), Password)
    await user.click(within(form).getByRole('button', { name: 'Crear cuenta y aceptar' }))

    expect(await screen.findByRole('heading', { name: 'Cuenta creada' })).toBeInTheDocument()
    expect(fake.createdAccounts).toEqual([{ email: 'nueva@nexgate.test', password: Password }])
    expect(invitation.used).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    expect(await screen.findByRole('button', { name: 'Ingresar' })).toBeInTheDocument()
  })

  it('las contraseñas distintas no se envían', async () => {
    const invitation = fake.addInvitation('nueva@nexgate.test')
    const { user } = renderApp(`/invitacion#token=${invitation.token}`)

    const form = await screen.findByRole('form', { name: 'Crear la cuenta' })
    await user.type(within(form).getByLabelText('Contraseña'), Password)
    await user.type(within(form).getByLabelText('Repetí la contraseña'), `${Password}x`)
    await user.click(within(form).getByRole('button', { name: 'Crear cuenta y aceptar' }))

    expect(within(form).getByText('Las contraseñas no coinciden.')).toBeInTheDocument()
    expect(invitation.used).toBe(false)
  })

  it('una contraseña corta se marca antes de enviar', async () => {
    const invitation = fake.addInvitation('nueva@nexgate.test')
    const { user } = renderApp(`/invitacion#token=${invitation.token}`)

    const form = await screen.findByRole('form', { name: 'Crear la cuenta' })
    await user.type(within(form).getByLabelText('Contraseña'), 'corta')
    await user.click(within(form).getByRole('button', { name: 'Crear cuenta y aceptar' }))

    expect(within(form).getByText('La contraseña tiene que tener al menos 12 caracteres.')).toBeInTheDocument()
  })

  it('si el correo ya tiene cuenta pide iniciar sesión y acepta con ella', async () => {
    const invitation = fake.addInvitation(fake.email, { organizationId: orgB.id })
    const { user } = renderApp(`/invitacion#token=${invitation.token}`)

    const form = await screen.findByRole('form', { name: 'Crear la cuenta' })
    await user.type(within(form).getByLabelText('Contraseña'), Password)
    await user.type(within(form).getByLabelText('Repetí la contraseña'), Password)
    await user.click(within(form).getByRole('button', { name: 'Crear cuenta y aceptar' }))

    const signIn = await screen.findByRole('form', { name: 'Iniciar sesión para aceptar' })
    expect(signIn).toHaveTextContent('ya tiene una cuenta')
    expect(invitation.used).toBe(false)
    await user.type(within(signIn).getByLabelText('Correo electrónico'), fake.email)
    await user.type(within(signIn).getByLabelText('Contraseña'), fake.password)
    await user.click(within(signIn).getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByText(`Vas a aceptar con la cuenta ${fake.email}.`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Aceptar invitación' }))

    await waitFor(() => expect(fake.activeOrganization).toBe(orgB.id))
    expect(fake.organizations).toEqual([orgA, orgB])
    expect(invitation.used).toBe(true)
    await waitFor(() => expect(location.current).toBe('/'))
  })

  it('un enlace usado, vencido o inválido muestra un único mensaje', async () => {
    const used = fake.addInvitation('nueva@nexgate.test', { used: true })
    const { user } = renderApp(`/invitacion#token=${used.token}`)

    const form = await screen.findByRole('form', { name: 'Crear la cuenta' })
    await user.type(within(form).getByLabelText('Contraseña'), Password)
    await user.type(within(form).getByLabelText('Repetí la contraseña'), Password)
    await user.click(within(form).getByRole('button', { name: 'Crear cuenta y aceptar' }))

    expect(await screen.findByText('El enlace no es válido, ya se usó o venció. Pedí una invitación nueva a quien te invitó.')).toBeInTheDocument()
    expect(fake.createdAccounts).toEqual([])
  })

  it('sin token en el enlace muestra el mismo mensaje', async () => {
    renderApp('/invitacion')

    expect(await screen.findByText(/El enlace no es válido/)).toBeInTheDocument()
  })

  it('quita el token de la dirección apenas lo lee', async () => {
    const invitation = fake.addInvitation('nueva@nexgate.test')
    renderApp(`/invitacion#token=${invitation.token}`)

    await screen.findByRole('form', { name: 'Crear la cuenta' })
    await waitFor(() => expect(location.hash).toBe(''))
    expect(location.current).toBe('/invitacion')
  })
})
