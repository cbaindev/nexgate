# 08 Plan de cambios y flujo de trabajo con OpenSpec

Todo el desarrollo se hace con **OpenSpec** (desarrollo guiado por especificaciones): primero se acuerda *qué* construir en un cambio con propuesta, specs, diseño y tareas, y recién después se implementa.

## Cómo se usa

El flujo de OpenSpec lo maneja Claude desde la conversación: pedís "proponé el cambio X" o "implementá el cambio Y" y se ejecuta la CLI `openspec`, se escriben los artefactos y el código, y se sincroniza todo con esta carpeta. No hace falta instalar nada ni usar Claude Code.

| Paso | Qué pasa |
|---|---|
| 1. Explorar (opcional) | Se piensa la idea antes de comprometerse |
| 2. Proponer | Se generan proposal, specs, design y tasks. Se revisan y se ajustan |
| 3. Implementar | Se implementan las tareas y se van tildando, con build y tests en verde |
| 4. Archivar | Los specs del cambio se fusionan en `openspec/specs/` |

Opcional, para consultar el estado desde tu terminal (Node.js 20.19 o superior): `npm install -g @fission-ai/openspec@latest`, y luego `openspec list`, `openspec list --specs`, `openspec status --change <nombre>`, `openspec validate --strict` y `openspec view`.

## Reglas del proyecto

- **Un cambio por vez en implementación**, con alcance chico (idealmente de una a tres sesiones de trabajo).
- Cada propuesta cita los **IDs de decisión** de [01 Decisiones](01-decisiones.md).
- Si una decisión cambia, se actualiza `docs/01-decisiones.md` y se ajusta el cambio afectado.
- Los specs describen **comportamiento observable**; lo técnico va en `design.md`.
- Los documentos 02 a 07 son el diseño de referencia. Al archivar un cambio, si el comportamiento difiere de lo documentado, se corrige el documento.
- El contexto y las reglas por artefacto viven en `openspec/config.yaml`.

## Plan de cambios

El estado de cada cambio se ve con `openspec list`. Los nombres son propuestos y se pueden ajustar al proponerlos.

### Fase 1: prototipo técnico

| # | Cambio | Capacidades (specs) | Decisiones |
|---|---|---|---|
| 1 | `add-solution-foundation` (**implementado y archivado**) | `platform-api` | D-27, D-28, D-30 |
| 1b | `adopt-smt-layout-and-controllers` (**implementado y archivado**): estructura en capas numeradas al estilo SMT y API con controllers | `platform-api` | D-27, D-32, D-33 |
| 2 | `add-tenancy-and-isolation` (**implementado y archivado**, en paralelo a 1b sobre la estructura anterior) | `tenancy/organizations-and-sites`, `tenancy/tenant-isolation` | D-02, D-28 |
| 3 | `add-identity-and-roles` (**implementado y archivado**, ídem) | `identity/authentication`, `identity/role-scopes` | D-03, D-04, D-05 |
| 3b | `add-openapi-contract` (agregado; **implementado y archivado**, ídem: contrato OpenAPI y Swagger UI) | `platform-api` | D-29, D-34 |
| 3c | `integrate-modules-into-layers` (agregado; **implementado y archivado**): lleva Tenancy, Identity y el contrato OpenAPI a la estructura de 1b, con controllers y sin cambios de contrato | `platform-api` | D-32, D-33, D-34 |
| 4 | `add-spaces-and-access-points` (**implementado y archivado**): módulo Spaces con el árbol de espacios, los puntos de acceso, el camino a un destino y los permisos `spaces.read` y `spaces.manage` | `space-tree`, `access-points`, `role-scopes` | D-06, D-09 |
| 4b | `add-space-scoped-roles` (agregado; **implementado y archivado**): rol con alcance de espacio que cubre su subárbol (D-03), separado del cambio 4 porque modifica Identity entero | `role-scopes`, `organization-membership`, `organizations-and-sites`, `space-tree`, `access-points` | D-03 |
| 5 | `add-access-evaluator` (**implementado y archivado**): sujetos mínimos (Occupancy, adelantados), horarios, credenciales con HMAC por propiedad, otorgamientos, política compilada por punto de acceso, decisión y simulación, con vectores de prueba compartidos con el firmware | `subjects`, `access-grants`, `policy-compilation`, `access-evaluation`, `role-scopes`, `space-tree`, `access-points` | D-13, D-15 |
| 6 | `add-device-sync-protocol` (**implementado y archivado**): alta y reclamo de dispositivos con certificado de cliente, política firmada por dispositivo con versión monotónica, latido e ingesta idempotente de eventos con descuento de usos, por HTTPS (MQTT queda para después) | `device-provisioning`, `policy-sync`, `event-ingestion`, `role-scopes`, `access-points` | D-30, D-35 |
| 7 | `add-admin-panel-shell` (**implementado y archivado**): base de la SPA progresiva con sesión en cookie httpOnly, organización activa, navegación por permisos, cliente generado del contrato, PWA instalable y la pantalla de propiedades | `admin-shell`, `authentication` | D-05, D-29, D-34 |
| 7b | `add-spaces-screens` (agregado; el panel mínimo se partió en 7b, 7d, 7e y 7f; **implementado y archivado**): pantalla de espacios y puertas, con el selector de propiedad que comparten las secciones por propiedad, el árbol de espacios, las puertas y el camino de acceso a cada espacio | `admin-shell` | D-05, D-29 |
| 7c | `refine-admin-panel-design` (agregado, pedido del usuario; **implementado y archivado**): la SPA más moderna y profesional. Paleta índigo, tipografía Inter servida desde el build, logo e íconos nuevos, sistema de diseño sobre los tokens de shadcn/ui con prueba de contraste AA, tema claro, oscuro o del sistema con selector, barra lateral fija con grupos, inicio de sesión con panel de marca, estados vacíos ilustrados, esqueletos de carga y microanimaciones que respetan el movimiento reducido. Va antes que 7b, así las pantallas nuevas nacen con el diseño final | `admin-shell` | D-29 |
| 7d | `add-access-screens` (agregado; **implementado y archivado**): pantalla de accesos con sujetos, credenciales, horarios, otorgamientos y la simulación de una decisión en una puerta | `admin-shell` | D-05, D-29 |
| 7e | `add-device-and-event-screens` (agregado; **implementado y archivado**): pantallas de dispositivos (alta, código de reclamo, puertas que controla, revocación y estado) y de eventos de acceso | `admin-shell` | D-05, D-29 |
| 7f | `add-members-screen` (agregado): pantalla de miembros con invitaciones y roles con alcance, y la página para aceptar una invitación; **implementado y archivado** | `admin-shell` | D-05, D-29 |
| 7g | `rename-site-to-property` (agregado, pedido del usuario; **implementado y archivado**): "Sitio" pasa a ser "Propiedad" en la interfaz, la documentación y los specs; el código y la API siguen con `Site` | `admin-shell`, `organizations-and-sites` | D-37 |
| 7h | `add-property-root-space` (agregado, pedido del usuario; **implementado y archivado**): la raíz del árbol se crea, se renombra y se elimina con la propiedad; se suma eliminar una propiedad | `organizations-and-sites`, `space-tree` | D-06, D-38 |
| 7i | `add-property-navigation` (agregado, pedido del usuario; **implementado y archivado**): se entra a una propiedad y adentro están espacios y puertas, accesos, dispositivos y eventos, sin elegir el sitio en cada sección | `admin-shell` | D-05, D-39 |
| 7j | `add-entry-methods` (agregado, pedido del usuario; **implementado y archivado**): las credenciales pasan a ser métodos de ingreso con todos los tipos previstos, y el número de documento funciona ligado al padrón | `access-grants`, `policy-compilation`, `access-evaluation`, `person-registry`, `admin-shell` | D-36, D-40 |

### Fase 2: MVP edificios

| # | Cambio | Capacidades (specs) | Decisiones |
|---|---|---|---|
| 8 | `add-people-registry` (adelantado antes de 7f, pedido del usuario: ficha completa de cada persona en un padrón global compartido, también para invitados; **implementado y archivado**) | `person-registry`, `subjects`, `role-scopes`, `admin-shell` | D-21, D-22, D-25 |
| 9 | `add-occupancy-model` (el registro mínimo de sujetos ya existe, de `add-access-evaluator`: este cambio lo completa; suma **grupos** —hoy "ocupaciones", D-45— con titular, co-titular y delegación de la gestión, y la visibilidad de los permisos del grupo, D-41 y D-42; **implementado y archivado**) | `groups`, `access-grants`, `admin-shell` | D-06, D-07, D-41, D-42 |
| 9b | `add-occupancy-access-templates` (agregado al proponer 9, para que quede chico): ocupaciones con rol (propietario, inquilino), propietario con inquilino y plantillas de acceso por rol (acceso a zonas comunes, puerta de la unidad, derecho a invitar) | `occupancy/role-access-templates`, `groups`, `access-grants` | D-10, D-11 |
| 10 | `add-resident-onboarding` | `occupancy/resident-registration` | D-07 |
| 11 | `add-guest-invitations` | `access/invitations`, `occupancy/contact-book`, `access/path-derivation` | D-08, D-09, D-14, D-15, D-23 |
| 11b | `add-common-space-reservations` (agregado, pedido del usuario; se adelanta antes del 11 y no depende de él: los autorizados son personas registradas, y las invitaciones se van a colgar de una reserva cuando existan): espacios comunes que requieren reserva (solo para invitados o para todos, por espacio), pedido de turnos por grupo, aprobación del administrador y autorizaciones que valen solo dentro de la reserva; **implementado y archivado** | `occupancy/reservations`, `access/invitations`, `space-tree`, `admin-shell` | D-19, D-43, D-44 |
| 11c | `rename-occupancy-and-permissions` (agregado, pedido del usuario; va antes de 11d para que las reservas nazcan con los nombres nuevos): "Grupo" pasa a "Ocupación" y la sección "Accesos" a "Permisos", solo en la interfaz y la documentación; **implementado y archivado** | `admin-shell` | D-45 |
| 11d | `refine-reservation-requests` (agregado, pedido del usuario al revisar 11b): la reserva se pide para una persona del padrón, buscada por nombre o documento, y la ocupación sale de ella; cada espacio define unidad (horas o días), máximo y horario habilitado, y se elige día, hora de inicio y cantidad; **implementado y archivado** | `occupancy/reservations`, `space-tree`, `admin-shell` | D-46 |
| 11e | `define-occupancies-in-spaces` (agregado, pedido del usuario): las ocupaciones se cargan al definir el espacio, sin tipo ni nombre, y la sección "Ocupaciones" sale de la navegación; integrantes, delegaciones y permisos se gestionan desde el detalle del espacio; **implementado y archivado** | `groups`, `admin-shell` | D-06, D-47 |
| 11f | `unify-access-points-in-space-tree` (agregado, pedido del usuario): las puertas se ven y se cargan en el árbol de espacios, debajo del espacio al que dan acceso, con un solo selector de tipos de espacio y de puerta; sale la pestaña "Puertas"; **implementado y archivado** | `admin-shell` | D-48 |
| 11g | `order-space-tree-by-weight` (agregado, pedido del usuario): cada espacio y puerta tiene un peso (raíz 0, resto de 1 a 99, por omisión el de su tipo) que ordena a los hermanos del árbol, espacios y puertas juntos; **implementado y archivado** | `space-tree`, `access-points`, `admin-shell` | D-49 |
| 11h | `categorize-space-tree-order` (agregado, pedido del usuario): categorías del árbol por organización, con nombre y peso, que reemplazan al peso de cada elemento; posición opcional dentro de la categoría; nuevo tipo Estacionamiento separado de Cochera; ayuda al crear una puerta; **implementado y archivado** | `space-categories`, `space-tree`, `access-points`, `admin-shell` | D-50 |
| 11i | `require-grant-authorizer-and-entries` (agregado, pedido del usuario): todo permiso que concede acceso es una autorización con autorizante (la administración o un integrante de una ocupación, limitado a sus espacios y los comunes), uno o varios espacios y las puertas de ingreso elegidas por tramo del camino; solo abren las puertas elegidas; se borran los permisos manuales de concesión anteriores; **propuesto** | `access-grants`, `admin-shell` | D-51, D-15 |
| 11j | `cascade-space-deletion` (agregado, pedido del usuario): el administrador de la organización o de la propiedad borra un espacio con todo lo que contiene (descendientes, puertas, permisos, vínculos de ocupación, reservas, roles), con advertencia y confirmación por nombre; los dispositivos quedan libres y los eventos se conservan; **implementado y archivado** | `space-tree`, `groups`, `admin-shell` | D-52 |
| 11k | `add-system-and-audit-logs` (agregado, pedido del usuario; conviene antes de 11j para que el borrado quede registrado): registro inmutable de operaciones por organización con antes y después, sin datos personales, visible para administradores y, cada usuario, las suyas; log de sistema de advertencias y errores para operadores de plataforma, con búsqueda por código de referencia; retención configurable; **implementado y archivado** | `audit-log`, `system-log`, `admin-shell` | D-53, D-26 |
| 12 | `add-signed-qr-credentials` | `access/qr-credentials` | D-14 |
| 13 | `add-guard-temporary-access` | `access/temporary-access` | D-16 |
| 14 | `add-owner-temporary-access-requests` | `access/owner-access-requests` | D-12 |
| 15 | `add-presence-and-incidents` | `events/presence`, `events/incidents` | D-17, D-18 |
| 16 | `add-privacy-and-retention` | `privacy/retention`, `privacy/subject-rights`, `privacy/guest-data-visibility` | D-24, D-26 |
| 17 | `add-device-ota-and-health` | `devices/ota`, `devices/health` | D-30 |
| 18 | `add-rf-retrofit` | `devices/rf-import` | D-31 |
| 19 | `add-resident-pwa` (vistas de residente dentro de la misma SPA progresiva) | `web/resident-app` | D-29 |

### Fase 3: madurez y expansión

| # | Cambio | Notas | Decisiones |
|---|---|---|---|
| 20 | `add-delinquency-restrictions` | Restricción de espacios comunes por morosidad (nunca la puerta de la unidad ni el acceso principal) | D-19 |
| 21 | `add-strict-presence-and-capacity` | Antipassback duro y aforo | D-17 |
| 22 | `add-ble-credentials` | Llave en el celular | |
| 23 | `add-billing` | Se define con el modelo de cobro | D-20 |
| 24 | `add-biometric-entry` | Huella y reconocimiento facial: consentimiento expreso, revisión legal, elección de lectores y plantillas que no salen del ámbito del dispositivo | D-40 |

## Orden recomendado

El cambio 5 (`add-access-evaluator`) es el corazón del producto y el más fácil de probar de forma aislada. Conviene implementarlo apenas existan tenancy y espacios, con los vectores de prueba pensados desde el principio para que el firmware los reutilice.

## Preguntas abiertas

- ¿Proveedor del repositorio y del pipeline de CI (GitHub o Azure DevOps)?
- ¿Nombre definitivo del producto?
