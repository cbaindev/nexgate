# Proposal

## Why

En la pantalla de espacios, las puertas viven en una pestaña aparte de los espacios. El usuario preguntó por qué (conversación del 09/12/2026): una puerta es parte real de la propiedad, y verla fuera del árbol obliga a ir y volver entre pestañas para entender qué puerta da a qué espacio. Pidió unificar todo en el árbol de la propiedad y unificar los tipos de puerta con los de espacio.

Decisiones del usuario al explorar el cambio:
- Se unifica **en la interfaz**. Por dentro, la puerta sigue siendo un punto de acceso (D-13): de ella dependen los dispositivos, los permisos, la política firmada y los eventos, y todo eso no cambia.
- La puerta cuelga del **espacio al que da acceso**. Desde dónde se entra (el pasillo, o afuera) queda como dato de la puerta, que es como hoy se calcula el camino de acceso.

## What Changes

- **Puertas en el árbol** (D-48):
  - Cada punto de acceso aparece en el árbol debajo del espacio al que da acceso, con el ícono de su tipo, después de los espacios hijos. La puerta de entrada a la propiedad cuelga de la raíz.
  - El filtro por nombre encuentra también puertas, y muestra los espacios que las contienen.
  - Al elegir una puerta, el detalle muestra su tipo, el espacio al que da acceso, desde dónde se entra (o "desde afuera") y su modo de fallo explicado, con editar y eliminar para quien puede gestionar ese espacio.
  - La dirección elige una puerta con `?puerta=`, como un espacio con `?espacio=`.
- **Un solo selector de tipos**:
  - "Agregar adentro" de un espacio ofrece en una sola lista los tipos de espacio (edificio, piso, unidad…) y los de puerta (puerta, portón, barrera, molinete, ascensor), agrupados.
  - Con un tipo de espacio se carga un espacio como hoy. Con un tipo de puerta se carga una puerta que da acceso a ese espacio: nombre, desde dónde se entra (opcional) y modo de fallo, que sigue siendo obligatorio y sin valor por omisión.
  - Editar una puerta permite cambiar su tipo entre los de puerta, el espacio al que da acceso y desde dónde se entra.
- **Sin pestaña "Puertas"**: la sección se llama "Espacios" y muestra solo el árbol y el detalle. Las direcciones viejas con `?vista=puertas` llevan a la sección.
- El detalle de un espacio sigue mostrando las puertas que entran a él, ahora como enlaces a cada puerta del árbol.

Fuera de alcance:
- Convertir la puerta en un espacio en el modelo, la API o la base: se descartó por su costo (dispositivos, permisos, política, eventos y vectores del firmware).
- Mostrar en el detalle de la puerta qué dispositivo la controla (sigue en la sección de dispositivos).
- Cambios en la API o el contrato OpenAPI.

Decisiones: D-48 (nueva), D-06 (espacios), D-13 (permisos sobre puertas y espacios), D-15 (camino de acceso derivado).

**Seguridad, privacidad y multitenancy**: sin cambios. La interfaz solo reordena lo que ya muestra; las acciones siguen limitadas por el alcance de `spaces.manage` y el servidor verifica cada operación.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-shell`: la pantalla de espacios muestra y carga las puertas en el árbol, con un solo selector de tipos, y deja de tener la pestaña de puertas.

## Impact

- **SPA**: `SpacesPage.tsx` (sin pestañas, selección de puerta), `SpaceTreeView.tsx` (puertas como hojas), `SpaceForm.tsx` y el formulario de puerta de `AccessPointsTab.tsx` (unificados en un alta con un solo selector de tipos), un detalle de puerta, `SpaceDetail.tsx` (enlaces), `model.ts` (catálogo de tipos), textos, API simulada y pruebas.
- **Backend**: sin cambios.
- **Documentación**: `docs/01` (D-48), `docs/08` (11f) y el README de la SPA.
