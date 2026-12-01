# Design

## Context

- **Grupos** (`add-occupancy-model`): ya existen en Occupancy, con integrantes y vigencias. El acceso que dan se publica a Access con un gancho idempotente (`IGroupAccessListener`), que mantiene otorgamientos de origen `occupancy` con el grupo en `origin_id`.
- **Espacios comunes**: se marcan con `is_common` en Spaces. Hoy no tienen más configuración.
- **Invitaciones** (cambio 11): todavía no existen. Un invitado hoy es un sujeto registrado con su ficha.

## Goals / Non-Goals

**Goals**
- Modelar el ciclo completo de una reserva y que solo una reserva aprobada dé acceso, y solo en su horario.
- Que la regla de alcance ("solo invitados" o "todos") se cumpla también en los permisos manuales.
- Dejar el lugar donde se van a colgar las invitaciones.

**Non-Goals**
- Pedidos desde la cuenta del residente, reglas de uso, costos, morosidad y avisos.

## Decisions

### 1. Configuración en Spaces

- Se suman a `spaces.space`:
  - `reservation_required` (bool);
  - `reservation_scope` (`guests` o `everyone`, nulo si no requiere reserva).
- Solo un espacio con `is_common` puede requerir reserva (400 si no).
- Se cambian con `PUT /spaces/{id}/reservation` y `spaces.manage`. Así no cambia el `PUT` del espacio, que ya usa la SPA.
- **Lectura para otros módulos**: `SpaceDto` suma `ReservationRequired` y `ReservationScope`, y los otros módulos los leen con `ISpaceDirectory.GetSpaceAsync` (no hizo falta un método aparte).
- **Al dejar de requerir reserva**: las reservas existentes no se borran y siguen dando acceso hasta su fin. Es lo más previsible para quien ya reservó.

### 2. Reservas en Occupancy

| Tabla (`occupancy`) | Campos |
|---|---|
| `reservation` | id, organization_id, site_id, space_id, unit_id, requested_by (integrante), starts_at, ends_at, status (`pending`, `approved`, `rejected`, `cancelled`), decided_by (usuario), decided_at, decision_note, created_at |
| `reservation_guest` | id, organization_id, reservation_id, subject_id, created_at. Índice único (reservation_id, subject_id) |

**Reglas**:
- El espacio requiere reserva y es de la misma propiedad que el grupo.
- `requested_by` es un integrante vigente del grupo.
- `ends_at` va después de `starts_at` y la reserva dura como mucho 24 horas, para evitar errores de carga.
- **Transiciones**:
  - una reserva pendiente se aprueba o se rechaza;
  - una pendiente o aprobada se cancela;
  - las rechazadas y canceladas no cambian más.
- **Al aprobar** se verifica que no se pise con otra reserva aprobada del mismo espacio (`[starts_at, ends_at)` se cruzan). Si se pisa, responde 409 `reservation_overlap`. Las pendientes sí se pueden pisar entre sí, porque el administrador elige cuál aprobar.
- **Autorizados**: personas de la misma propiedad, que se suman o se quitan mientras la reserva no esté rechazada ni cancelada.

### 3. Acceso de la reserva por gancho

- `IReservationAccessListener.ReservationAccessChangedAsync(siteId, reservationId, spaceId, IReadOnlyList<Guid> subjectIds, from, until)` recibe el conjunto completo.
  - En una reserva aprobada, son los autorizados y, con alcance `everyone`, los integrantes vigentes del grupo.
  - En cualquier otro estado, el conjunto es vacío.
- Access sincroniza los otorgamientos de origen `reservation` con `origin_id = reservationId`: crea, borra o cambia, igual que `OccupancyGrants`.
- Tienen efecto `allow`, sin horario, sin límite de usos y con la vigencia de la reserva.
- Se avisa después de aprobar, rechazar, cancelar o cambiar autorizados, y también cuando cambian los integrantes de un grupo que tiene reservas aprobadas con alcance `everyone`.
- El paso de `migrate` vuelve a publicar todas las reservas aprobadas que no terminaron.

### 4. Regla de los permisos manuales

- `GrantService.CreateAsync` consulta la regla del espacio cuando un permiso que permite tiene como destino un espacio con reserva, o un punto de acceso que da a uno.
  - **Alcance `everyone`**: 400 `reservation_required`.
  - **Alcance `guests`**: si el sujeto no integra ningún grupo de la propiedad, 400 `reservation_required`. Lo pregunta a Occupancy con un contrato nuevo, `IUnitDirectory.IsMemberOfAnyUnitAsync(subjectId)`.
- Un permiso a un ancestro del espacio, por ejemplo a toda la propiedad, también cubre el espacio con reserva por el camino de acceso (D-13). Para que la regla no se pueda saltear así:
  - **la compilación de la política no incluye** los permisos manuales de no integrantes, o de cualquiera con alcance `everyone`, en los puntos que dan a un espacio con reserva;
  - solo cuentan ahí los permisos de origen `reservation` (y los de `occupancy` y los manuales de integrantes, con alcance `guests`).
  - Esto se resuelve en `AccessPolicyService.CompileAsync`: al armar las entradas de un punto que da a un espacio con reserva, aplica el mismo filtro.
- **Las denegaciones no se filtran nunca.**
- Para filtrar, la compilación pide a Occupancy los integrantes de los grupos de la propiedad (`IUnitDirectory.MemberSubjectIdsAsync(siteId)`).

### 5. API

| Ruta | Qué hace | Permiso |
|---|---|---|
| `GET /sites/{siteId}/reservations?spaceId=&from=&to=` | Lista | `access.read` |
| `POST /sites/{siteId}/reservations` | Pide: espacio, grupo, quién pide, inicio y fin | `access.manage` |
| `POST /reservations/{id}/approval` | Aprueba | `access.manage` |
| `POST /reservations/{id}/rejection` | Rechaza, con un motivo | `access.manage` |
| `POST /reservations/{id}/cancellation` | Cancela | `access.manage` |
| `POST /reservations/{id}/guests` y `DELETE /reservations/{id}/guests/{subjectId}` | Suma o quita autorizados | `access.manage` |
| `PUT /spaces/{id}/reservation` | Configura la reserva del espacio | `spaces.manage` |

**Errores**:
- 409 `reservation_overlap` (se pisa con una aprobada);
- 409 `reservation_state` (la transición no corresponde);
- 400 `reservation_required` (permiso manual no permitido);
- 400 si el espacio no requiere reserva o el que pide no integra el grupo.

### 6. Pantallas

- **Sección "Reservas"** (`/propiedades/{id}/reservas`), visible con `access.read` sobre la propiedad entera:
  - **Selector de espacio**, con solo los espacios que requieren reserva.
  - **Agenda** de los próximos 30 días, agrupada por día, con estado, grupo, horario y autorizados.
  - **Formulario de pedido**: grupo, quién pide, día, desde y hasta, en la hora de la propiedad.
  - **Acciones**: aprobar (directo), rechazar (con motivo) y cancelar (con confirmación).
  - **Autorizados**: sumar y quitar.
  - Con alcance `everyone`, un aviso dice que la reserva también da acceso al grupo.
- **Detalle del espacio común** en Espacios y puertas: "Requiere reserva" con el alcance, editable con `spaces.manage`.

## Risks / Trade-offs

- **Filtrar en la compilación agrega una consulta a Occupancy por cada compilación de un punto que da a un espacio con reserva.** Es una sola consulta por propiedad, y solo en esos puntos.
- **Un permiso manual creado antes de configurar la reserva** sigue guardado, pero la compilación lo deja de lado. La pantalla de permisos de la persona no lo muestra distinto. Se acepta y queda anotado para el cambio de plantillas (9b).
- **Sin transacción compartida**: el gancho es idempotente y `migrate` repara, como en grupos.
