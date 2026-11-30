# Proposal

## Why

Hoy espacios y puertas, accesos, dispositivos y eventos son secciones sueltas de la barra lateral, y cada una pide elegir la propiedad en su encabezado. Para revisar una propiedad hay que elegirla cuatro veces, y nada en la pantalla dice "estás en la Torre Alvear". El usuario no está conforme con esa navegación (conversación del 29/11/2026). Eligió **entrar a la propiedad**: se elige en la lista de propiedades y adentro están sus secciones (D-39).

## What Changes

- **Dos niveles de navegación**:
  - **Organización**: inicio, propiedades, miembros y plataforma.
  - **Propiedad**: espacios y puertas, accesos, dispositivos y eventos, en `/propiedades/{id}/espacios`, `/propiedades/{id}/accesos`, `/propiedades/{id}/dispositivos` y `/propiedades/{id}/eventos`.
- **Entrar a una propiedad**:
  - Cada tarjeta de la lista de propiedades es un enlace a la propiedad.
  - `/propiedades/{id}` lleva a la primera sección que el usuario puede ver, en el orden de arriba.
- **Barra lateral dentro de una propiedad**:
  - Arriba, el nombre y el tipo de la propiedad, un selector para pasar a otra propiedad (a la misma sección) y "Todas las propiedades" para volver.
  - Debajo, sus secciones, solo las que el permiso del usuario cubre en esa propiedad.
  - Las secciones de la organización siguen abajo, en su grupo.
  - En el celular, el menú inferior muestra las secciones de la propiedad y un botón para volver a la lista.
- **Inicio**: en lugar de los accesos rápidos a secciones, muestra las propiedades visibles como tarjetas para entrar, y las secciones de la organización que el usuario puede ver.
- **Permisos por propiedad**:
  - Espacios y puertas aparece con cualquier alcance que alcance la propiedad, también el de un espacio.
  - Accesos, dispositivos y eventos aparecen solo si el permiso cubre la propiedad entera, como hoy.
  - Una propiedad que el usuario no ve, o que no existe, muestra "propiedad no disponible" con el enlace a la lista, sin pedir datos.
- **Direcciones viejas**:
  - `/espacios?propiedad={id}` (y `/accesos`, `/dispositivos`, `/eventos`) redirigen a la sección de esa propiedad, con el resto de la consulta.
  - Sin `propiedad`, redirigen a la lista de propiedades.
  - Lo que se elige dentro de una sección sigue en la consulta: `?espacio=`, `?vista=`, `?sujeto=`, `?dispositivo=` y los filtros de eventos.
- **Se retira el selector de propiedad** de los encabezados de cada sección (`SitePicker` y `SiteGate`). El nombre de la propiedad va en el encabezado de la barra lateral y en el título de la página.

Fuera de alcance:
- Un resumen o tablero de la propiedad (`/propiedades/{id}` solo redirige).
- Recordar la última propiedad visitada entre sesiones.
- Cambios en la API: todo lo que hace falta ya existe.
- Miembros y plataforma, que siguen sin pantallas.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-shell`: la navegación pasa a tener dos niveles (organización y propiedad), las secciones por propiedad viven bajo `/propiedades/{id}`, se retira la elección de propiedad en cada sección y el inicio muestra las propiedades.

## Impact

- **SPA**:
  - `src/app/sections.ts` se parte en secciones de organización y de propiedad.
  - `Layout.tsx` gana el modo propiedad: encabezado, selector y menú del celular.
  - `App.tsx`: rutas anidadas y redirecciones viejas.
  - `src/components/site-picker` se reemplaza por un contexto de propiedad, `useCurrentSite()`, que lee la propiedad de la ruta.
  - Las pantallas de espacios, accesos, dispositivos y eventos usan ese contexto, y su encabezado ya no tiene selector.
  - Cambian la pantalla de propiedades (tarjetas como enlace) y el inicio, y se actualizan las pruebas.
- **Sin cambios** en la API, el contrato OpenAPI ni el backend.
- **Documentación**: README de la SPA, `docs/05` (sección de la SPA) y el plan.
