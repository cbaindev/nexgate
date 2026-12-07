# Design

## Context

- **API** (sin cambios): `GET /members`, `POST /invitations` (devuelve el token mientras no haya correos), `POST /invitations/accept`, `POST /members/{userId}/role-assignments`, `DELETE /members/{userId}/role-assignments/{id}` y `DELETE /members/{userId}`. Los permisos son `members.read` y `members.manage`; invitar exige `members.manage` con alcance de organización. Quitar al último administrador responde 409 `last_administrator`.
- **SPA**: la sección `members` ya existe en `sections.ts` con `built: false`. Las propiedades y sus espacios se leen con las consultas que ya usan las demás pantallas (`useSiteStructure`, lista de propiedades).
- **Sesión**: el token de acceso vive en memoria y el de renovación en una cookie `httpOnly`; `chooseOrganization` obtiene tokens para otra organización.

## Goals / Non-Goals

**Goals**
- Que un administrador sume, cambie y quite miembros sin tocar la API a mano.
- Que la persona invitada acepte desde el enlace, con cuenta nueva o existente.

**Non-Goals**
- Invitaciones pendientes, correos, la sección de plataforma, cambios de backend.

## Decisions

### 1. Una pantalla de lista y detalle, como las demás

- Lista a la izquierda (buscador por correo) y detalle del miembro elegido a la derecha, con `?miembro=` en la dirección, como espacios y permisos.
- En el detalle: sus roles, asignar un rol y dar de baja.
- Alternativa descartada: una tabla con acciones en cada fila. Con varios roles por miembro y su alcance en palabras, la fila queda ilegible en el celular.

### 2. El alcance en palabras se arma en la SPA

- Organización: "Toda la organización". Propiedad: su nombre, de la lista de propiedades. Espacio: la propiedad y el camino del espacio, con la estructura de esa propiedad, que se pide solo si algún rol la usa.
- Una propiedad o un espacio que no se encuentra (eliminado o fuera de lo que el usuario ve) se muestra como "Propiedad no disponible".
- Alternativa descartada: que la API devuelva los nombres. Cambiaría el contrato de Identity, que no conoce Spaces, y la SPA ya tiene esos datos.

### 3. El enlace de la invitación lleva el token en el fragmento

- Enlace: `{origen}/invitacion#token=…`. El fragmento no viaja al servidor, no queda en sus registros ni en el `Referer`.
- La página lo lee al montar, lo guarda en el estado del componente y lo quita de la dirección con `history.replaceState`.
- El diálogo del enlace lo tiene solo en su estado: no pasa por TanStack Query ni por almacenamiento, y al cerrarse se descarta (como el código de reclamo de 7e).
- Alternativa descartada: `?token=` en la consulta. Quedaría en los registros del servidor que sirve la SPA y en el historial.

### 4. Aceptar con cuenta nueva o existente

- Sin sesión, la página pide la contraseña dos veces (mínimo 12 caracteres, como la API) y llama a `accept`.
  - 200: muestra que la cuenta se creó y lleva al inicio de sesión.
  - 401: el correo ya tiene cuenta. La página lo explica y ofrece iniciar sesión ahí mismo, con el formulario de siempre, sin perder el token.
- Con sesión, un botón acepta con esa cuenta; después se renueva la sesión para que aparezca la organización y se entra a ella con `chooseOrganization`.
- 400 (token inválido, vencido o usado): un único mensaje, porque la API responde igual en los tres casos.
- La ruta queda fuera de la barrera de sesión, como el inicio de sesión.
- Alternativa descartada: crear la cuenta e iniciar sesión en un solo paso. La API no devuelve tokens al aceptar, y pedir el inicio de sesión deja claro con qué correo se entra.

### 5. Formularios

- Invitar y asignar comparten el selector de rol y alcance: rol; alcance (organización, propiedad, espacio); propiedad; espacio por camino (solo los de la propiedad elegida).
- Asignar suma vigencia opcional (`datetime-local` en la hora del navegador, porque el rol no es de una propiedad en particular cuando el alcance es la organización).
- Los errores de campo del servidor se muestran junto a su campo, con los nombres de la API (`Email`, `Role`, `SiteId`, `SpaceId`).

## Risks / Trade-offs

- **El token se ve en pantalla**: es lo que pide la API hasta que haya correos. El diálogo lo advierte y no lo guarda.
- **Sin invitaciones pendientes**: un administrador no puede anular una invitación enviada por error; vence sola. Queda anotado para Identity.
- **Vigencia en la hora del navegador**: para roles con alcance de organización no hay una zona de propiedad. Se muestra con la zona explícita para evitar confusiones.
