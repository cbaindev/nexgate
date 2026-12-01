# Proposal

## Why

El usuario no está conforme con dos nombres de la interfaz (conversación del 01/12/2026):

- **"Grupo"** (D-41) no le convence. Prefiere **"Ocupación"**: dice quién ocupa un espacio y se entiende igual en una vivienda (la familia García en el 5B) y en una oficina (el estudio Pérez en el piso 3).
- **"Accesos"** como sección debe llamarse **"Permisos"**: es donde se decide quién puede pasar, por dónde y cuándo.

Conviene cambiarlo ahora, antes de rehacer las reservas (`refine-reservation-requests`), así esas pantallas nacen con los nombres definitivos.

Como con "Propiedad" (D-37), el nombre cambia solo para las personas. En el código, la API, la base y los specs siguen `Unit` y `Access`.

## What Changes

- **Ocupación** (D-45):
  - La sección "Grupos" pasa a "Ocupaciones", y cada grupo es "una ocupación" ("Nueva ocupación", "La ocupación García", "Permisos de la ocupación").
  - Lo que hoy D-06 llama "ocupación" (el vínculo de la unidad con un espacio) pasa a decirse **"espacio ocupado"** en la interfaz, para que no haya dos cosas con el mismo nombre. "Ocupar un espacio" y "Liberar" se mantienen.
  - Siguen "titular", "co-titular" e "integrantes"; "hogar" y "equipo" siguen según el tipo.
  - El origen de un permiso dice "Por la ocupación".
- **Permisos** (D-45):
  - La sección "Accesos" pasa a "Permisos", con sus pestañas Personas, Horarios y Probar acceso.
  - La prueba sigue llamándose "Probar acceso", y las puertas siguen siendo "puntos de acceso".
- **Direcciones de la SPA**:
  - `/propiedades/{id}/grupos` pasa a `/propiedades/{id}/ocupaciones`, con `?ocupacion=` en lugar de `?grupo=`;
  - `/propiedades/{id}/accesos` pasa a `/propiedades/{id}/permisos`;
  - las direcciones viejas redirigen, conservando la consulta.
- **Documentación de la API**: resúmenes, descripciones y mensajes de error en español dicen "ocupación" donde decían "grupo". Rutas (`/groups`), campos, etiquetas, códigos de error y permisos (`access.read`, `access.manage`) no cambian.
- **Documentación del proyecto**: `docs/`, `README.md`, `openspec/config.yaml` y los propósitos en español de los specs.
- **Pruebas** que fallan si vuelve "grupo" al catálogo en español o a los textos del contrato.

Fuera de alcance:
- Renombrar `Unit`, `Access` o las rutas `/groups` en el código o la API.
- Cambiar cómo funcionan las ocupaciones o los permisos.
- Las reservas, que cambian en `refine-reservation-requests`.
- Los cambios archivados, que quedan como se escribieron.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-shell`: la interfaz llama "ocupación" al grupo y "Permisos" a la sección de accesos, con sus direcciones nuevas.

## Impact

- SPA:
  - `src/i18n/es.json`, `src/app/sections.ts` (rutas y redirecciones), `GroupsPage.tsx` (parámetro);
  - las pruebas que buscan esos textos y la prueba nueva del catálogo.
- API:
  - textos de los controllers de grupos y reservas;
  - `api/nexgate-v1.openapi.json` y `schema.d.ts` regenerados, solo con cambios de texto.
- Documentación: `docs/01` (D-45, y notas en D-06 y D-41), `docs/02`, `docs/03`, `docs/08`, los README y los propósitos de `openspec/specs/groups` y `reservations`.
- Sin migraciones ni cambios de comportamiento.
