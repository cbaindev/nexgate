# Proposal

## Why

El usuario no está conforme con el nombre "Sitio" (conversación del 29/11/2026): no dice nada a quien administra un edificio, un country, una empresa o una casa. Eligió **"Propiedad"**, que se entiende igual en todos esos casos (D-37). Conviene cambiarlo ahora, antes de las pantallas nuevas de 7h, 7i y 7j, así nacen con el nombre definitivo.

El nombre cambia solo para las personas: interfaz, documentación de la API y documentación del proyecto. En el código, la API, la base y los specs (que se escriben en inglés) sigue siendo `Site`: es el término habitual de control de acceso en inglés y `Property` se confundiría con las propiedades de C#.

## What Changes

- **Interfaz**: todos los textos que dicen "sitio" pasan a decir "propiedad", con su género y número ("Nuevo sitio" → "Nueva propiedad", "Este sitio todavía no tiene espacios" → "Esta propiedad todavía no tiene espacios"). Incluye la sección del menú ("Propiedades"), el selector del encabezado, los estados vacíos, los mensajes de error y el tipo del espacio raíz ("Propiedad").
- **Direcciones de la SPA**: la sección pasa de `/sitios` a `/propiedades`, y `/sitios` redirige a la nueva para no romper enlaces guardados. El parámetro de la propiedad elegida pasa de `?sitio=` a `?propiedad=`.
- **Documentación de la API**: los resúmenes y descripciones en español del contrato OpenAPI y los mensajes en español de las respuestas de error dicen "propiedad". Las rutas, los campos, los códigos de error (`person_already_in_site`, …) y los permisos (`sites.read`, `sites.manage`) no cambian, así que el contrato cambia solo en textos.
- **Documentación del proyecto**: `docs/`, `README.md`, `openspec/config.yaml` y los propósitos en español de los specs dicen "propiedad", y la primera mención en `docs/02` aclara que en el código es `Site`.

Fuera de alcance:
- Renombrar `Site` en el código, la base, las rutas de la API, los permisos o los códigos de error.
- Los comentarios del código, que hablan de la entidad `Site`.
- Los cambios archivados, que quedan como se escribieron.
- La raíz automática (7h), la navegación por propiedad (7i) y los métodos de ingreso (7j).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-shell`: la interfaz llama "propiedad" al sitio y la sección vive en `/propiedades`.

## Impact

- SPA: `src/i18n/es.json`, `src/app/sections.ts`, `App.tsx` (redirección), `SitePicker.tsx` (parámetro y enlace) y las pruebas que buscan esos textos.
- API: textos de `EndpointSummary`, `EndpointDescription` y mensajes de error en español de los controllers; `api/nexgate-v1.openapi.json` y `src/api/schema.d.ts` regenerados.
- Documentación: `docs/01` a `docs/08`, `README.md`, `openspec/config.yaml` y los propósitos de `openspec/specs/*`.
- Sin migraciones ni cambios de comportamiento.
