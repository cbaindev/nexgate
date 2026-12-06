# Tasks

## 1. Reglas de tiempo del espacio (Spaces)

- [x] 1.1 Unidad, máximo y horario habilitado en `Space.SetReservation` y en `spaces.space`, con migración que deja a los espacios con reserva en horas, 24 y todo el día; verificar con pruebas unitarias de los límites y del horario que pasa la medianoche
- [x] 1.2 `PUT /spaces/{id}/reservation` y `SpaceDto` con las reglas; verificar con los escenarios de `Reservation settings of a common space`

## 2. Pedido (Occupancy)

- [x] 2.1 Cálculo de la franja desde día, hora de inicio y cantidad en la zona de la propiedad, con las validaciones de máximo, horario, pasado y hora local inexistente; quitar el tope fijo de 24 horas; verificar con pruebas unitarias (madrugada, cierre exacto, cambio de horario, por días)
- [x] 2.2 Ocupación derivada de la persona (ninguna, una o varias) en `ReservationService.RequestAsync`; verificar con los escenarios de `Reservation requests`
- [x] 2.3 Modelo nuevo de `POST /sites/{siteId}/reservations`; actualizar las pruebas de la API de reservas y regenerar el contrato

## 3. SPA

- [x] 3.1 `npm run api:generate` y API simulada con el pedido nuevo y las reglas del espacio
- [x] 3.2 Formulario de pedido: buscador de persona por nombre o documento, ocupación solo si tiene varias, día, hora de inicio, cantidad y fin calculado; verificar con los escenarios de `Reservations screen`
- [x] 3.3 Configuración de unidad, máximo y horario en el detalle del espacio común; verificar con `Reservation settings in the space detail`
- [x] 3.4 Recorrer en el navegador: configurar el SUM por horas, máximo 8, de 10 a 2; pedir de 20 a 2 para una persona con una ocupación y para una con dos; ver los rechazos fuera de horario y por encima del máximo

## 4. Documentación y verificación

- [x] 4.1 `docs/02` (reglas de tiempo y pedido por persona), `docs/01` (D-46) y plan
- [x] 4.2 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate refine-reservation-requests --strict` en verde
