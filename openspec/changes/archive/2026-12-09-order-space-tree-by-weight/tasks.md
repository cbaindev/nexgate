# Tasks

## 1. Dominio y datos

- [x] 1.1 `SortWeights.Default(type)` para tipos de espacio y de punto de acceso; `SortWeight` en `Space` (raíz 0, alta con peso o del tipo, edición que conserva con `null`, rango 1 a 99) y en `AccessPoint`; pruebas unitarias del dominio
- [x] 1.2 Migración `SortWeight` en Spaces: columnas, relleno por tipo con `NO FORCE`/`FORCE` y `CHECK` de rango

## 2. Servicio y API

- [x] 2.1 `weight` opcional en el alta y la edición de espacios y puntos de acceso, y presente en las respuestas; orden de árbol por peso y nombre, y lista de puntos de acceso por peso y nombre
- [x] 2.2 Pruebas de la API con los escenarios de `Space weight`, `Access point weight` y los modificados de listado; regenerar `api/nexgate-v1.openapi.json`

## 3. SPA

- [x] 3.1 `npm run api:generate`; pesos por omisión y `compareByWeight` en `model.ts`; `buildTree` y `SpaceTreeView` con espacios y puertas mezclados por peso; API falsa con `weight`
- [x] 3.2 Campo "Peso en el árbol" en `SpaceForm`, `AccessPointForm` y `AddInsideForm`, que sigue al tipo mientras no se edite; oculto en la raíz; pruebas con los escenarios de `Space tree ordered by weight`

## 4. Documentación y verificación

- [x] 4.1 `docs/01` (D-49), `docs/08` (11g) y README de la SPA
- [x] 4.2 Recorrer en el navegador con la API real: la entrada de la propiedad primero bajo la raíz, el ascensor después, y un cambio de peso que reordena el árbol
- [x] 4.3 `npm run check`, `dotnet build`, `dotnet test` y `openspec validate order-space-tree-by-weight --strict` en verde
