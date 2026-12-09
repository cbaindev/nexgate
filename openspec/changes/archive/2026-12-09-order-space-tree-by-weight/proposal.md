# Proposal

## Why

Desde D-48, el árbol de la propiedad muestra espacios y puertas juntos. Los hermanos se ordenan por nombre, y las puertas van siempre después de los espacios. Por eso la entrada de la propiedad queda al final, mezclada entre ascensores y edificios.

El usuario pidió darle un peso a cada elemento para que el árbol quede organizado jerárquicamente (conversación del 09/12/2026):
- La propiedad lleva el peso 0, asignado al crearla y fijo.
- Al resto se le asigna un peso: por ejemplo, la puerta de ingreso 1 y los ascensores 2.
- Los hijos de cada elemento siguen apareciendo dentro de él, ordenados por su propio peso.

Los pesos que se asignan por omisión, según el tipo, quedan fijos en el sistema y no se configuran por organización.

## What Changes

- **Peso de cada espacio y cada puerta** (D-49):
  - Es un número entero de 0 a 99.
  - La raíz de la propiedad tiene siempre 0, y no se puede cambiar.
  - Los demás espacios y las puertas tienen un peso de 1 a 99, que se puede cambiar al crearlos o editarlos.
  - Si no se indica, toma el peso por omisión de su tipo:

    | Peso | Tipos |
    |---|---|
    | 1 | puerta, portón, barrera, molinete |
    | 2 | ascensor |
    | 3 | edificio, lote |
    | 4 | piso, cochera |
    | 5 | unidad, área común |
    | 6 | zona |

  - Cambiar el tipo no cambia el peso que ya tiene.
- **Orden del árbol**:
  - Entre hermanos, espacios y puertas juntos, va primero el de menor peso.
  - Si dos tienen el mismo peso, se ordenan por nombre.
  - Cada elemento sigue debajo de su padre: los espacios bajo su padre, y las puertas bajo el espacio al que dan acceso.
  - La API devuelve los espacios en ese orden, y los puntos de acceso por peso y después por nombre.
- **Interfaz**:
  - Los formularios de espacio y de puerta tienen el campo "Peso en el árbol", ya cargado con el peso del tipo elegido.
  - Si el usuario no lo tocó y cambia el tipo en el alta, el campo sigue al nuevo tipo.
  - El formulario de la raíz no muestra el campo.
- **Datos existentes**: una migración asigna a cada espacio y a cada punto de acceso el peso de su tipo, y 0 a cada raíz.

Fuera de alcance:
- Pesos por omisión configurables por organización. El usuario eligió que sean fijos en el sistema.
- Validar qué tipo puede ir dentro de cuál (por ejemplo, impedir un edificio dentro de un piso). El peso solo ordena.
- Reordenar arrastrando en el árbol.

Decisiones: D-49 (nueva), D-06 (espacios), D-13 (puntos de acceso), D-48 (puertas en el árbol).

**Seguridad, privacidad y multitenancy**: el peso es una columna más de tablas que ya tienen `organizacion_id` y RLS. Lo cambia solo quien puede gestionar el espacio (`spaces.manage` en su alcance), y no contiene datos personales.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `space-tree`: peso de cada espacio y orden de la lista por peso y nombre.
- `access-points`: peso de cada punto de acceso y orden de la lista por peso y nombre.
- `admin-shell`: campo de peso en los formularios y orden del árbol con espacios y puertas mezclados.

## Impact

- Dominio, datos y servicio de Spaces: columna `sort_weight` en `spaces` y `access_points`, con migración y relleno.
- Contratos, modelos de la API y `api/nexgate-v1.openapi.json`: `weight` opcional en el alta y la edición, y presente en las respuestas.
- SPA: `model.ts` (pesos por omisión y orden), `SpaceTreeView`, `SpaceForm`, `AccessPointForm`, `AddInsideForm`, `es.json`, la API falsa y las pruebas.
- Documentación: `docs/01` (D-49) y `docs/08` (11g).
