# Design

## Context

- **Hoy**: `Unit` tiene `Name` (único por propiedad, sin distinguir mayúsculas) y `Kind` (`household`/`office`). Se crea con nombre, tipo y titular (`POST /sites/{siteId}/groups`), se renombra (`PUT /groups/{id}`) y se le agregan espacios (`POST /groups/{id}/occupancies`). Se elimina solo sin integrantes, espacios ni delegaciones.
- **SPA**: la sección `ocupaciones` (`GroupsPage.tsx`, unas 520 líneas) tiene la lista y un detalle con integrantes, espacios ocupados, delegaciones y permisos de toda la ocupación. El nombre aparece en reservas y en la ficha de la persona.
- **El tipo** solo cambia textos ("hogar" o "equipo"); ninguna regla de acceso depende de él.
- Todavía no hay datos de producción: el piloto no empezó.

## Goals / Non-Goals

**Goals**
- Cargar quién ocupa un espacio desde el espacio, sin una sección aparte.
- No perder nada de lo que hoy se gestiona de una ocupación.

**Non-Goals**
- Roles de ocupación y plantillas (9b), cambios en el acceso que da una ocupación.

## Decisions

### 1. La ocupación nace con su titular y su primer espacio

- `POST /sites/{siteId}/groups` recibe `holderSubjectId`, `spaceId`, `validFrom` y `validUntil` (estos dos del espacio ocupado). `Unit.Create` crea la unidad, la membresía del titular y la primera ocupación en una sola operación, así nunca hay una ocupación sin espacio.
- El espacio tiene que ser de la propiedad, no común y no la raíz: Occupancy lo verifica con `ISpaceDirectory` (`IsCommon`, `ParentId`), como hoy verifica la propiedad.
- Alternativa descartada: crear la ocupación vacía y agregarle el espacio después. Dejaría ocupaciones sin espacio, que ya no tendrían dónde verse.

### 2. Sin nombre: la etiqueta se arma en la SPA

- Se borran `Name`, `Kind`, `NameInUseAsync`, el error `unit_name_conflict` y `PUT /groups/{id}`.
- La SPA arma la etiqueta con los espacios vigentes (camino corto del árbol, ordenados) y el titular (`subjectName`): "5B, Cochera 12 · García, Laura". Un helper la comparten el espacio, las reservas y la ficha de la persona.
- Alternativa descartada: que la API devuelva una etiqueta armada. Occupancy no conoce los nombres de los espacios ni puede mostrar el nombre de la persona sin `people.read`; la SPA ya tiene los dos.

### 3. El último espacio se lleva la ocupación

- `DELETE /groups/{id}/occupancies/{occupancyId}` sobre la última ocupación borra la unidad con sus integrantes y delegaciones, y publica que sus permisos de ocupación se van (el mismo aviso que hoy al quitar un espacio).
- Si la unidad está en uso (reservas, por `IUnitUsage`), responde 409 `unit_in_use` y no cambia nada.
- Una ocupación vencida sigue contando como espacio ocupado: el último espacio es el último registro, no el último vigente.
- Alternativa descartada: rechazar quitar el último espacio y exigir borrar la ocupación aparte. Obligaría a mantener una acción "eliminar ocupación" que la SPA ya no tiene dónde mostrar.

### 4. Migración

- Se borran `name`, `kind` y el índice único de nombre de `occupancy.unit`.
- Las ocupaciones que hoy no tienen espacios no se borran: no hay producción y borrarlas podría llevarse integrantes de una base de desarrollo. Quedan accesibles por la API (y se eliminan con `DELETE /groups/{id}`, que se mantiene para ellas). La SPA no las ofrece al asignar una ocupación existente, porque no se las podría distinguir; en la ficha de la persona aparecen por su titular y enlazan a la sección de espacios. El cambio lo anota en `docs/02`.

### 5. La gestión se muestra en el espacio

- El detalle del espacio suma la sección "Ocupaciones" para espacios no comunes ni raíz, con las consultas que ya existen (`GET /sites/{siteId}/groups`, filtradas por espacio en la SPA).
- El detalle de una ocupación de `GroupsPage.tsx` se extrae a `OccupancyPanel` y se abre en un panel lateral (`Sheet`) desde el espacio. `GroupsPage` y su ruta se eliminan.
- "Agregar ocupación" ofrece dos caminos: nueva (buscador de persona para el titular, como en reservas, y vigencia) o existente (las ocupaciones de la propiedad que no ocupan ya este espacio, por su etiqueta).
- Alternativa descartada: mostrar todo el detalle de cada ocupación dentro del espacio. Con varias ocupaciones y sus permisos, el detalle del espacio quedaría inmanejable.

### 6. Direcciones viejas

- `ocupaciones?ocupacion=X` y `grupos?grupo=X` redirigen a `espacios?espacio={primer espacio de X}&ocupacion=X`, que abre el panel. Sin ocupación o sin espacios, a `espacios`.
- La ficha de la persona enlaza igual, con `?espacio=&ocupacion=`.

## Risks / Trade-offs

- **Cambio incompatible de la API de grupos**: aceptable antes del piloto, como en 11d. El contrato se regenera y la SPA se adapta en el mismo cambio.
- **Ocupaciones sin espacio en bases de desarrollo**: quedan fuera de la SPA (decisión 4).
- **Sin nombre, dos ocupaciones del mismo espacio se distinguen por el titular**: es lo que el usuario eligió; el rol de propietario o inquilino (9b) las va a distinguir mejor.
