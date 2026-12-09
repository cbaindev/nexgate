# Tasks

## 1. Árbol

- [x] 1.1 Catálogo de tipos de espacio y de puerta en `model.ts`; `SpaceTreeView` con las puertas como hojas bajo su espacio de destino, filtro por nombre que las incluye y selección con `?espacio=` o `?puerta=`; verificar con `Door under its space`, `Entrance of the site` y `Filter finds a door`
- [x] 1.2 `AccessPointDetail` (tipo, destino, origen, modo de fallo, editar y eliminar) y `AccessPointForm` movido desde `AccessPointsTab`; enlaces del detalle del espacio a sus puertas; verificar con `Access point that cannot be deleted` y `Read-only users`

## 2. Alta unificada

- [x] 2.1 "Agregar adentro" con un solo selector de tipos agrupado: espacio o puerta que da acceso a ese espacio; verificar con los escenarios de `One catalog of space and door types`

## 3. Sección

- [x] 3.1 `SpacesPage` sin pestañas, "Espacios" como nombre de la sección, `?vista=puertas` ignorado; eliminar `AccessPointsTab`; adaptar las pruebas existentes de espacios y puertas; verificar con `Old address of the doors tab` y los escenarios de `Space tree screen`
- [x] 3.2 Recorrer en el navegador con la API real: agregar la puerta del 5B desde el pasillo, la entrada de la propiedad en la raíz, filtrar por una puerta, editarla y eliminar una puerta controlada por un dispositivo

## 4. Documentación y verificación

- [x] 4.1 README de la SPA y `docs/08` (11f)
- [x] 4.2 `npm run check`, `dotnet build`, `dotnet test` y `openspec validate unify-access-points-in-space-tree --strict` en verde
