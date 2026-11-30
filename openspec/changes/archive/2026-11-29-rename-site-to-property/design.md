# Design

## Context

"Sitio" aparece en tres lugares que ve una persona:

- La SPA: unas 40 entradas de `src/i18n/es.json`, la dirección `/sitios`, el parámetro `?sitio=` y la etiqueta del tipo de espacio `site`.
- La documentación de la API: los `EndpointSummary` y `EndpointDescription` en español de los controllers, que salen en Swagger y en `schema.d.ts`, y los mensajes en español de algunas respuestas de error.
- La documentación del proyecto: `docs/`, `README.md`, `openspec/config.yaml` y los propósitos de los specs.

El resto (entidades, tablas, rutas `/sites/{siteId}`, permisos `sites.*`, códigos de error, claves del catálogo como `sitePicker.noSites`) son identificadores en inglés y quedan como están (D-37).

## Goals / Non-Goals

**Goals**
- Que ninguna pantalla, mensaje de error ni texto de la documentación de la API diga "sitio".
- Que el contrato cambie solo en textos, sin romper clientes ni dispositivos.

**Non-Goals**
- Renombrar `Site` en el código o en la API.
- Reescribir comentarios del código.

## Decisions

### 1. "Propiedad" solo para las personas

- Se cambia todo texto en español que lea una persona: interfaz, documentación de la API, mensajes de error y documentación del proyecto.
- Se mantiene todo identificador: nombres de tipos y campos, rutas, permisos, códigos de error, claves del catálogo y nombres de archivos y componentes (`SitePicker`, `useSelectedSite`).
- Alternativa descartada: renombrar también el código a `Property`. Es mucho cambio sin valor para el usuario, toca el contrato y el firmware, y `Property` es ambiguo en C#.

### 2. Concordancia de género y número

"Sitio" es masculino y "propiedad" femenino, así que no alcanza con reemplazar la palabra: cada texto se revisa a mano ("el sitio elegido" → "la propiedad elegida", "un sitio entero" → "una propiedad entera", "todos los sitios" → "todas las propiedades"). La revisión se hace mirando cada pantalla en el navegador.

### 3. Direcciones de la SPA

- La sección pasa a `/propiedades`. `/sitios` queda como ruta que redirige a `/propiedades` con `replace`, conservando la consulta, para los enlaces guardados.
- El parámetro `?sitio=` pasa a `?propiedad=` (constante `siteParam`). No se acepta el viejo: el selector actual va a ser reemplazado por la navegación de 7i y una dirección vieja solo hace que se vuelva a elegir la propiedad.

### 4. Una prueba que impide que vuelva "sitio"

Una prueba del catálogo falla si algún texto de `es.json` contiene "sitio" como palabra (sin distinguir mayúsculas). En el backend, una prueba de la API recorre el documento OpenAPI y falla si algún `summary` o `description` lo contiene. Así el nombre viejo no vuelve con una pantalla o un endpoint nuevo.

## Risks / Trade-offs

- **Código y pantalla con nombres distintos** (`Site` en el código, "Propiedad" en la pantalla): quien lee el código tiene que saber la equivalencia. Mitigación: queda en D-37, en `docs/02` y en `openspec/config.yaml`.
- **Specs en inglés con "site"**: los specs siguen hablando de "site" porque se escriben en inglés. El requisito nuevo de `admin-shell` deja dicho cómo se llama en la interfaz.
