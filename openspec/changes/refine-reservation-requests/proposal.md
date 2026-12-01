# Proposal

## Why

Al revisar las reservas (`add-common-space-reservations`), el usuario pidió dos cambios en cómo se piden (conversación del 01/12/2026):

- **Se pide por persona, no por ocupación.** Quien carga la reserva busca a la persona en el padrón de la propiedad, por nombre o por documento. La ocupación a la que pertenece queda como dato de la reserva, sin elegirla aparte. Si integra más de una, se elige entre las suyas.
- **El tiempo lo define el espacio.** Cada espacio con reserva tiene sus reglas de tiempo: por horas o por días, un máximo y, por horas, un horario habilitado. Por ejemplo, el SUM se reserva por horas, como mucho 8, entre las 10 y las 2. Quien pide elige el día, la hora de inicio y la cantidad, y el sistema calcula el fin. Hoy se cargan inicio y fin libres, con un tope fijo de 24 horas.

## What Changes

- **Reglas de tiempo del espacio** (D-46):
  - La configuración de reserva de un espacio común suma:
    - la unidad: horas o días;
    - el máximo: de 1 a 24 horas o de 1 a 30 días;
    - por horas, el horario habilitado: desde y hasta en la hora de la propiedad, que puede pasar la medianoche (de 10:00 a 02:00).
  - Los espacios que ya requieren reserva quedan por horas, con máximo 24 y todo el día habilitado, que es lo que valía hasta ahora.
- **Pedido de una reserva** (D-46):
  - Se indica la persona (un sujeto de la propiedad), el espacio, el día y la cantidad y, por horas, la hora de inicio, en horas enteras.
  - El sistema calcula inicio y fin en la hora de la propiedad. Por días, cada día va de 00:00 a 00:00.
  - Se rechaza con 400:
    - una cantidad mayor que el máximo;
    - por horas, una franja que no entra en el horario habilitado;
    - un inicio en el pasado.
  - La ocupación sale de la persona:
    - si integra una sola ocupación vigente de la propiedad, es esa;
    - si integra varias, hay que indicar una de ellas;
    - si no integra ninguna, se rechaza con 400 (`requester_without_unit`).
- **API**:
  - `POST /sites/{siteId}/reservations` pasa a recibir `spaceId`, `requestedBy`, `unitId` (opcional), `date`, `startHour` y `quantity`.
  - `PUT /spaces/{id}/reservation` suma `unit`, `maxQuantity`, `opensAt` y `closesAt`, y `SpaceDto` los devuelve.
  - La respuesta de la reserva no cambia.
- **SPA**:
  - El formulario de pedido busca a la persona por nombre o documento y muestra sus ocupaciones solo si tiene más de una.
  - Se elige el día y, por horas, la hora de inicio (solo las del horario habilitado) y la cantidad, con el fin calculado a la vista ("de 20:00 a 02:00").
  - El detalle del espacio común configura la unidad, el máximo y el horario.

Fuera de alcance:
- Cupo de personas, costo de la reserva y reservas recurrentes.
- Que la pida el propio residente desde su cuenta (cambios 10 y 19).
- La morosidad (D-19), que va a poder impedir pedir reservas.
- Los nombres "Ocupación" y "Permisos", que se cambian antes en `rename-occupancy-and-permissions`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `reservations`: el pedido se hace por persona y con día, inicio y cantidad dentro de las reglas del espacio.
- `space-tree`: la configuración de reserva suma unidad, máximo y horario habilitado.
- `admin-shell`: el formulario de pedido y la configuración del espacio cambian.

## Impact

- **Spaces**:
  - columnas `reservation_unit`, `reservation_max`, `reservation_opens_at` y `reservation_closes_at`, con su migración;
  - `Space.SetReservation`, `SpaceDto` y `PUT /spaces/{id}/reservation`.
- **Occupancy**:
  - `ReservationInput` y `ReservationService.RequestAsync`: cálculo de la franja en la zona de la propiedad y ocupación derivada de la persona;
  - la entidad `Reservation` no cambia.
- **API**: los modelos de pedido y de configuración. El contrato OpenAPI y `schema.d.ts` se regeneran.
- **SPA**: `ReservationsPage.tsx` (formulario), `SpaceDetail.tsx` (configuración), la API simulada y las pruebas.
- **Documentación**: `docs/01` (D-46), `docs/02` y `docs/08`.
