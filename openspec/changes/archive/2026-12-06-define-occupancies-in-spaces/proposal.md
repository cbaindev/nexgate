# Proposal

## Why

Hoy la ocupación (la Unidad de D-06) se arma aparte, en su propia sección: se le pone nombre y tipo (hogar u oficina), se le suman integrantes y después se le agregan los espacios que ocupa. El usuario pidió (conversación del 06/12/2026) que la ocupación se cargue **al definir el espacio**, porque es ahí donde se sabe quién vive o trabaja en el 5B. El tipo sobra: el espacio ya está tipificado (unidad, lote, cochera…). Con eso la sección "Ocupaciones" deja de hacer falta en el menú.

Decisiones del usuario al explorar el cambio:
- Un espacio puede tener **varias** ocupaciones (propietario e inquilino, D-10 y D-11).
- Una ocupación puede ocupar **varios** espacios: desde el detalle de la cochera se elige la ocupación del 5B.
- La ocupación **no tiene nombre**: se la reconoce por sus espacios y su titular.

## What Changes

- **Ocupaciones sin tipo ni nombre** (D-47):
  - Se quitan el tipo (`household`/`office`) y el nombre, con su unicidad por propiedad.
  - Se muestra por sus espacios y su titular: "5B, Cochera 12 · García, Laura".
- **La ocupación nace en un espacio**:
  - Se crea con su titular y un primer espacio ocupado, con vigencia opcional.
  - Ocupa siempre al menos un espacio. Al quitarle el último, deja de existir con sus integrantes y delegaciones; si tiene reservas, se rechaza como hoy (409).
  - Puede ocupar cualquier espacio que no sea común ni la raíz de la propiedad.
- **Detalle del espacio** (SPA): una sección "Ocupaciones" con cada ocupación del espacio (titular, integrantes, otros espacios que ocupa y vigencia), y para quien puede gestionar permisos:
  - agregar una ocupación nueva (titular y vigencia) o asignar una que ya existe en la propiedad;
  - quitar la ocupación del espacio, con confirmación que avisa si es su último espacio;
  - gestionar la ocupación (integrantes y roles, cambio de titular, delegaciones, otros espacios y permisos de toda la ocupación) en un panel lateral, con lo que hoy tiene la sección.
- **Navegación**: la sección "Ocupaciones" sale del menú de la propiedad. Las direcciones guardadas (`ocupaciones?ocupacion=X` y `grupos?grupo=X`) llevan al detalle del primer espacio de esa ocupación, con su panel abierto.
- **Ficha de la persona y reservas**: las ocupaciones se muestran por sus espacios y su titular, y la ficha enlaza al espacio.
- **API**:
  - `POST /sites/{siteId}/groups` pasa a recibir `holderSubjectId`, `spaceId` y vigencia opcional.
  - `PUT /groups/{id}` (renombrar) se elimina.
  - `UnitDto` y `SubjectUnitDto` dejan de tener `name` y `kind`.
  - Quitar el último espacio ocupado elimina la ocupación.

Fuera de alcance:
- Roles de la ocupación sobre el espacio (propietario, inquilino) y plantillas de acceso: siguen en el cambio 9b.
- Cambiar el modelo de integrantes, delegaciones o permisos de toda la ocupación.
- Cambios en los permisos que da una ocupación ni en la política de los dispositivos.

**Seguridad, privacidad y multitenancy**: sin cambios de alcance. Todo sigue con `organization_id` y RLS, los espacios y sujetos tienen que ser de la misma propiedad, y el titular se muestra con `subjectName` (sin documento, salvo con `people.read`, como hoy).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `groups`: la ocupación se crea en un espacio, no tiene nombre ni tipo, y deja de existir con su último espacio.
- `admin-shell`: la sección de ocupaciones se reemplaza por la sección de ocupaciones del detalle del espacio; la ficha de la persona y las direcciones viejas se adaptan.

## Impact

- **Occupancy**:
  - `Unit` sin `Name` ni `Kind`; `Unit.Create` recibe el primer espacio; quitar la última ocupación elimina la unidad.
  - Migración: se borran las columnas `name` y `kind` de `occupancy.unit` y su índice único.
  - Una ocupación existente sin espacios no se borra en la migración (ver design).
- **API**: modelos y descripciones de grupos, `UnitDto`, `SubjectUnitDto`. El contrato OpenAPI y `schema.d.ts` se regeneran.
- **SPA**: `SpaceDetail.tsx` (sección de ocupaciones), el detalle de `GroupsPage.tsx` pasa a un panel reutilizable, `sections.ts` y rutas, la ficha de la persona, reservas, textos, API simulada y pruebas.
- **Documentación**: `docs/01` (D-47), `docs/02` (modelo de la ocupación) y `docs/08` (11e).
