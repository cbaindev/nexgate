# Tasks

## 1. Servicio y API

- [x] 1.1 `ISpaceDeletionParticipant` y `ISharedTransaction` (transacción compartida) en `Spaces.Contracts` y `Common`; pruebas de arquitectura en verde.
- [x] 1.2 Participantes:
  - Access (otorgamientos y autorizaciones);
  - Occupancy (espacios ocupados, ocupaciones vacías, reservas);
  - Identity (roles e invitaciones);
  - Devices (desasignar).
- [x] 1.3 `SpaceService`:
  - vista previa;
  - borrado con contenido (descendientes, puertas, puertas que salen de la zona al padre);
  - verificación de rol `administrator` con alcance de organización o propiedad.
- [x] 1.4 Controlador: `GET /api/v1/spaces/{id}/deletion-preview` y `DELETE /api/v1/spaces/{id}?withContents=true`.
- [x] 1.5 Pruebas de la API:
  - escenarios de `space-tree` y `groups`;
  - reversión si un participante falla;
  - 403 sin el rol;
  - aislamiento.

  Después, regenerar `api/nexgate-v1.openapi.json`.

## 2. SPA

- [x] 2.1 `npm run api:generate`; API falsa con vista previa y borrado con contenido.
- [x] 2.2 Diálogo de eliminar:
  - para administradores, advertencia con las cantidades y confirmación escribiendo el nombre;
  - para el resto, el comportamiento de hoy.
- [x] 2.3 `es.json` y pruebas de los escenarios de `admin-shell`; `npm run check`.

## 3. Cierre

- [x] 3.1 Docs: `docs/01` (D-52) y `docs/08` (fila 11j como implementada).
- [x] 3.2 Recorrido en el navegador con la API real: borrar el Estacionamiento con su portón, el subsuelo, la Cochera 1 y sus permisos.
- [x] 3.3 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate cascade-space-deletion --strict`; archivar.
