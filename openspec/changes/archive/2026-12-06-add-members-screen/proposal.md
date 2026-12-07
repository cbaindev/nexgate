# Proposal

## Why

La API ya invita personas a la organización con un rol y un alcance, lista los miembros con sus roles, asigna y revoca roles y da de baja miembros (`add-identity-and-roles` y `add-space-scoped-roles`). En la SPA, "Miembros" dice "Próximamente". Hoy, sumar a un guardia o a otro administrador exige llamar a la API a mano, copiar el token de la invitación y aceptarla también por la API: no hay pantalla para invitar ni página para aceptar. Es el cambio 7f de `docs/08`.

## What Changes

- **Pantalla de miembros** (`/miembros`, para quien puede leer miembros, D-05):
  - Lista de los miembros de la organización activa, ordenados por correo, con un buscador por correo.
  - Cada miembro muestra sus roles (D-03), cada uno con su alcance en palabras ("Toda la organización", "Propiedad Torre Norte", "Espacio Torre Norte › Piso 5") y su vigencia si la tiene.
- **Invitar** (para quien puede gestionar miembros):
  - Correo, rol (administrador, guardia, residente o empleado) y alcance: la organización, una propiedad o un espacio de una propiedad.
  - Al crearla, un diálogo muestra el **enlace de la invitación** para compartirlo, con un botón para copiar y su vencimiento. Avisa que el enlace no se vuelve a mostrar y que vale una sola vez. Mientras no haya envío de correos, compartirlo es tarea de quien invita.
  - El token no queda en la caché de datos ni en el almacenamiento: se descarta al cerrar el diálogo.
- **Roles de un miembro** (para quien puede gestionar miembros):
  - Asignar un rol con alcance y, opcionalmente, vigencia (desde y hasta).
  - Revocar un rol, con confirmación.
  - Dar de baja a un miembro, con confirmación que explica que pierde el acceso a la organización en el momento y que su cuenta sigue existiendo.
  - Si es el último administrador de la organización, se muestra el mensaje del servidor y no se lo da de baja ni se le quita ese rol.
- **Aceptar una invitación** (página pública `/invitacion`, sin sesión):
  - Con una cuenta nueva: se elige la contraseña (dos veces) y, al aceptar, se pasa al inicio de sesión.
  - Si el correo ya tiene cuenta: se pide iniciar sesión con esa cuenta y, ya con sesión, un botón acepta y entra a la organización nueva.
  - Un enlace vencido, usado o inválido muestra un único mensaje que pide una invitación nueva.
- **Navegación**: la sección "Miembros" queda marcada como construida.

Fuera de alcance:
- Listar o anular invitaciones pendientes: la API no las expone. Queda para un cambio de Identity.
- Envío de la invitación por correo (módulo Notifications).
- Editar la vigencia de un rol ya asignado: se revoca y se asigna de nuevo.
- La sección de plataforma (organizaciones y su primer administrador).
- Nombres de las personas en la lista: la API de miembros solo devuelve el correo.
- Cambios en la API o en el contrato OpenAPI.

Decisiones: D-03 (roles por alcance), D-04 (varias organizaciones por usuario), D-05 (un panel con vistas por rol) y D-29 (SPA progresiva).

**Seguridad, privacidad y multitenancy**:
- La lista muestra solo los miembros de la organización activa, como la API, y nada de sus otras organizaciones.
- La invitación responde igual tenga o no cuenta el correo; la SPA no deduce nada de eso al invitar.
- El token de la invitación va en el fragmento del enlace (`#`), que el navegador no manda al servidor ni a terceros, y la página lo quita de la dirección apenas lo lee.
- Los controles de la SPA solo adaptan la interfaz; el servidor sigue verificando cada operación.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-shell`: suma la pantalla de miembros con invitaciones y roles, y la página para aceptar una invitación.

## Impact

- **SPA**: `src/features/members/` (pantalla, formularios y diálogo del enlace), `src/features/invitations/` (página de aceptación), rutas y `sections.ts`, textos en `es.json`, la API simulada y sus pruebas.
- **Backend**: sin cambios. El contrato no cambia.
- **Documentación**: README de la SPA (cómo se comparte y se acepta una invitación) y `docs/08` (7f).
