# Tasks

## 1. Dominio y datos

- [x] 1.1 Dominio:
  - entidad `SpaceCategory` (nombre, peso, `DefaultKey`);
  - `SpaceCategoryDefaults` con las seis categorías y la tabla de tipo a clave;
  - tipo `SpaceType.CarPark` (`car_park`);
  - `CategoryId` y `SortPosition` en `Space` y `AccessPoint`, en lugar de `SortWeight` (la raíz sin categoría ni posición, posición de 1 a 99);
  - `InTreeOrder` por peso de la categoría, posición, nombre e id;
  - pruebas unitarias.
- [x] 1.2 Datos: `space_category` con RLS forzada e índices únicos de nombre y `default_key`; `category_id` con clave foránea `restrict` y `sort_position` en `space` y `access_point`.
- [x] 1.3 Migración:
  - categorías por omisión para cada organización con espacios;
  - cocheras con hijos a `car_park`;
  - relleno de `category_id` por tipo, con `NO FORCE` y `FORCE`;
  - quitar `sort_weight`;
  - `CHECK` nuevos.

## 2. Servicio y API

- [x] 2.1 `EnsureAsync` de las categorías por omisión al crear una propiedad, al listar categorías y al resolver la categoría de un alta; servicio de categorías (listar con cantidad de elementos, crear, modificar, borrar con 409 si está en uso o es por omisión).
- [x] 2.2 `SpaceCategoriesController` (`GET`/`POST /api/v1/space-categories`, `PUT`/`DELETE /api/v1/space-categories/{id}`). La lectura requiere `spaces.read` en cualquier alcance; la escritura, `spaces.manage` con alcance de organización.
- [x] 2.3 Pedidos de espacios y puntos de acceso con `categoryId` y `position`, sin `weight`; respuestas con `categoryId`, `position` y `weight` calculado; listas ordenadas por peso, posición y nombre.
- [x] 2.4 Pruebas de la API:
  - escenarios de `space-categories`;
  - `Space category and position`, `Access point category and position`;
  - los listados y la creación modificados;
  - aislamiento entre organizaciones.

  Después, regenerar `api/nexgate-v1.openapi.json`.

## 3. SPA

- [x] 3.1 Base:
  - `npm run api:generate`;
  - tipo "Estacionamiento" con ícono en `model.ts`;
  - tabla de tipo a clave de categoría;
  - `compareByWeight` con posición;
  - API falsa con categorías, `categoryId` y `position`.
- [x] 3.2 Pantalla "Categorías del árbol" desde "Tu organización": tabla, alta, edición, borrado con motivo cuando no se puede, solo lectura sin permiso de organización, e invalidación de espacios y puertas al cambiar un peso.
- [x] 3.3 `CategoryField` en lugar de `WeightField` en `SpaceForm`, `AccessPointForm` y `AddInsideForm`: sigue al tipo hasta que se elige a mano, "Posición" en "Avanzado", oculto en la raíz.
- [x] 3.4 Ayuda en el alta de una puerta: "Esta puerta protege la entrada a «{espacio}» y a todo lo que contiene."
- [x] 3.5 Pruebas con los escenarios de `Tree categories screen`, `Space tree ordered by weight` y `One catalog of space and door types`, y una prueba de la tabla de tipo a categoría contra la proposal.

## 4. Documentación y verificación

- [x] 4.1 `docs/01` (D-50 y la nota en D-49), `docs/08` (11h marcado como implementado) y README de la SPA.
- [x] 4.2 Recorrer en el navegador con la API real:
  - armar Estacionamiento → Portón de acceso + Primer subsuelo → Cochera 1;
  - cambiar el peso de una categoría y ver que el árbol se reordena;
  - comprobar que el recorrido de acceso a Cochera 1 es solo el portón.
- [x] 4.3 `npm run check`, `dotnet build`, `dotnet test` y `openspec validate categorize-space-tree-order --strict` en verde.
