# Tasks

## 1. Configuración en Spaces

- [x] 1.1 `reservation_required` y `reservation_scope` en el dominio y en `spaces.space`, con su migración; solo espacios comunes; verificar con pruebas unitarias
- [x] 1.2 `PUT /spaces/{id}/reservation` con `spaces.manage`; los otros módulos leen la regla del `SpaceDto` con `ISpaceDirectory.GetSpaceAsync`; verificar con los escenarios de `Reservation settings of a common space`

## 2. Reservas (Occupancy)

- [x] 2.1 Entidades `Reservation` y `ReservationGuest` con estados, transiciones, duración máxima y quién pide; tablas con RLS y migración; verificar con pruebas unitarias del dominio y de aislamiento
- [x] 2.2 Servicios y endpoints de pedido, aprobación (con verificación de solapamiento), rechazo, cancelación y autorizados; verificar con los escenarios de `Reservation requests` y `Approval by the administrator`
- [x] 2.3 `IUnitDirectory` con `IsMemberOfAnyUnitAsync` y `MemberSubjectIdsAsync` para Access

## 3. Acceso (Access)

- [x] 3.1 `IReservationAccessListener` y su implementación idempotente con origen `reservation`; avisos al aprobar, rechazar, cancelar, cambiar autorizados y cambiar integrantes de grupos con reservas `everyone` aprobadas; verificar con los escenarios de `Access given by a reservation`
- [x] 3.2 Rechazo de permisos manuales según el alcance y filtro en la compilación de los puntos que dan a espacios con reserva; verificar con los escenarios de `Grants to spaces that require reservation`
- [x] 3.3 Paso de `migrate` que vuelve a publicar las reservas aprobadas vigentes; verificar con una prueba de reparación
- [x] 3.4 Contrato OpenAPI regenerado y revisado

## 4. SPA

- [x] 4.1 `npm run api:generate` y API simulada de reservas y de la configuración del espacio
- [x] 4.2 Sección "Reservas": selector de espacio, agenda por día, pedido, aprobar, rechazar con motivo, cancelar y autorizados; verificar con los escenarios de `Reservations screen`
- [x] 4.3 Configuración de la reserva en el detalle del espacio común; verificar con `Mark a space as requiring reservation`
- [x] 4.4 Recorrer en el navegador: marcar el SUM con reserva, pedir, aprobar, sumar un autorizado y probar el acceso dentro y fuera del horario
  - En el navegador se marcó el SUM con reserva para todos, se pidió y se aprobó una reserva. Sumar un autorizado y el acceso dentro y fuera de la franja quedaron verificados con las pruebas de la API (simulación con `at`) y de la SPA, no a mano: la propiedad local tiene una sola persona.

## 5. Documentación y verificación

- [x] 5.1 `docs/02` (reservas), `docs/03` (acceso por reserva y filtro en la compilación) y plan (11b adelantado)
- [x] 5.2 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate add-common-space-reservations --strict` en verde
