# Design

## Context

- **Hoy**:
  - `ReservationInput` lleva `SpaceId`, `UnitId`, `RequestedBy`, `StartsAt` y `EndsAt`.
  - `Reservation.Request` valida que el fin sea posterior al inicio y que dure como mucho 24 horas.
  - La SPA pide el espacio, el grupo, el integrante y dos `datetime-local`.
- **El espacio** guarda `reservation_required` y `reservation_scope`.
- **La zona horaria** de la propiedad está en `Site.TimeZone`, y la SPA ya convierte con `toSiteInstant`. El backend la usa al compilar la política (offsets).

## Goals / Non-Goals

**Goals**
- Que la franja de una reserva respete siempre las reglas de su espacio, aunque el pedido llegue por la API.
- Que quien carga la reserva busque a la persona y no tenga que saber a qué ocupación pertenece.
- No romper las reservas existentes.

**Non-Goals**
- Turnos fijos (por ejemplo, "mañana" y "noche"), cupos o reservas recurrentes.
- Cambiar la aprobación, el acceso o los autorizados.

## Decisions

### 1. Reglas de tiempo en el espacio

- **Columnas** de `spaces.space`:
  - `reservation_unit` (`hours` o `days`);
  - `reservation_max` (entero);
  - `reservation_opens_at` y `reservation_closes_at` (`time`, solo por horas).
- **Validación** en `Space.SetReservation`:
  - el máximo va de 1 a 24 horas o de 1 a 30 días;
  - por horas, los dos extremos del horario son obligatorios y en horas enteras;
  - si el cierre es menor o igual que la apertura, el horario pasa la medianoche, y `00:00`–`00:00` es todo el día;
  - sin reserva, todo queda en nulo.
- **Migración**: los espacios que ya requieren reserva quedan en horas, 24 y `00:00`–`00:00`.
- Alternativa descartada: guardar las reglas en una tabla de Occupancy. Son propiedades del espacio, como el alcance, y Spaces ya las expone a los demás módulos por `SpaceDto`.

### 2. El sistema calcula la franja

- **Entrada**: `date` (día local), `startHour` (0 a 23, solo por horas) y `quantity`.
- **Por horas**:
  - inicio = `date` a las `startHour` en la zona de la propiedad;
  - fin = inicio + `quantity` horas, en tiempo transcurrido. En un cambio de horario se conserva la duración.
  - Entra en el horario si, contando desde la apertura del mismo día local, inicio ≥ apertura y fin ≤ cierre (más 24 horas si el horario pasa la medianoche). En el SUM de 10:00 a 02:00, las 20:00 por 6 horas entra, y las 23:00 por 4 horas no.
  - Las 00:00 o 01:00 de un horario que pasa la medianoche cuentan como la madrugada del día elegido, contra la apertura del día anterior. Así, "el sábado a la 1" es la madrugada del sábado.
- **Por días**: inicio = `date` 00:00 local; fin = `date` + `quantity` días, a las 00:00 local.
- **Validaciones**:
  - un inicio en el pasado es 400;
  - el tope de 24 horas de `Reservation.Request` se va: la duración ya la limita el espacio. La entidad conserva la regla de que el fin sea posterior al inicio.
- **Conversión de zona**: NodaTime con la base IANA (`DateTimeZoneProviders.Tzdb`), como Access y Tenancy. `TimeZoneInfo` no sirve: con `InvariantGlobalization` no convierte ids IANA en Windows. El cálculo vive en `Nexgate.Service.Occupancy` (`ReservationSlot`), porque el dominio no puede depender de paquetes externos. Una hora local inexistente (salto de horario) es 400 con un mensaje claro, y una ambigua toma el primer instante.

### 3. La ocupación sale de la persona

- `ReservationService` busca las ocupaciones vigentes de `requestedBy` en la propiedad (`IUnitStore.UnitsOfSubjectAsync` filtrado por propiedad y vigencia):
  - **ninguna**: 400 con `requester_without_unit` en `RequestedBy`;
  - **una**: se toma, y un `unitId` distinto es 400;
  - **varias**: `unitId` es obligatorio y tiene que ser una de ellas; si no, 400 con `unit_required` en `UnitId`.
- La SPA toma las ocupaciones vigentes de la persona de la lista de ocupaciones de la propiedad, que el formulario ya carga, y las muestra solo cuando son varias. `GET /subjects/{id}/groups` no filtra por vigencia.
- Alternativa descartada: tomar la primera ocupación sin preguntar. El usuario eligió que se elija entre las de la persona.

### 4. Contrato

- Es un cambio incompatible del pedido de reserva. Todavía no hay clientes fuera de la SPA, así que se cambia en el lugar, sin versionar.
- El contrato se regenera y la SPA se adapta en el mismo cambio.

### 5. Formulario

- **Persona**: un buscador con el mismo filtro que la sección de permisos (apellidos, nombres y número de documento, sin acentos). Muestra los resultados con su documento solo con `people.read`, como en el resto de la SPA.
- **Ocupación**: aparece solo si la persona tiene varias; si no tiene ninguna, el formulario lo avisa y no deja pedir.
- **Tiempo**:
  - **Día** con un campo de fecha.
  - **Por horas**: un selector de hora de inicio con las horas del horario habilitado y un selector de horas, de 1 hasta lo que entra antes del cierre sin pasar el máximo.
  - **Por días**: la cantidad de días.
  - Se muestra el resultado calculado ("sábado 5, de 20:00 a 02:00").
- **Configuración del espacio** en su detalle: unidad, máximo y, por horas, desde y hasta.

## Risks / Trade-offs

- **Cambio incompatible** del pedido: aceptable antes del piloto (decisión 4).
- **Horario que pasa la medianoche**: la regla de la decisión 2 se cubre con pruebas de la madrugada, del límite del cierre y del cambio de horario.
- **Persona con ocupaciones en otra propiedad**: solo cuentan las de la propiedad de la reserva.
