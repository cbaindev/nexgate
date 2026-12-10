# Proposal

## Why

Hoy un espacio solo se puede borrar si está vacío: sin hijos, puertas, permisos, ocupaciones ni roles con ese alcance. Para sacar un edificio o un estacionamiento entero, el administrador tiene que borrar todo de abajo hacia arriba, elemento por elemento.

El usuario pidió, en la conversación del 09/12/2026: "al eliminar un espacio, si se tiene el rol de administrador, mostrar mensaje de advertencia y eliminar todos los hijos de ese espacio incluido todos los permisos".

Elegido con el usuario: lo pueden hacer el administrador de la organización, en cualquier propiedad, y el administrador de una propiedad, dentro de ella.

## What Changes

- **Borrado con todo lo que contiene** (D-52), para quien tiene el rol de administrador con alcance de la organización o de la propiedad del espacio:
  - **Advertencia previa**: la aplicación muestra cuántos espacios, puertas, permisos (otorgamientos y autorizaciones), ocupaciones afectadas, reservas, roles e invitaciones y dispositivos se ven afectados. Para confirmar, hay que escribir el nombre del espacio.
  - **Qué se borra**, en una sola transacción:
    - el espacio y todos sus descendientes;
    - las puertas que dan a ellos;
    - los otorgamientos y autorizaciones a esos espacios y puertas, de cualquier origen;
    - el vínculo de las ocupaciones con esos espacios (una ocupación sin espacios deja de existir, D-47);
    - las reservas de esos espacios;
    - las asignaciones de rol y las invitaciones pendientes con ese alcance.
  - **Qué no se borra**:
    - los dispositivos: se desasignan de las puertas borradas y quedan en la propiedad, libres;
    - los eventos de acceso: quedan como historia;
    - la raíz: sigue sin poder borrarse, salvo con su propiedad.
  - **Puertas que salen de la zona borrada**: una puerta que se entra desde un espacio borrado, pero da a un espacio que se conserva, pasa a entrarse desde el padre del espacio borrado.
- **Sin el rol de administrador**, o con un administrador con alcance de un espacio, la regla de hoy no cambia: solo se borran espacios vacíos, y si no lo están, 409.
- **Interfaz**: el diálogo de eliminar del árbol muestra la advertencia con el detalle y pide escribir el nombre.

Fuera de alcance:
- Deshacer el borrado o una papelera.
- Borrar puertas sueltas con sus permisos: siguen las reglas de hoy.
- Borrar dispositivos o eventos.

Decisiones: D-52 (nueva), D-06, D-38, D-47, D-48 y D-51 (autorizaciones, si ya está implementada). Cuando exista el registro de operaciones (D-53), el borrado se registra con todo lo que borró.

**Seguridad, privacidad y multitenancy**:
- Todo ocurre dentro de la organización activa, con RLS.
- El servidor verifica el rol y el alcance en cada pedido; la interfaz solo oculta la opción.
- La vista previa y el borrado responden 404 para un espacio de otra organización.
- La advertencia no muestra datos personales, solo cantidades.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `space-tree`: borrado con todo lo que contiene y vista previa de lo que se borra.
- `groups`: un espacio ocupado se puede borrar por esta vía.
- `admin-shell`: diálogo de advertencia y confirmación por nombre.

## Impact

- **Servicio**:
  - Spaces coordina el borrado. Pide a cada módulo, por sus `*.Contracts`, que cuente y borre lo suyo:
    - Access: otorgamientos y autorizaciones;
    - Occupancy: espacios ocupados y reservas;
    - Identity: roles e invitaciones;
    - Devices: desasignar.
  - Todo va en una transacción.
- **API**:
  - `GET /api/v1/spaces/{id}/deletion-preview`;
  - `DELETE /api/v1/spaces/{id}?withContents=true`;
  - regenerar `api/nexgate-v1.openapi.json`.
- **SPA**: diálogo de eliminar en el árbol, `es.json`, la API falsa y las pruebas.
- **Documentación**: `docs/01` (D-52) y `docs/08` (fila 11j).
