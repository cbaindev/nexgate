# Proposal

## Why

Algunos espacios comunes, como el SUM, el quincho o la cancha, no se usan libremente: hay que reservarlos. El usuario lo definió el 30/11/2026:

- **Solo algunos espacios comunes requieren reserva**. Los demás siguen como hasta ahora (D-09, D-43).
- **Cada espacio con reserva elige a quién alcanza** (D-43):
  - **solo a los invitados**: los integrantes de los grupos entran como siempre, y a un invitado solo se lo autoriza dentro de una reserva;
  - **a todos**: nadie entra sin una reserva.
- **Las autorizaciones que dependen de una reserva** valen solo en su horario y caen si se cancela (D-43).
- **El administrador aprueba cada reserva** (D-44). Mientras está pendiente no da acceso.

## What Changes

- **Configuración del espacio común**: un espacio común puede marcar que **requiere reserva**, con el alcance **solo invitados** o **todos**. Esto lo cambia quien gestiona los espacios.
- **Reservas** de un espacio con reserva:
  - Un grupo de la propiedad pide un turno con inicio y fin, indicando qué integrante lo pide.
  - La reserva queda **pendiente**.
  - El administrador la **aprueba** o la **rechaza** con un motivo.
  - El grupo o el administrador la pueden **cancelar**, también después de aprobada.
  - No se aprueban dos reservas que se pisan en el mismo espacio: la segunda responde 409.
- **Autorizados de una reserva**:
  - A una reserva se le suman las personas que van a ir. Son personas registradas en la propiedad, con su ficha, como cualquier invitado hoy.
  - Las invitaciones (cambio 11) van a poder colgarse de una reserva cuando existan.
- **Acceso que da una reserva aprobada**:
  - Cada autorizado recibe un permiso de origen `reservation` al espacio, válido solo entre el inicio y el fin.
  - Si el espacio es de alcance **todos**, también lo reciben los integrantes vigentes del grupo que reservó.
  - Al cancelar, rechazar o quitar un autorizado, el permiso se va.
  - Como el permiso de ocupación, lo mantiene el sistema y no se toca a mano.
- **Permisos manuales a un espacio con reserva**:
  - Con alcance **todos**: se rechazan los permisos que permiten (400). El acceso es solo por reserva.
  - Con alcance **solo invitados**: un permiso manual que permite vale solo para integrantes de algún grupo de la propiedad. A cualquier otra persona se la autoriza por una reserva.
  - Las denegaciones manuales siguen permitidas y siguen ganando (D-13).
- **Pantalla "Reservas"** dentro de la propiedad:
  - una agenda por espacio con las reservas pendientes, aprobadas, rechazadas y canceladas;
  - pedir en nombre de un grupo, aprobar, rechazar, cancelar y sumar o quitar autorizados.
  - En **Espacios y puertas**, el detalle de un espacio común muestra y permite cambiar si requiere reserva y su alcance.

Fuera de alcance:
- **Pedir y cancelar desde la cuenta del residente**: no hay cuentas de residentes hasta los cambios 10 y 19. Mientras tanto, el administrador carga el pedido a nombre del grupo, con el integrante que lo pidió.
- **Reglas de uso**: anticipación mínima, duración máxima, turnos fijos, cupo por grupo y costo.
- **Morosidad que impide reservar** (D-19 y D-44): va con `add-delinquency-restrictions` (20).
- **Avisos** al pedir, aprobar o rechazar.

## Capabilities

### New Capabilities

- `reservations`: pedido, aprobación, rechazo y cancelación de reservas de un espacio, con autorizados y el acceso que dan.

### Modified Capabilities

- `space-tree`: un espacio común puede requerir reserva, con alcance "solo invitados" o "todos".
- `access-grants`: permisos de origen `reservation`, y la regla de los permisos manuales a espacios con reserva.
- `admin-shell`: pantalla de reservas y configuración de la reserva en el espacio.

## Impact

- **Spaces**: campos `reservation_required` y `reservation_scope` en `spaces.space`, con su migración. Endpoint para cambiarlos con `spaces.manage`. Contrato para que los demás módulos los lean.
- **Occupancy**:
  - Tablas `reservation` y `reservation_guest` en el esquema `occupancy`, con RLS.
  - Servicios y endpoints, con `access.read` y `access.manage` sobre la propiedad entera, igual que los grupos.
  - Un gancho `IReservationAccessListener`, al estilo de `IGroupAccessListener`, con el conjunto completo de lo que da cada reserva.
- **Access**:
  - Origen `reservation` en los otorgamientos.
  - Implementa el gancho.
  - Valida los permisos manuales que permiten a espacios con reserva, preguntando a Occupancy si el sujeto integra un grupo.
- **Paso de `migrate`** que vuelve a publicar el acceso de las reservas aprobadas.
- **SPA**: sección "Reservas", que es la sexta sección de la propiedad, y la configuración de reserva en el detalle del espacio.
- **Plan**: el 11b se adelanta antes del 11 y no depende de él.
- **Documentación**: `docs/02`, `docs/03` y el plan.
