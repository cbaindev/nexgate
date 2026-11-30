# Proposal

## Why

Hoy cada persona de una propiedad es un sujeto suelto, y sus permisos se cargan uno por uno. Falta lo que el modelo previó desde el principio (D-06): **quién vive o trabaja en cada espacio**, agrupado. El usuario definió cómo se llama y quién lo maneja (conversación del 30/11/2026):

- **"Grupo"** y no "grupo familiar" (D-41): en una vivienda es la familia y en una oficina, el equipo de la empresa.
- **Titular y co-titular** (D-42):
  - Solo ellos dos ven los permisos de todo el grupo.
  - Gestionan los permisos de los integrantes y sus invitados.
  - Pueden delegar esa gestión en otro integrante.

## What Changes

- **Grupos por propiedad**:
  - Cada grupo tiene un nombre y un tipo: **vivienda** u **oficina**. El tipo solo cambia los textos ("integrantes del hogar" o "del equipo").
  - Tiene un **titular** obligatorio y un **co-titular** opcional, y los dos tienen que ser integrantes.
  - En el código y la API se llama `Unit` (D-41).
- **Integrantes**:
  - Sujetos de la misma propiedad, con su rol en el grupo (titular, co-titular o integrante) y vigencia opcional.
  - Un sujeto puede integrar más de un grupo, por ejemplo, alguien que vive en un departamento y trabaja en una oficina del mismo edificio.
- **Ocupación**: un grupo ocupa uno o más espacios de la propiedad (el departamento, la oficina, el lote), con vigencia opcional.
- **Acceso por ocupación**:
  - Mientras un integrante esté vigente y el grupo ocupe un espacio, el integrante tiene un permiso de origen `occupancy` a ese espacio. Lo mantiene el sistema, y por el camino de acceso cubre las puertas hasta el espacio (D-15).
  - Al terminar la integración o la ocupación, el permiso se va.
  - No se puede crear, cambiar ni eliminar a mano.
- **Delegación de la gestión** (D-42):
  - El titular o el co-titular delegan la gestión de los permisos del grupo en otro integrante, con vigencia opcional, y la pueden revocar.
  - Una consulta dice quién puede gestionar un grupo en un momento: el titular, el co-titular y las delegaciones vigentes.
- **Pantalla "Grupos"** dentro de la propiedad:
  - lista de grupos;
  - el detalle de cada uno, con sus integrantes y roles, los espacios que ocupa, las delegaciones y los **permisos de todo el grupo**;
  - las acciones de alta y cambio, para quien gestiona accesos.
- **Ficha de la persona**: muestra a qué grupos pertenece y con qué rol.

Fuera de alcance:
- **Ver y gestionar como residente** (el titular o el co-titular desde su cuenta): todavía no hay cuentas de residentes. Llegan con `add-resident-onboarding` (10) y `add-resident-pwa` (19), que aplican la regla de este cambio: solo titular, co-titular y delegados ven y gestionan todo el grupo. Acá la regla queda en el dominio y en la consulta de quién gestiona.
- **Propietario con inquilino y plantillas de acceso por rol** (D-10, D-11): las ocupaciones por rol (propietario, inquilino), el acceso a las zonas comunes y el derecho a invitar pasan a un cambio aparte, `add-occupancy-access-templates` (9b), para que este quede chico.
- **Morosidad** (D-19, cambio 20) y **reservas** (11b).

## Capabilities

### New Capabilities

- `groups`: grupos, integrantes con rol, ocupación de espacios, delegación de la gestión y quién gestiona.

### Modified Capabilities

- `access-grants`: permisos de origen `occupancy`, mantenidos por el sistema.
- `admin-shell`: sección "Grupos" de la propiedad y grupos en la ficha de la persona.

## Impact

- **Occupancy**: dominio, datos y migración de `unit`, `membership`, `occupancy` y `delegation` en el esquema `occupancy`, con RLS. Servicios y contratos.
- **Access**: origen `occupancy` en los otorgamientos. Implementa el gancho `IGroupAccessListener` de `Occupancy.Contracts`, al estilo de `ISubjectDocumentListener`.
- **API**:
  - `/sites/{siteId}/groups`, `/groups/{id}`, `/groups/{id}/members`, `/groups/{id}/occupancies`, `/groups/{id}/delegations`, `/groups/{id}/managers` y `/groups/{id}/grants`.
  - Con los permisos `access.read` y `access.manage` y el mismo alcance de propiedad que accesos.
  - Se regenera el contrato OpenAPI.
- **Uso por propiedad**: una propiedad con grupos no está vacía (`ISiteUsage`, D-38). Un sujeto integrante de un grupo no se elimina hasta quitarlo del grupo. Un espacio ocupado no se elimina (`ISpaceUsage`).
- **SPA**: sección "Grupos" (quinta sección de la propiedad, con `access.read` sobre la propiedad entera), detalle del grupo y grupos en la ficha.
- **Documentación**: `docs/02` y el plan (9 y 9b).
