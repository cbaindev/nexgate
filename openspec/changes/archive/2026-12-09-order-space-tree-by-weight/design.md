# Design

## Context

- `SpacesServices` lista los espacios por profundidad y arma el orden de árbol con los hermanos por nombre. La SPA vuelve a ordenar los hermanos por nombre en `model.ts` (`buildTree`).
- Los puntos de acceso se listan por nombre. `SpaceTreeView` los dibuja como hojas bajo su `toSpaceId`, después de los espacios hijos (D-48).
- `Space` y `AccessPoint` son entidades del dominio de Spaces, en las tablas `spaces` y `access_points`, ambas con `organizacion_id` y FORCE RLS.

## Goals / Non-Goals

**Goals**
- Que cada elemento del árbol tenga un peso, editable salvo en la raíz, que ordene a los hermanos.
- Que sin hacer nada el árbol ya quede bien ordenado, gracias al peso por omisión de cada tipo.

**Non-Goals**
- Pesos por omisión configurables por organización.
- Reglas de qué tipo puede contener a cuál.

## Decisions

### 1. El peso es de cada elemento; el tipo solo da el valor inicial

- El usuario pide asignar pesos a elementos concretos ("la puerta de ingreso 1, los ascensores 2"), no solo a tipos. Por eso el peso es un atributo de `Space` y de `AccessPoint`: `SortWeight`, un `int` de 0 a 99.
- La tabla de pesos por omisión vive en el dominio de Spaces (`SortWeights.Default(type)`), así la API y la migración usan los mismos valores. La SPA la replica en `model.ts`, y una prueba compara las dos.
- Alternativa descartada: un peso solo por tipo. No permite subir una puerta concreta por encima de otra del mismo tipo.

### 2. Reglas en el dominio

- `Space.CreateRoot` fija 0.
- `Space.Create` y `AccessPoint.Create` reciben `int? weight`: con `null` usan el peso del tipo, y si no, validan que esté entre 1 y 99.
- `Update` recibe `int? weight`: con `null` conserva el actual.
- Para la raíz, un peso distinto de 0 da un error de validación del campo `weight` (HTTP 400). Un `null` o un 0 se aceptan.
- Cambiar el tipo no recalcula el peso, porque el usuario pudo haberlo elegido a mano.

### 3. Orden

- **Servidor**:
  - El orden de árbol de los espacios compara a los hermanos por `(SortWeight, Name)`, con el nombre sin distinguir mayúsculas.
  - Los puntos de acceso se listan por `(SortWeight, Name)`.
- **SPA**:
  - `buildTree` ordena a los hermanos con un mismo comparador `compareByWeight`.
  - `SpaceTreeView` mezcla, bajo cada espacio, sus hijos espacios y sus puertas en una sola lista ordenada con ese comparador. Ya no van primero los espacios.
  - El nombre se compara con `localeCompare('es', { numeric: true })`, como hoy.

### 4. Datos existentes

- La migración agrega `sort_weight integer not null default 0` a `spaces` y `access_points`.
- Después rellena con el peso del tipo cada espacio con padre y cada punto de acceso, y deja 0 en las raíces.
- El UPDATE va entre `NO FORCE` y `FORCE ROW LEVEL SECURITY`, como en las migraciones de datos anteriores.
- El `CHECK` de rango (`sort_weight between 0 and 99`) va en la misma migración.

### 5. Formularios

- `SpaceForm`, `AccessPointForm` y `AddInsideForm` muestran el campo numérico "Peso en el árbol", con la ayuda "Entre hermanos aparece primero el de menor peso."
- En el alta, el campo empieza con el peso del tipo elegido. Mientras el usuario no lo edite, cambiar el tipo lo actualiza; una vez editado, se respeta su valor.
- En la edición muestra el valor guardado.
- La raíz no muestra el campo.

## Risks / Trade-offs

- **Dos copias de la tabla por omisión (C# y TypeScript).** Se mitiga con una prueba de la SPA que valida los valores contra la tabla de la proposal, y con una del dominio que fija los mismos valores.
- **Muchos elementos con el mismo peso.** Quedan ordenados por nombre, igual que hoy, así que no empeora nada.
