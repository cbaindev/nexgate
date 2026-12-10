import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { orgA } from './fakeApi'
import { navigationNames, renderApp } from './render'
import { fake } from './setup'

function signedInAs(role: 'administrator' | 'guard' | 'resident', platformOperator = false) {
  fake.roles[orgA.id] = role
  fake.platformOperator = platformOperator
  fake.sessionValid = true
  fake.activeOrganization = orgA.id
}

describe('Navegación por permisos', () => {
  it('el administrador ve todas las secciones de la organización y no la de plataforma', async () => {
    signedInAs('administrator')
    renderApp()

    expect(await navigationNames()).toEqual(['Inicio', 'Propiedades', 'Miembros', 'Categorías del árbol', 'Registro de operaciones'])
  })

  it('el guardia no ve miembros, pero sí las categorías del árbol (lee espacios)', async () => {
    signedInAs('guard')
    renderApp()

    expect(await navigationNames()).toEqual(['Inicio', 'Propiedades', 'Categorías del árbol', 'Registro de operaciones'])
  })

  it('el residente ve el inicio, las propiedades y sus operaciones', async () => {
    signedInAs('resident')
    renderApp()

    expect(await navigationNames()).toEqual(['Inicio', 'Propiedades', 'Registro de operaciones'])
  })

  it('el operador de plataforma ve plataforma', async () => {
    signedInAs('resident', true)
    renderApp()

    expect(await navigationNames()).toContain('Plataforma')
  })

  it('una sección sin permiso por dirección muestra "sin permiso" y no pide datos', async () => {
    signedInAs('resident')
    const site = fake.addSite('Torre Norte')
    renderApp(`/propiedades/${site.id}/dispositivos`)

    expect(await screen.findByText('No tenés permiso para ver esta sección.')).toBeInTheDocument()
    expect(fake.requests.filter((r) => !r.endsWith('/sites'))).toEqual([])
  })

  it('una dirección inexistente muestra "página no encontrada"', async () => {
    signedInAs('administrator')
    renderApp('/no-existe')

    expect(await screen.findByText('No existe la página que buscás.')).toBeInTheDocument()
  })
})
