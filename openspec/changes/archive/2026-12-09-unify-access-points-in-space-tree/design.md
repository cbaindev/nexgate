# Design

## Context

- `SpacesPage.tsx` tiene dos pestañas: "Espacios" (árbol `SpaceTreeView` + `SpaceDetail` + `SpaceForm`) y "Puertas" (`AccessPointsTab`: lista, formulario y eliminación), con `?vista=puertas` en la dirección.
- La API trata espacios y puntos de acceso por separado (`/sites/{id}/spaces` y `/sites/{id}/access-points`), con permisos `spaces.read` y `spaces.manage`. `useSiteStructure` ya trae los dos.
- Un punto de acceso tiene `toSpaceId`, `fromSpaceId` opcional y `failMode`; gestionarlo exige poder gestionar su espacio de destino (`canManageSpace`).

## Goals / Non-Goals

**Goals**
- Ver la propiedad completa, espacios y puertas, en un solo árbol.
- Cargar puertas desde el espacio, con el mismo gesto que un espacio.

**Non-Goals**
- Cambiar el modelo o la API (decisión del usuario).

## Decisions

### 1. El árbol mezcla dos clases de nodo

- `SpaceTreeView` recibe los puntos de acceso y los dibuja como hojas debajo de su `toSpaceId`, después de los hijos espacios, con el ícono de su tipo (`accessPointIcons`). No se expanden.
- La selección usa `?espacio=` o `?puerta=`, nunca las dos: elegir una quita la otra.
- El filtro busca en los nombres de espacios y puertas; una puerta que coincide hace visibles sus ancestros, como un espacio.
- Alternativa descartada: convertir cada puerta en un `Space` de la SPA. Mezclaría dos contratos de la API y obligaría a fingir campos (profundidad, área común) que la puerta no tiene.

### 2. Un catálogo de tipos para "Agregar adentro"

- `model.ts` expone un catálogo con dos grupos, espacios (`childSpaceTypes`) y puertas (`accessPointTypes`), cada uno con su ícono y su nombre.
- El formulario de alta (`AddInsideForm`) muestra un `<select>` con `<optgroup>` por grupo. Según el tipo elegido muestra los campos de espacio (nombre, área común) o los de puerta (nombre, desde dónde, modo de fallo) y llama a la API que corresponde. El espacio al que da acceso la puerta es el espacio donde se agrega.
- Editar sigue siendo por clase: un espacio no se convierte en puerta ni al revés, porque son recursos distintos de la API.
- Alternativa descartada: dos botones ("Agregar espacio", "Agregar puerta"). El usuario pidió unificar los tipos.

### 3. Detalle de la puerta

- `AccessPointDetail` reemplaza la fila de la lista: tipo, a dónde da acceso (enlace al espacio), desde dónde (enlace o "desde afuera") y modo de fallo explicado; editar y eliminar con confirmación, con el mensaje del servidor si la controla un dispositivo.
- El formulario de edición de puerta es el de `AccessPointsTab`, movido a `AccessPointForm.tsx`; permite cambiar el espacio de destino, y entonces la puerta se mueve en el árbol.

### 4. Sin pestañas

- `SpacesPage` deja de usar `Tabs`; `?vista=puertas` se ignora y se quita de la dirección. `AccessPointsTab.tsx` se elimina.
- La sección y su título pasan a llamarse "Espacios"; el contador del árbol dice cuántos espacios y cuántas puertas hay.

## Risks / Trade-offs

- **Árboles grandes**: cada espacio suma sus puertas como hojas. Con decenas de puertas por piso el árbol crece; el filtro y el colapso por nivel lo mantienen usable.
- **Dos recursos detrás de un nodo**: la SPA tiene que tratar distinto editar y eliminar según la clase; se encapsula en el detalle de cada una.
