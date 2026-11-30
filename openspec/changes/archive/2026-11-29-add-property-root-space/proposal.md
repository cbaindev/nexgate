# Proposal

## Why

Hoy, después de crear una propiedad hay que entrar a espacios y crear a mano el espacio raíz, con un nombre que puede no coincidir con el de la propiedad. Es un paso que no aporta nada y deja propiedades sin árbol. El usuario pidió (conversación del 29/11/2026, D-38) que **la raíz sea la propiedad**: se crea sola al crearla, se renombra al renombrarla y se elimina al eliminarla.

Hoy no se puede eliminar una propiedad. Este cambio suma esa operación con la regla que eligió el usuario: **solo se elimina si está vacía**. Si tiene algo más que su raíz, el servidor no la elimina y dice qué tiene, así nunca se pierde historial por error.

## What Changes

- **Alta**: al crear una propiedad se crea su espacio raíz, de tipo propiedad y con el mismo nombre. Si la raíz no se puede crear, la propiedad tampoco queda creada.
- **Renombrar**: al cambiar el nombre de una propiedad cambia el de su raíz.
- **Eliminar una propiedad (nuevo)**: `DELETE /api/v1/sites/{id}` con el permiso de gestionar propiedades en toda la organización, el mismo alcance que pide el alta. Solo se elimina si no tiene nada más que su raíz:
  - ni otros espacios ni puertas;
  - ni personas, horarios, credenciales ni permisos;
  - ni dispositivos, en ningún estado, ni eventos;
  - ni roles ni invitaciones pendientes con alcance en la propiedad o en su raíz.

  Si tiene algo, responde 409 con un código estable y un mensaje que nombra lo que tiene ("La propiedad tiene espacios y dispositivos."). Al eliminarla se elimina su raíz.
- **La raíz no se maneja a mano** (**BREAKING** en la API):
  - Crear un espacio exige padre: un espacio sin padre responde 400.
  - El nombre de la raíz no se cambia desde espacios: responde 400 y explica que se cambia desde la propiedad. Lo único que se puede cambiar de la raíz es la marca de área común.
  - Eliminar la raíz desde espacios responde 409.
- **Propiedades existentes**: un paso idempotente del comando `migrate` crea la raíz de las propiedades que no la tienen y le pone el nombre de la propiedad a las que la tienen con otro nombre.
- **SPA**:
  - En espacios desaparece "crear el espacio raíz". El árbol siempre empieza en la propiedad. A la raíz se le pueden agregar hijos y cambiar la marca de área común, pero no se la renombra ni se la elimina.
  - En propiedades se suma eliminar, con confirmación y el mensaje del servidor si no está vacía.

Fuera de alcance:
- Archivar o desactivar una propiedad con contenido, o borrarla en cascada.
- Mover espacios entre propiedades.
- La navegación por propiedad (7i).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `organizations-and-sites`: el alta crea la raíz, el cambio de nombre la renombra y se suma la eliminación de una propiedad vacía.
- `space-tree`: la raíz la maneja la propiedad; crear exige padre, y la raíz no se renombra ni se elimina desde espacios.
- `admin-shell`: la pantalla de espacios no ofrece crear la raíz ni renombrarla o eliminarla, y la de propiedades suma eliminar.

## Impact

- **Tenancy**:
  - Contratos nuevos `ISiteLifecycle` (alta, cambio de nombre y eliminación de una propiedad) e `ISiteUsage` (qué tiene una propiedad).
  - El servicio gana el caso de uso de eliminar.
  - El controller gana `DELETE /sites/{id}`, con el código `site_not_empty`.
- **Spaces**: implementa `ISiteLifecycle` (crea, renombra y elimina la raíz) e `ISiteUsage` (espacios aparte de la raíz y puertas). Se suma el código `space_root_managed` y deja de usarse `space_root_exists`.
- **Occupancy, Access, Devices, Events e Identity**: cada uno implementa `ISiteUsage` para lo suyo.
- **API**: contrato OpenAPI con la operación nueva, las descripciones de la raíz y los códigos nuevos; `schema.d.ts` regenerado.
- **Comando `migrate`**: paso de reparación de raíces.
- **SPA**: pantallas de espacios y de propiedades, API simulada y pruebas.
- **Documentación**: `docs/02` (la raíz la crea la propiedad) y el plan.
