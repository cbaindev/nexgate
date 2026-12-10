# Proposal

## Why

D-49 le dio a cada espacio y puerta un peso de 1 a 99. Al cargar un estacionamiento real, al usuario le cuesta decidir qué número corresponde a cada cosa. Por ejemplo:

- Estacionamiento → Portón de acceso → Primer subsuelo → Cochera 1.

Además, el tipo "cochera" sirve hoy para el estacionamiento entero y también para cada plaza, y no queda claro dónde ubicarlo.

El usuario pidió, en la conversación del 09/12/2026:
- **Tipificar el peso**: en vez de un número por elemento, categorías con un peso. El sistema trae las categorías por omisión, pero la organización puede crear las suyas y editar sus pesos.
- **Separar** el estacionamiento de la cochera.
- **Aclarar al crear una puerta** qué queda detrás de ella. La puerta protege el espacio en el que se crea y todo lo que contiene, así que en el ejemplo alcanza con dar permiso en el portón.

## What Changes

- **Categorías del árbol por organización** (D-50):
  - Cada una tiene un nombre (de 1 a 60 caracteres, único en la organización sin distinguir mayúsculas) y un peso de 1 a 99. Dos categorías pueden tener el mismo peso.
  - Cada organización empieza con estas seis categorías por omisión:

    | Categoría | Peso | Tipos que la usan |
    |---|---|---|
    | Acceso | 1 | puerta, portón, barrera, molinete |
    | Circulación | 2 | ascensor |
    | Sector | 3 | edificio, lote, estacionamiento, zona |
    | Nivel | 4 | piso |
    | Común | 5 | área común |
    | Unidad | 6 | unidad, cochera |

  - Se pueden crear categorías nuevas, y renombrar o cambiar el peso de cualquiera.
  - Las categorías por omisión no se borran, porque de ellas sale la categoría de cada tipo. Una categoría propia se puede borrar solo si nadie la usa.
- **Categoría y posición de cada elemento**: reemplazan al peso individual de D-49.
  - **Categoría**: todo espacio que no sea la raíz y toda puerta tienen una. Si no se indica al crear, se usa la categoría por omisión de su tipo. Si no se indica al modificar, se conserva, también cuando cambia el tipo.
  - **Posición**: opcional, de 1 a 99, ordena dentro de la categoría.
  - **Orden entre hermanos**: primero el peso de la categoría, después la posición (los que no tienen posición van al final) y por último el nombre. Si cambia el peso de una categoría, se reordena todo el árbol que la usa.
  - La raíz no tiene categoría y va siempre primera.
- **Estacionamiento y cochera**:
  - Nuevo tipo de espacio `car_park`, "Estacionamiento": un sector que contiene niveles y plazas.
  - `parking` sigue siendo la "Cochera": la plaza individual que se asigna a una ocupación.
  - Las cocheras que ya existen y tienen espacios hijos pasan a ser estacionamientos.
- **Interfaz**:
  - Pantalla "Categorías del árbol" dentro de "Tu organización", para quien gestiona espacios en toda la organización.
  - Los formularios de espacio y puerta reemplazan "Peso en el árbol" por un selector de categoría, que sigue al tipo mientras el usuario no lo elija a mano, y por "Posición", dentro de "Avanzado".
  - El formulario de alta de una puerta explica que protege la entrada al espacio en el que se crea y a todo lo que contiene.
- **Datos existentes**:
  - Una migración crea las categorías por omisión en cada organización y le asigna a cada elemento la categoría de su tipo, sin posición.
  - El peso individual desaparece. Los pesos editados a mano bajo D-49 no se conservan.

**BREAKING** en la API: se quita `weight` de los pedidos de espacios y puntos de acceso. Se agregan `categoryId` y `position`, y en las respuestas `weight` pasa a ser el peso de la categoría, solo de lectura. La SPA es el único cliente.

Fuera de alcance:
- Reglas de qué tipo va dentro de cuál. La categoría solo ordena.
- Reordenar arrastrando en el árbol.
- Cambiar el recorrido de acceso o los permisos: siguen como hoy.

Decisiones: D-50 (nueva, reemplaza el peso individual y los pesos fijos de D-49), D-06, D-13, D-48.

**Seguridad, privacidad y multitenancy**:
- Las categorías llevan `organizacion_id` y RLS.
- Leerlas requiere permiso de lectura de espacios en cualquier alcance. Crearlas, modificarlas y borrarlas requiere `spaces.manage` con alcance de toda la organización.
- No contienen datos personales.

## Capabilities

### New Capabilities

- `space-categories`: categorías del árbol por organización, con nombre y peso, por omisión y propias.

### Modified Capabilities

- `space-tree`: tipo estacionamiento, categoría y posición del espacio, y orden de la lista.
- `access-points`: categoría y posición del punto de acceso, y orden de la lista.
- `admin-shell`: pantalla de categorías, selector de categoría y posición en los formularios, orden del árbol y ayuda al crear una puerta.

## Impact

- Dominio, datos y servicio de Spaces:
  - entidad `SpaceCategory` y tabla `space_category`;
  - `category_id` y `sort_position` en `spaces` y `access_points`, sin `sort_weight`;
  - tipo `car_park`;
  - creación de las categorías por omisión al crear una organización;
  - migración con relleno.
- API: controlador `SpaceCategoriesController`, cambios en los modelos de espacios y puntos de acceso, y regenerar `api/nexgate-v1.openapi.json`.
- SPA:
  - pantalla de categorías;
  - `model.ts` (categoría por tipo y comparador);
  - `SpaceTreeView`, `SpaceForm`, `AccessPointForm`, `AddInsideForm` y `WeightField`, que se reemplaza;
  - `es.json`, la API falsa y las pruebas.
- Documentación: `docs/01` (D-50, que reemplaza en parte a D-49), `docs/08` (11h) y el README de la SPA.
