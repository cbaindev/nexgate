# Design

## Context

- **Secciones**: la SPA tiene una tabla única de secciones (`src/app/sections.ts`) de la que salen la barra lateral, el menú del celular y las rutas.
- **Selector actual**: espacios, accesos, dispositivos y eventos eligen la propiedad con `useSelectedSite({ permission })`, `SitePicker` y `SiteGate` (`src/components/site-picker`). El selector:
  - guarda la propiedad en `?propiedad=`;
  - la elige solo cuando hay una;
  - ofrece solo las propiedades que el permiso de la sección cubre: la propiedad entera para accesos, dispositivos y eventos, y cualquier alcance para espacios.
- **Pantallas**: reciben la propiedad como prop (`site: Site`), así que el cambio es sobre todo de rutas y del marco.

## Goals / Non-Goals

**Goals**
- Elegir la propiedad una vez y moverse entre sus secciones sin volver a elegirla.
- Que siempre se vea en qué propiedad se está.
- Mantener las reglas de alcance de hoy y no pedir datos de lo que el usuario no puede ver.
- No romper enlaces guardados.

**Non-Goals**
- Tablero de la propiedad, preferencias persistentes y cambios en la API.

## Decisions

### 1. Rutas anidadas bajo la propiedad

```
/propiedades                       lista (organización)
/propiedades/:siteId               redirige a la primera sección visible
/propiedades/:siteId/espacios      ?espacio= ?vista=puertas
/propiedades/:siteId/accesos       ?sujeto= ?vista=
/propiedades/:siteId/dispositivos  ?dispositivo=
/propiedades/:siteId/eventos       ?puerta= ?persona= ?desde= ?hasta=
```

- La propiedad va en la ruta y no en la consulta: es el contexto de todo lo de adentro, y la consulta queda para lo que se elige dentro de la sección.
- Una ruta padre `PropertyLayout` resuelve la propiedad una sola vez, con la misma consulta de la lista de propiedades (`sitesKey`), y la entrega por contexto con `useCurrentSite()`.
- `useCurrentSite()` reemplaza a `useSelectedSite()`; `SitePicker` y `SiteGate` se eliminan.

### 2. Dos tablas de secciones

- `sections.ts` queda con dos listas:
  - `organizationSections`: inicio, propiedades, miembros y plataforma;
  - `propertySections`: espacios, accesos, dispositivos y eventos.
- Cada sección de propiedad declara su requisito con alcance: `{ permission, whole: boolean }`.
  - `whole: true` exige que el permiso cubra la propiedad entera (`hasPermissionOnSite`).
  - `whole: false` acepta también un alcance de espacio dentro de ella.
- La misma función decide:
  - qué secciones muestra la barra;
  - a cuál redirige `/propiedades/:siteId`;
  - si una dirección abierta a mano muestra la sección o "sin permiso".

### 3. Barra lateral y menú del celular

- **Fuera de una propiedad**: la barra muestra las secciones de la organización.
- **Dentro de una propiedad**: arriba va el bloque de la propiedad:
  - ícono por tipo, nombre y tipo;
  - un desplegable con las propiedades visibles, que lleva a la misma sección de la otra propiedad, o a su primera sección visible si esa no está;
  - el enlace "Todas las propiedades".
  - Debajo van las secciones de la propiedad y, más abajo, las de la organización.
- **Celular**: el menú inferior muestra las secciones de la propiedad y un primer botón "Propiedades" para volver. El selector de propiedad va en el encabezado de la página.
- El título de cada página lleva la sección, y la descripción lleva el nombre de la propiedad. La pestaña del navegador dice "Espacios · Torre Alvear".

### 4. Propiedad no disponible

- Si el identificador de la ruta no está entre las propiedades visibles, `PropertyLayout` muestra un estado vacío "Esta propiedad no está disponible" con el enlace a la lista. No monta la sección, así que no pide sus datos.
- Las propiedades visibles son las de `GET /sites`, que ya filtra por alcance.
- Si la propiedad es visible pero la sección no está permitida, se muestra la página de "sin permiso" que ya existe.

### 5. Redirecciones de direcciones viejas

- `/espacios`, `/accesos`, `/dispositivos` y `/eventos`, con `?propiedad=X`, redirigen con `replace` a `/propiedades/X/<sección>`, conservando el resto de la consulta.
- Sin `propiedad`, redirigen a `/propiedades`.
- `/sitios` ya redirige a `/propiedades` (rename-site-to-property) y no cambia.

### 6. Inicio

- El inicio muestra:
  - las propiedades visibles como tarjetas, cada una con enlace a la propiedad;
  - debajo, las secciones de la organización que el usuario puede ver.
- Con una sola propiedad la tarjeta queda sola. No se entra automáticamente: el inicio sigue siendo el punto de partida y entrar es un toque.

### 7. Lista de propiedades

- La tarjeta entera es un enlace a la propiedad.
- Las acciones de editar y eliminar quedan como botones encima del enlace. No lo activan.

## Risks / Trade-offs

- **Más rutas y un marco con dos modos**. Mitigación: una sola tabla de secciones de propiedad y una sola función de permiso por sección. Las pruebas de navegación cubren los dos modos.
- **Un guardia con alcance de un espacio** entra a la propiedad y ve solo espacios y puertas. Es lo mismo que hoy, ahora visible en la barra.
- **Enlaces guardados con `?propiedad=`**: se redirigen y no se pierde nada.
