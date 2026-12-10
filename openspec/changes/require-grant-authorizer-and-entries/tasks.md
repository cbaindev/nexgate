# Tasks

## 1. Dominio y datos

- [ ] 1.1 Dominio:
  - entidad `Authorization` (autorizante administración o integrante, espacios, entradas, horario, vigencia, usos);
  - origen `GrantOrigin.Authorization`;
  - entradas del grant (`EntryPointIds`, vacías = camino completo);
  - cálculo de tramos del camino;
  - pruebas unitarias.
- [ ] 1.2 Datos:
  - `authorization`, `authorization_space`, `authorization_entry` y `grant_entry` con RLS forzada;
  - `ListCoveringAsync` con la condición de entradas.
- [ ] 1.3 Migración: borrar los grants manuales de concesión (`NO FORCE` y `FORCE`).

## 2. Servicio y API

- [ ] 2.1 Alcance del autorizante:
  - administración: toda la propiedad;
  - integrante: espacios de sus grants `occupancy` vigentes con su subárbol, más los comunes;
  - reglas de reserva (D-43).
- [ ] 2.2 Servicio de autorizaciones:
  - crear, validando sujeto, alcance, tramos completos y puertas en el camino;
  - listar por sujeto;
  - borrar con sus grants.
- [ ] 2.3 Recalcular las autorizaciones de los integrantes afectados en `GroupAccessChangedAsync`; quitar una puerta borrada de las entradas.
- [ ] 2.4 `POST /grants` con `allow` → 400 `grant_allow_requires_authorization`; los grants de origen `authorization` no se tocan por las operaciones de grants.
- [ ] 2.5 Controladores:
  - `GET`/`POST /api/v1/sites/{siteId}/authorizations`;
  - `DELETE /api/v1/authorizations/{id}`;
  - `GET /api/v1/sites/{siteId}/authorizers`.
- [ ] 2.6 Pruebas de la API:
  - escenarios modificados y nuevos de `access-grants`;
  - política compilada con entradas;
  - aislamiento entre organizaciones.

  Después, regenerar `api/nexgate-v1.openapi.json`.

## 3. SPA

- [ ] 3.1 `npm run api:generate`; API falsa con autorizaciones, autorizantes y entradas.
- [ ] 3.2 `GrantForm`:
  - autorizante;
  - espacios autorizables;
  - puertas por tramo, con autoselección del tramo de una sola puerta;
  - errores del servidor junto a cada campo.
- [ ] 3.3 Detalle del sujeto: autorizaciones con espacios, autorizante y entradas, camino incompleto, y eliminar.
- [ ] 3.4 `es.json` y pruebas de los escenarios de `admin-shell`; `npm run check`.

## 4. Cierre

- [ ] 4.1 Docs:
  - `docs/01`: D-51 y nota en D-15;
  - `docs/08`: fila 11i como implementada;
  - README de la SPA.
- [ ] 4.2 Recorrido en el navegador con la API real:
  - el inquilino de 5B autoriza Cochera 1 por el portón de autos;
  - el autorizado no abre el ingreso peatonal;
  - al quitarlo de la ocupación, la autorización cae.
- [ ] 4.3 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate require-grant-authorizer-and-entries --strict`; archivar.
