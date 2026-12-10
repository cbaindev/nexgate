# Design

## Context

- **Grants hoy**: todo permiso es un `Grant` (D-13) con sujeto, destino (espacio o punto de acceso), horario, vigencia, efecto, origen (`manual`, `occupancy` o `reservation`) y usos restantes.
- **Cobertura hoy**: un grant a un espacio cubre todas las puertas de su camino, es decir, las puertas que dan al espacio o a uno de sus ancestros (D-15).
- **Compilación**: `AccessPolicyService.CompileAsync` pide a `IGrantStore.ListCoveringAsync` los grants cuyo destino es un espacio del subárbol al que da la puerta, o la puerta misma. Después filtra los de espacios con reserva (D-43).
- **Grants de ocupación**: Occupancy avisa a Access con `IGroupAccessListener.GroupAccessChangedAsync` el conjunto completo de `(sujeto, espacio, vigencia)` que da cada ocupación. Con eso Access mantiene los grants de origen `occupancy`, que existen para **cada integrante vigente** y para cada espacio ocupado.
- **Interfaz hoy**: la SPA da permisos desde `GrantForm`, con un selector único de espacio o puerta.

## Goals / Non-Goals

**Goals**
- Que cada concesión registre quién la autorizó, y que el autorizante solo pueda autorizar lo que le corresponde.
- Que el autorizado entre solo por las puertas elegidas.
- No tocar el motor de evaluación ni el formato de la política: siguen siendo grants (D-13).

**Non-Goals**
- La aplicación del residente, las invitaciones y los QR.
- Editar una autorización.

## Decisions

### 1. `Authorization` como origen de grants

- **Entidad nueva** en Access: `Authorization`, en la tabla `access.authorization`, con estas columnas:
  - `id`, `organization_id`, `site_id`, `subject_id`;
  - `authorizer_type`: `administration` o `member`;
  - `authorizer_subject_id`: nulo con la administración;
  - `schedule_id`, `valid_from`, `valid_until`, `max_uses`;
  - `created_by`, `created_at`.
- **Tablas hijas**:
  - `access.authorization_space (authorization_id, space_id)`;
  - `access.authorization_entry (authorization_id, access_point_id)`.
- **RLS**: las tres tablas llevan `organization_id` y RLS forzada.
- **Grants derivados**:
  - Cada autorización genera un grant por espacio, con origen `authorization`, `origin_id` igual a la autorización y destino el espacio.
  - Cada grant lleva su propio contador de usos, como hoy un grant a un espacio.
  - Los grants de origen `authorization` no se crean, modifican ni borran por las operaciones de grants (400), igual que los de `occupancy` y `reservation`.
- **Alternativa descartada: un grant por puerta.**
  - Rompe el contador de usos: entrar por el portón y por la puerta de la cochera gastaría dos usos de dos grants distintos.
  - Pierde el espacio autorizado, que la lista y el autorizante necesitan.
- **Alternativa descartada: guardar el autorizante en el grant manual.**
  - Una autorización con varios espacios serían varios grants sueltos, sin nada que los agrupe para listarlos o borrarlos juntos.

### 2. Restricción de puertas en el grant

- **Tabla nueva** `access.grant_entry (grant_id, access_point_id)`:
  - Si un grant no tiene filas, cubre el camino completo, como hoy. Así quedan los de ocupación, los de reserva y las denegaciones.
  - Si tiene filas, cubre solo esas puertas, y solo cuando están en el camino del espacio.
- **Al crear la autorización**, cada grant recibe las puertas elegidas que están en el camino de su espacio.
- **Compilación**: `ListCoveringAsync` agrega la condición "sin restricción, o con la puerta compilada entre sus entradas". El filtro de reservas (D-43) se aplica igual después. El formato de la política y el evaluador no cambian.
- **Alternativa descartada: denegar las puertas no elegidas.** Una denegación gana siempre (D-13), así que bloquearía también los permisos de ocupación del mismo sujeto.

### 3. Tramos del camino

- **Definición**: el tramo de un espacio E en el camino de S es el conjunto de puertas que dan a E (`ToSpaceId = E`), para E igual a S o a cada uno de sus ancestros. Los tramos sin puertas no se cuentan.
- **Validación**: al crear la autorización, el servicio calcula los tramos de cada espacio autorizado y pide al menos una puerta elegida en cada uno. Si falta, responde 400 con el campo `EntryPointIds` y el nombre del tramo.
  - Una puerta que no está en el camino de ningún espacio autorizado también da 400.
  - Si dos espacios comparten un tramo (los dos cuelgan de la raíz), alcanza con elegir la puerta una vez.
- **SPA**: arma los tramos con el árbol que ya tiene (`spaces` y `accessPoints` de la propiedad) y marca sola la puerta de un tramo con una única puerta. El servidor vuelve a validar.
- **Cambios del árbol después de crear la autorización**:
  - Una puerta nueva en un tramo no queda elegida, así que no abre. Es lo conservador.
  - Borrar una puerta elegida la saca de las entradas. Si un tramo queda sin puertas, la lista marca "camino incompleto".

### 4. Alcance del autorizante

- **Administración**: cualquier espacio de la propiedad, incluida la raíz.
- **Integrante (`member`)**:
  - Tiene que ser un sujeto de la propiedad con al menos un grant de origen `occupancy` vigente. Access ya los mantiene para cada integrante vigente, así que no hace falta un contrato nuevo con Occupancy.
  - Puede autorizar los espacios destino de esos grants y sus descendientes (`ISpaceDirectory.GetSubtreeIdsAsync`), y los espacios comunes de la propiedad.
- **Reservas**: las reglas actuales siguen. Se rechaza un espacio que requiere reserva para todos, y uno que la requiere solo para invitados si el autorizado no integra ninguna ocupación.
- **Endpoint de autorizantes**: `GET /sites/{siteId}/authorizers` devuelve la administración y cada integrante vigente con sus espacios autorizables (ids). Lo usa el formulario.
- **Alternativa descartada: solo titular, co-titular y delegados (D-42).** El usuario eligió que pueda autorizar cualquier integrante.

### 5. Fin por pérdida del espacio

- Cuando Access recibe `GroupAccessChangedAsync`, recalcula las autorizaciones de los integrantes afectados.
- **Vigencia de cada grant de una autorización de integrante**: es la intersección de la vigencia de la autorización con la del grant de ocupación que da el alcance. Si son varios, vale la más amplia.
- **Espacios comunes**: la vigencia sale de la última ocupación vigente del autorizante.
- **Sin alcance**: el grant del espacio se borra. La autorización queda con los espacios que le quedan; si no le queda ninguno, se borra.
- **Alternativa descartada: validar el alcance al evaluar en la puerta.** El firmware evalúa sin conexión con la política compilada. El alcance tiene que estar ya reflejado en los grants.

### 6. API

- **Autorizaciones**:
  - `GET /sites/{siteId}/authorizations?subjectId=`;
  - `POST /sites/{siteId}/authorizations`, con `subjectId`, `authorizer` (`{ type, subjectId? }`), `spaceIds[]`, `entryPointIds[]`, `scheduleId?`, `validFrom?`, `validUntil?` y `maxUses?`;
  - `DELETE /authorizations/{id}`.
- **Grants**:
  - `POST /grants` con `effect = allow` responde 400 con el código `grant_allow_requires_authorization`.
  - La lista de grants incluye `authorizationId` y `entryPointIds`.
- **Permisos**: lectura con `access.read` y escritura con `access.manage` en la propiedad, como hoy.

### 7. Migración

- Crea las tablas nuevas con RLS forzada.
- Borra los grants con `origin = 'manual'` y `effect = 'allow'`. El borrado va entre `NO FORCE` y `FORCE`, como en migraciones anteriores.
- Las denegaciones y los grants de ocupación y reserva no cambian.

### 8. SPA

- **`GrantForm`**:
  - Con "Denegar", queda como hoy.
  - Con "Permitir", muestra estos pasos:
    1. autorizante (`Select` con "La administración" y los integrantes "Apellido, Nombre · 5B, Cochera 1");
    2. espacios autorizables, como casillas con la ruta completa;
    3. puertas por tramo (`fieldset` por tramo, con el nombre del espacio al que se entra);
    4. horario, vigencia y usos.
  - Cambiar el autorizante limpia los espacios que ya no puede autorizar.
- **Detalle del sujeto**: muestra cada autorización como una fila con los espacios, "Autorizó: …" y "Entra por: …". Se elimina completa.

## Risks / Trade-offs

- **Datos de desarrollo**: borrar las concesiones manuales los cambia. Lo pidió el usuario.
- **Más carga para el administrador**: dar un permiso pide más datos. Se compensa marcando sola la puerta de un tramo con una única puerta.
- **Árbol que cambia**: si el árbol cambia, una autorización puede quedar con el camino incompleto. Se marca en la lista en vez de completarla sola, porque completarla abriría puertas que nadie eligió.
