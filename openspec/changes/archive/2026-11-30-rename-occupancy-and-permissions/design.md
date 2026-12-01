# Design

## Context

- **"Grupo"** aparece en cuatro lugares:
  - unas 30 entradas de `src/i18n/es.json`;
  - las direcciones de la SPA (`/grupos` y `?grupo=`);
  - los textos en español de `GroupsController` y `ReservationsController`;
  - la documentación (D-41, D-42, D-44, `docs/02`, `docs/03` y los README).
- **"Accesos"** es la etiqueta de una sección (`sections.access`), el título de su página y la dirección `/accesos`.
- **"Ocupación"** ya se usa en D-06 y en la pestaña de espacios del grupo para el vínculo de la unidad con un espacio (`Occupancy` en el código). En la interfaz ese vínculo hoy se lee como "espacios ocupados" y "ocupar un espacio".

## Goals / Non-Goals

**Goals**
- Que ninguna pantalla ni texto de la API diga "grupo" para hablar de una unidad.
- Que no haya dos conceptos que se llamen "ocupación" en la interfaz.
- Que las direcciones viejas sigan funcionando.

**Non-Goals**
- Renombrar `Unit`, `Occupancy`, `Access` o las rutas de la API.
- Rehacer la sección de accesos más allá de su nombre.

## Decisions

### 1. "Ocupación" para la unidad, "espacio ocupado" para el vínculo

- La unidad se llama "ocupación" en singular y "Ocupaciones" como sección.
- El vínculo con un espacio no se nombra como sustantivo: la pestaña es "Espacios", la acción es "Ocupar un espacio" y la lista es "Espacios ocupados".
- 9b (`add-occupancy-access-templates`) va a hablar de "rol de la ocupación en el espacio" (propietario, inquilino). Su texto en el plan se ajusta al proponerlo.
- Alternativa descartada: "Distribución". Se lee como reparto de espacios, no como las personas que los ocupan.

### 2. Concordancia

"Grupo" es masculino y "ocupación" femenino: cada texto se revisa a mano, no con un reemplazo ("el grupo elegido" → "la ocupación elegida", "Nuevo grupo" → "Nueva ocupación"). Los textos que dicen "hogar" o "equipo" no cambian.

### 3. "Permisos" como sección

- `sections.access` pasa a "Permisos", y el título y la descripción de la página se ajustan.
- Adentro, la palabra "permiso" ya nombra a los otorgamientos de una persona. Se mantiene: la sección muestra justamente eso, persona por persona.

### 4. Direcciones

- `propertySections` cambia `path` a `ocupaciones` y `permisos`.
- Las direcciones dentro de la propiedad con `grupos` y `accesos` redirigen con `replace`, conservando la consulta. Además, `?grupo=` se traduce a `?ocupacion=`.
- Las direcciones viejas de fuera de la propiedad (`/grupos`, `/accesos`) siguen redirigiendo como hoy, ahora a la ruta nueva.

### 5. Pruebas que impiden que vuelva "grupo"

- **SPA**: la prueba del catálogo suma una regla que falla si un texto contiene la palabra "grupo" o "grupos" (`\bgrupos?\b`), igual que con "sitio".
- **API**: la prueba de textos del contrato suma la misma regla para `summary` y `description`.

## Risks / Trade-offs

- **"Ocupación" en dos sentidos en el código y en la interfaz**: el código mantiene `Occupancy` para el vínculo y `Unit` para la ocupación. Se anota en `docs/02` y en D-45, con la tabla de equivalencias.
- **Enlaces guardados**: cubiertos por las redirecciones.
