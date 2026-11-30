# Design

## Context

- **Occupancy** hoy tiene solo sujetos: alias, sujeto por propiedad y su vínculo con el padrón. Su esquema es `occupancy`.
- **Access** guarda credenciales y otorgamientos, que hoy tienen solo el origen `manual`. Ya depende de `Occupancy.Contracts` (`ISubjectDirectory`, `ISubjectUsage`), así que Occupancy no puede llamar a Access sin un ciclo. Para estos casos el proyecto usa ganchos definidos por el módulo que avisa e implementados por el que reacciona: `ISiteLifecycle`, `ISubjectDocumentListener`.
- **Camino de acceso**: un otorgamiento a un espacio ya cubre las puertas del camino hasta él (D-13, D-15). Basta con dar permiso al espacio ocupado.

## Goals / Non-Goals

**Goals**
- Grupos con titular, co-titular, integrantes, ocupaciones y delegación, todo por propiedad y con RLS.
- Que integrar un grupo que ocupa un espacio dé acceso a ese espacio sin cargar permisos a mano.
- Dejar la regla de quién ve y gestiona el grupo lista para las cuentas de residentes.

**Non-Goals**
- Acceso de residentes, plantillas por rol, inquilinos, morosidad y reservas.

## Decisions

### 1. Modelo

| Tabla (`occupancy`) | Campos |
|---|---|
| `unit` | id, organization_id, site_id, name (único en la propiedad, sin distinguir mayúsculas), kind (`household`, `office`), created_at |
| `membership` | id, organization_id, unit_id, subject_id, role (`holder`, `co_holder`, `member`), valid_from, valid_until. Índice único (unit_id, subject_id) |
| `occupancy` | id, organization_id, unit_id, space_id, valid_from, valid_until. Índice único (unit_id, space_id) |
| `delegation` | id, organization_id, unit_id, subject_id (un integrante), granted_by (sujeto titular o co-titular), valid_from, valid_until, revoked_at |

**Reglas del dominio**:
- El grupo tiene exactamente un `holder` vigente y como mucho un `co_holder`.
- Para cambiar de titular se pasa el rol en una sola operación (`PUT /groups/{id}/holder`), así nunca queda un grupo sin titular.
- El sujeto, el espacio y el grupo son de la misma propiedad.
- Una delegación es para un integrante que no sea titular ni co-titular, porque ellos ya gestionan.
- Una delegación termina sola cuando termina la integración del delegado.

### 2. Permisos de origen `occupancy` mantenidos por Access

- `Occupancy.Contracts` define:

  ```csharp
  public interface IGroupAccessListener
  {
      Task GroupAccessChangedAsync(Guid unitId, IReadOnlyList<GroupAccess> access, CancellationToken ct);
  }

  public sealed record GroupAccess(Guid SubjectId, Guid SpaceId, DateTimeOffset? ValidFrom, DateTimeOffset? ValidUntil);
  ```

  Es el conjunto completo de lo que el grupo debería dar.
- Occupancy lo llama después de cualquier cambio de integrantes u ocupaciones, con el cruce de integrantes × espacios ocupados.
  - Cada par recibe la intersección de las dos vigencias.
  - Un par sin intersección no va.
- Access sincroniza los otorgamientos de origen `occupancy` de ese grupo:
  - crea los que faltan;
  - elimina los que sobran;
  - cambia las vigencias que difieren.
  - Guarda `source_id = unitId` para reconocerlos.
- Como el gancho recibe el conjunto completo, es idempotente y sirve también para reparar.
- Estos otorgamientos tienen efecto `allow`, sin horario y sin límite de usos.
- La API los rechaza al crear, eliminar o cambiar a mano (400), igual que el documento.
- Una denegación manual del sujeto sigue ganando (D-13).
- Alternativa descartada: derivarlos al compilar. El compilador, el descuento de usos y la simulación tendrían que conocer los grupos, y la lista de permisos de una persona no mostraría por qué puede entrar.

### 3. Quién gestiona

- `IGroupAuthority.ManagersAsync(unitId, at)` devuelve el titular, el co-titular y los delegados vigentes en ese instante.
- `CanManageAsync(unitId, subjectId, at)` y `CanSeeAllAsync(unitId, subjectId, at)` aplican D-42:
  - ver todo el grupo: titular y co-titular;
  - gestionar: titular, co-titular y delegados.
- Hoy lo usa la API para mostrar "Quién gestiona" (`GET /groups/{id}/managers`). Las cuentas de residentes lo van a usar para autorizar.
- Los delegados gestionan pero no ven todo el grupo, tal como lo pidió el usuario: ver todo es solo de titular y co-titular.

### 4. Permisos del grupo

- `GET /groups/{id}/grants` junta los otorgamientos vigentes de todos los integrantes, los manuales y los de ocupación, en una sola lista con el integrante de cada uno.
- Lo arma el controller con los dos contratos: los integrantes del grupo (`IUnitService`) y los otorgamientos de la propiedad (`IGrantService`). La API es la raíz de composición, así no hace falta un contrato nuevo entre módulos.
- En la API exige `access.read` sobre la propiedad entera, como los demás datos de acceso.

### 5. API y permisos

- Se usan `access.read` y `access.manage` con alcance de propiedad entera, como sujetos y otorgamientos.
- Sumar permisos nuevos al catálogo de roles no aporta nada hasta que haya cuentas de residentes.
- **Errores**:
  - 409 `unit_name_conflict` (nombre repetido);
  - 409 `membership_conflict` (sujeto ya integrante);
  - 409 `occupancy_conflict` (espacio ya ocupado por el grupo);
  - 400 si el rol, el espacio o el sujeto no cumplen las reglas.

### 6. Usos que bloquean

- Occupancy implementa `ISiteUsage` ("grupos"), `ISpaceUsage` (un espacio ocupado no se elimina) y suma los grupos a su propio `ISubjectUsage`, así un integrante no se elimina.
- La eliminación de un sujeto con ficha ya desvincula su documento: no cambia.

### 7. Pantallas

- **Sección "Grupos"** en la propiedad (`/propiedades/{id}/grupos`), quinta sección, visible con `access.read` sobre la propiedad entera.
  - **Lista**: nombre, tipo, titular y cantidad de integrantes.
  - **Detalle**, en pestañas:
    - **Integrantes**: con su rol y vigencia; agregar, cambiar el rol, pasar la titularidad y quitar.
    - **Espacios**: los ocupados, para agregar y quitar.
    - **Delegaciones**: delegar con vigencia y revocar.
    - **Permisos del grupo**: todos los otorgamientos de los integrantes, con el origen marcado.
- **Ficha de la persona**: debajo de "Métodos de ingreso", "Grupos", con el nombre del grupo y el rol.
- **Textos según el tipo**: "integrantes del hogar" en una vivienda e "integrantes del equipo" en una oficina.

## Risks / Trade-offs

- **Sin transacción compartida entre Occupancy y Access**. Mitigación: el gancho recibe el conjunto completo y es idempotente, y un paso de `migrate` lo vuelve a aplicar a todos los grupos, como con las raíces y los documentos.
- **Un integrante con permiso manual y de ocupación al mismo espacio tiene dos otorgamientos**. No cambia la decisión (los dos permiten) y la pantalla los muestra con su origen.
- **La regla de quién ve y gestiona todavía no se aplica a usuarios**, porque no hay cuentas de residentes. Queda probada en el dominio y en `/managers`, y los cambios 10 y 19 la usan.
