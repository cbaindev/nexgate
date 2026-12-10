# Design

## Context

- Desde D-49, `Space` y `AccessPoint` tienen un `SortWeight` propio, de 0 a 99, y los pesos por omisión salen de `SortWeights.Default(type)`.
- La SPA tiene la misma tabla de pesos en `model.ts`, la API falsa la vuelve a copiar, y el formulario usa el campo `WeightField`.
- `RootSpaceLifecycle.SiteCreatedAsync` crea la raíz cuando Tenancy crea una propiedad (D-38). Spaces no se entera de que se creó una organización.
- Los tipos de espacio están en `SpaceTypes.All`, y `parking` se muestra como "Cochera".

## Goals / Non-Goals

**Goals**
- Que el orden del árbol se configure por categorías con nombre, no con un número por elemento.
- Que la organización pueda crear categorías y cambiar los pesos sin tocar cada elemento.
- Separar el estacionamiento, que es un sector, de la cochera, que es una plaza.

**Non-Goals**
- Reglas de qué tipo va dentro de cuál.
- Cambios en el recorrido de acceso, los permisos o la política de los dispositivos.

## Decisions

### 1. `SpaceCategory`, en el módulo Spaces

- La tabla es `spaces.space_category`, con las columnas `id`, `organization_id`, `name`, `weight` (de 1 a 99) y `default_key` (nula en las categorías propias).
- La tabla tiene RLS por organización, como el resto del módulo.
- Hay dos índices únicos:
  - `(organizacion_id, lower(name))`;
  - `(organizacion_id, default_key) where default_key is not null`.
- `default_key` es una de `access`, `circulation`, `sector`, `level`, `common` o `unit`, e identifica a las categorías por omisión aunque se renombren. Un `CHECK` limita sus valores.
- La correspondencia de tipo a clave es fija, en `SpaceCategoryDefaults` del dominio:

  | Clave | Tipos |
  |---|---|
  | `access` | door, gate, barrier, turnstile |
  | `circulation` | elevator |
  | `sector` | building, lot, car_park, zone |
  | `level` | floor |
  | `common` | common_area |
  | `unit` | unit, parking |

- **Alternativa descartada: un mapeo de tipo a categoría configurable.** Agrega otra pantalla y no lo pidió nadie. Con la correspondencia fija, una categoría propia se usa eligiéndola a mano en el elemento.

### 2. Creación de las categorías por omisión

- `SpaceCategoryDefaults.EnsureAsync(organization)` es idempotente: inserta las claves que falten, con los nombres y pesos de la proposal.
- Se llama en tres lugares:
  - en `RootSpaceLifecycle.SiteCreatedAsync`, antes de crear la raíz;
  - al listar las categorías;
  - al resolver la categoría por omisión de un alta.
- Así no hace falta un gancho nuevo en la creación de una organización.
- Si hay una carrera en la inserción, el índice único de `default_key` hace que la segunda inserción falle; se reintenta la lectura.

### 3. Categoría y posición en `Space` y `AccessPoint`

- `SortWeight` se reemplaza por `CategoryId` (`Guid?`, nulo solo en la raíz) y `SortPosition` (`int?`, de 1 a 99).
- **Alta**:
  - `categoryId` es opcional. Sin él, el servicio resuelve la categoría por omisión del tipo.
  - Con él, el servicio valida que exista en la organización. Si no existe, responde HTTP 400 con el campo `categoryId`, y la respuesta es la misma para una categoría de otra organización.
- **Edición**:
  - Sin `categoryId`, la conserva, también cuando cambia el tipo.
  - `position` funciona como un campo de reemplazo: la edición envía el valor vigente, y `null` lo quita.
- **Raíz**: no acepta categoría ni posición. Cualquier valor da error de validación en el campo correspondiente.
- **Claves foráneas**: van de `category_id` a `space_category`. Son `restrict` al borrar, así que el borrado de una categoría en uso falla y el servicio lo traduce a 409. El servicio también lo verifica antes de borrar.

### 4. Orden

- **Clave de orden**: el peso de la categoría (0 para la raíz), después la posición (si no tiene, cuenta como 100), después el nombre sin distinguir mayúsculas y por último el id.
- **Servidor**:
  - `InTreeOrder` recibe el peso de cada categoría desde el servicio, que carga las categorías de la organización.
  - Los puntos de acceso se ordenan con una consulta que une las categorías.
- **Respuestas**: `SpaceDto` y `AccessPointDto` incluyen `categoryId`, `position` y `weight`. `weight` es el peso de la categoría y se calcula: no está guardado en el elemento.
- **SPA**:
  - `compareByWeight` pasa a comparar `(weight, position ?? 100, name)`.
  - Al cambiar el peso de una categoría, la SPA invalida las consultas de espacios y puntos de acceso.

### 5. Tipo `car_park`

- Se agrega `SpaceType.CarPark` y el valor `car_park` en `SpaceTypes.All`. En la SPA se muestra como "Estacionamiento", con su propio ícono.
- `parking` sigue siendo "Cochera".

### 6. Migración

En una sola migración de Spaces:

1. Crear `space_category` con RLS forzada.
2. Para cada organización que tenga espacios, insertar las seis categorías por omisión. Esto va entre `NO FORCE` y `FORCE`, como en las migraciones de datos anteriores.
3. Agregar `category_id` y `sort_position` a `spaces` y `access_points`.
4. Pasar a `car_park` las cocheras que tienen espacios hijos.
5. Rellenar `category_id` con la clave de cada tipo y dejar la raíz en nulo.
6. Quitar `sort_weight` y sus `CHECK`.
7. Agregar los `CHECK`:
   - en `spaces`: `(parent_id IS NULL) = (category_id IS NULL)`, y la posición nula o de 1 a 99;
   - en `access_points`: `category_id NOT NULL`, y la posición nula o de 1 a 99.

### 7. Permisos

- **Listar categorías**: requiere `spaces.read` en cualquier alcance, porque los formularios las necesitan.
- **Crear, modificar y borrar**: requiere `spaces.manage` con alcance de organización. La regla vive en un nuevo requisito de acceso de Spaces, a nivel organización.
- Un administrador con alcance solo de una propiedad ve las categorías, pero no las edita. Esto es así porque son compartidas por todas las propiedades.

### 8. API

- Las rutas nuevas son `GET`/`POST /api/v1/space-categories` y `PUT`/`DELETE /api/v1/space-categories/{id}`.
- El borrado responde 409 con código estable en dos casos: la categoría está en uso o es una categoría por omisión.
- El nombre duplicado responde 409.
- En los pedidos de espacios y puntos de acceso se quita `weight` y se agregan `categoryId` y `position`. Es un cambio que rompe el contrato, aceptable porque la SPA es el único cliente.

### 9. Interfaz

- **Pantalla "Categorías del árbol"**:
  - Se llega desde la tarjeta "Tu organización" del inicio, junto a "Miembros".
  - Es una tabla con nombre, peso y cantidad de elementos que la usan, ordenada por peso y después por nombre.
  - Tiene alta, edición en línea y borrado. Las categorías por omisión no muestran la acción de borrar, y una en uso muestra el motivo.
  - Quien no gestiona espacios en toda la organización la ve solo para leer.
- **Formularios**:
  - `WeightField` se reemplaza por `CategoryField`: un selector de categorías con su peso ("Acceso · 1").
  - En el alta arranca en la categoría del tipo y la sigue mientras el usuario no elija otra. El estado vive en `AddInsideForm`, como el del peso de D-49.
  - "Avanzado" se despliega y tiene "Posición", vacía por omisión.
- **Ayuda de la puerta**: en el alta de una puerta se muestra "Esta puerta protege la entrada a «{espacio}» y a todo lo que contiene."

## Risks / Trade-offs

- **Se pierden los pesos editados a mano bajo D-49.** Son datos de demostración de hace un día; se anota en la proposal.
- **Una cochera sin hijos que en realidad es un estacionamiento** queda como cochera. Se corrige cambiando el tipo; la categoría no cambia sola, pero en el mismo formulario se puede elegir "Sector".
- **La tabla de tipo a categoría está dos veces, en C# y en TypeScript.** Se mitiga con una prueba de la SPA contra la tabla de la proposal, como en D-49.
- **El orden depende de una tabla de otra entidad.** El listado de espacios carga las categorías de la organización, que son pocas, en una consulta más.
