# Proposal

## Why

Hoy un permiso que concede acceso no dice quién lo autorizó. Además, un permiso a un espacio abre todas las puertas de su camino de acceso (D-15), así que no se puede limitar por dónde entra la persona.

Un ejemplo: el inquilino del 5B le da permiso a su cochera a un mecánico, para que entre por el portón de autos y no por el ingreso peatonal.

El usuario pidió, en la conversación del 09/12/2026:
- **Autorizante obligatorio**: al dar un permiso se define quién lo autoriza.
- **Alcance del autorizante**: solo puede autorizar los espacios asignados a él y los espacios comunes.
- **Espacios y accesos**: se eligen uno o varios espacios y, después, uno o varios de los accesos a esos espacios por los que puede ingresar el autorizado.

Respuestas del usuario a las preguntas abiertas:
- **La administración** también puede ser autorizante, y autoriza cualquier espacio de la propiedad.
- **Cualquier integrante vigente** de una ocupación puede autorizar, no solo el titular.
- **Los accesos se eligen por tramo** del camino, con al menos uno por tramo.
- **Los permisos manuales de concesión que ya existen se borran.**

## What Changes

- **Permiso con autorizante** (D-51): todo permiso que concede acceso se da como una *autorización*, con estos datos:
  - **sujeto** autorizado;
  - **autorizante**:
    - **la administración**, que autoriza cualquier espacio de la propiedad;
    - **un integrante vigente de una ocupación** de la propiedad, que autoriza solo los espacios que ocupan sus ocupaciones (con lo que contienen) y los espacios comunes;
  - **espacios**: uno o varios, dentro del alcance del autorizante;
  - **accesos de ingreso**: una o varias puertas del camino de acceso de esos espacios;
  - **horario, vigencia y máximo de usos**: como hoy.
- **Accesos por tramo**:
  - El camino de acceso de un espacio se divide en tramos, uno por cada espacio que se atraviesa: "para entrar a la propiedad", "para entrar al Estacionamiento", etc. Cada tramo reúne las puertas que dan a ese espacio.
  - La autorización debe tener al menos una puerta elegida en cada tramo de cada espacio autorizado; si no, el camino queda cortado. Un tramo con una sola puerta la elige solo.
- **Cobertura**:
  - Una autorización abre solo las puertas elegidas. Las otras puertas del camino no abren por ella, aunque lleven al mismo espacio. Esto modifica D-15.
  - Los permisos que salen de una ocupación o de una reserva siguen cubriendo el camino completo, como hoy.
- **El autorizante pierde el espacio**: si deja de integrar la ocupación, o si la ocupación deja de ocupar el espacio, la autorización deja de valer para ese espacio. Con la administración como autorizante, esto no aplica.
- **Denegaciones**: siguen siendo permisos manuales, sin autorizante, y siguen ganando siempre (D-13).
- **Permisos manuales de concesión**: ya no se pueden crear. La migración borra los que existen. Las denegaciones y los permisos de ocupaciones y reservas se mantienen.
- **Interfaz** (sección Permisos → persona → "Nuevo permiso"):
  - Con efecto "Permitir", el formulario pide, en este orden:
    1. el autorizante;
    2. los espacios que puede autorizar;
    3. las puertas, agrupadas por tramo;
    4. horario, vigencia y usos.
  - La lista de permisos muestra quién autorizó y por qué puertas entra la persona.

**BREAKING** en la API:
- `POST /grants` ya no acepta el efecto `allow`.
- Las concesiones se crean y se borran con las operaciones nuevas de autorizaciones.
- La SPA es el único cliente.

Fuera de alcance:
- Que el propio residente dé permisos desde su aplicación (cambio 19, `add-resident-pwa`). Por ahora la administración registra quién autoriza.
- Invitaciones, QR y accesos temporales (cambios 11 a 14). Cuando lleguen, van a usar las autorizaciones.
- Modificar una autorización: se borra y se vuelve a crear, como hoy los permisos.
- Cambiar los permisos que salen de ocupaciones y reservas.
- Avisos al autorizante.

Decisiones: D-51 (nueva, modifica D-15), D-07, D-13, D-42, D-43, D-47, D-48, D-50.

**Seguridad, privacidad y multitenancy**:
- Las autorizaciones y sus espacios y puertas llevan `organizacion_id` y RLS, como el resto del módulo Access.
- El autorizante se guarda como `SujetoId`, nunca con el documento.
- El servidor valida el alcance del autorizante y que cada puerta esté en el camino. Un sujeto, espacio o puerta de otra propiedad u organización recibe el mismo 400 que uno inexistente.
- Gestionar autorizaciones requiere el mismo permiso que hoy gestionar permisos (`access.manage` en la propiedad).
- El cambio solo restringe el acceso: una autorización nunca abre más puertas que un permiso de hoy al mismo espacio.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `access-grants`:
  - las concesiones manuales pasan a ser autorizaciones con autorizante, espacios y accesos de ingreso;
  - alcance del autorizante;
  - cobertura por puertas elegidas;
  - fin de la autorización cuando el autorizante pierde el espacio;
  - reserva.
- `admin-shell`: formulario de permiso con autorizante, espacios y accesos por tramo, y lista de permisos con autorizante y accesos.

## Impact

- **Dominio y datos de Access**:
  - entidad `Authorization` con sus espacios y puertas;
  - origen de otorgamiento `authorization`;
  - restricción de puertas en el otorgamiento;
  - migración que borra las concesiones manuales.
- **Servicio**:
  - alcance del autorizante, a partir de Occupancy (`IUnitDirectory`) y Spaces;
  - tramos del camino;
  - compilación de la política con las puertas elegidas;
  - escucha de cambios de integrantes y espacios ocupados.
- **API**:
  - controlador de autorizaciones y de autorizantes;
  - `POST /grants` solo para denegaciones;
  - regenerar `api/nexgate-v1.openapi.json`.
- **SPA**:
  - `GrantForm` con autorizante, espacios y tramos;
  - detalle del sujeto;
  - `es.json`, la API falsa y las pruebas.
- **Documentación**:
  - `docs/01`: D-51 y nota en D-15;
  - `docs/08`: fila 11i;
  - README de la SPA.
