# Tasks

## 1. Occupancy

- [x] 1.1 `Unit` sin `Name` ni `Kind`; `Unit.Create` con titular y primer espacio; migración que borra `name`, `kind` y su índice; verificar con pruebas unitarias de la creación
- [x] 1.2 Espacio ocupable (de la propiedad, no común, no raíz) y último espacio que elimina la ocupación (409 si está en uso), con el aviso de permisos; verificar con los escenarios de `Groups of a site` y `Occupied spaces`
- [x] 1.3 API: alta con `holderSubjectId`, `spaceId` y vigencia; sin `PUT /groups/{id}`; `UnitDto` y `SubjectUnitDto` sin nombre ni tipo; actualizar las pruebas de la API (grupos, reservas, permisos) y regenerar el contrato

## 2. SPA

- [x] 2.1 `npm run api:generate`, API simulada sin nombre ni tipo y helper de la etiqueta (espacios y titular) usado en reservas y la ficha de la persona; verificar con `Groups in the person record` y las pruebas de reservas
- [x] 2.2 `OccupancyPanel` extraído de `GroupsPage` (integrantes, titular, delegaciones, espacios y permisos), sin nombre ni tipo; eliminar `GroupsPage`, su sección y su ruta, con las redirecciones; verificar con `Occupancy and permissions naming`
- [x] 2.3 Sección "Ocupaciones" en el detalle del espacio: lista, agregar nueva o existente, quitar con aviso del último espacio y panel de gestión; verificar con los escenarios de `Occupancies in the space detail` y `Occupancy management from the space`
- [x] 2.4 Recorrer en el navegador: crear la ocupación del 5B con titular, asignarla a una cochera, sumar un integrante desde el panel, ver la ficha de la persona y quitar la ocupación de sus dos espacios

## 3. Documentación y verificación

- [x] 3.1 `docs/02` (ocupación sin nombre ni tipo, nace en un espacio), README de la SPA y `docs/08`
- [x] 3.2 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate define-occupancies-in-spaces --strict` en verde
