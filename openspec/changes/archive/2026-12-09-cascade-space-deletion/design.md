# Design

## Context

- **Borrado hoy**: `SpaceService.DeleteAsync` rechaza con 409 un espacio con hijos o puertas. También consulta a los demás módulos por interfaces de uso registradas en Spaces: grants (Access), roles e invitaciones (Identity) y espacios ocupados (Occupancy).
- **Bases separadas por módulo**: cada módulo tiene su `DbContext` y su schema, pero todos usan la misma base PostgreSQL.
- **Dispositivos**: no se puede borrar una puerta controlada por un dispositivo (`device-provisioning`).

## Goals / Non-Goals

**Goals**
- Borrar una rama del árbol en un paso, con una advertencia que diga exactamente qué se pierde.
- Que nada quede a medio borrar.

**Non-Goals**
- Papelera o deshacer.
- Cambiar el borrado de puertas sueltas.

## Decisions

### 1. Un participante por módulo

- **Contrato**: Spaces define `ISpaceDeletionParticipant` en `Nexgate.Service.Spaces.Contracts`, con dos operaciones:
  - `CountAsync(siteId, spaceIds, accessPointIds)`: devuelve cantidades por tipo.
  - `DeleteAsync(siteId, spaceIds, accessPointIds, parentSpaceId)`: borra lo suyo.
- **Implementaciones**, una por módulo:
  - Access: otorgamientos, autorizaciones y sus entradas;
  - Occupancy: espacios ocupados, ocupaciones que quedan vacías, reservas, invitados de esas reservas y los grants que derivan de ellas;
  - Identity: asignaciones de rol e invitaciones pendientes con alcance en esos espacios;
  - Devices: desasignar puertas.
- **Por qué así**: sigue el patrón de las interfaces de uso que ya existen, y ningún módulo toca tablas ajenas.
- **Alternativa descartada: `ON DELETE CASCADE` entre schemas.** Acopla las tablas de módulos distintos y saltea las reglas de dominio, por ejemplo que una ocupación sin espacios deja de existir.

### 2. Una transacción para todos los módulos

- Los `DbContext` de los módulos comparten la misma conexión y la misma transacción (`SetDbConnection` y `UseTransaction`) mientras dura el borrado. Lo hace `ISharedTransaction` de `Common`: abre la conexión, fija la organización y el usuario de la sesión (como `SessionContextInterceptor`) y la presta a cada contexto registrado con `AddModuleDbContext` (todos los de negocio). El de Audit se registra afuera, así el registro de operaciones se escribe después con su propia conexión.
- Si algo falla, además de revertir, se vacía el diario de cambios (`IChangeJournal.Clear`) para que el registro no anote filas que no se borraron.
- Si un participante falla, se revierte todo.
- **Alternativa descartada: eventos de integración (outbox).** El borrado quedaría a medias y visible durante un tiempo, y el usuario pidió que se borre todo junto.

### 3. Rol y alcance

- La opción "con contenido" requiere una asignación vigente del rol `administrator` con alcance de la organización, o de la propiedad del espacio. Los permisos efectivos no alcanzan, porque `spaces.manage` lo tienen también otros roles.
- Sin ese rol, `withContents=true` responde 403 y el borrado común sigue igual.
- La vista previa requiere lo mismo. Lo verifica Identity (`ISpaceDeletionAuthority`, en `Spaces.Contracts`) con las asignaciones de rol vigentes del usuario.
- La interfaz no conoce los roles: pide la vista previa y, con 403, ofrece la confirmación simple.

### 4. Puertas que salen de la zona

- Una puerta con `FromSpaceId` en la zona borrada y `ToSpaceId` fuera de ella pasa a `FromSpaceId = parent` del espacio borrado.
- Si da justo al padre (sale de la zona hacia él), entrarla desde el padre no tiene sentido: se borra con la zona y cuenta en la vista previa.
- **Alternativa descartada: borrarla.** Dejaría sin entrada a un espacio que se conserva.

### 5. Vista previa y confirmación

- `GET /spaces/{id}/deletion-preview` devuelve las cantidades por tipo:
  - `spaces`, `accessPoints`, `grants`, `authorizations`;
  - `occupancies` (afectadas y que dejan de existir);
  - `reservations`, `roleAssignments`, `invitations`, `devices`.
- El `DELETE` con `withContents=true` vuelve a calcular todo dentro de la transacción. No usa la vista previa.
- La confirmación por nombre es solo de la interfaz: el servidor ya exige el rol.

## Risks / Trade-offs

- **Es irreversible**: se mitiga con la advertencia, la confirmación por nombre y, cuando exista, el registro de operaciones (D-53).
- **Transacción compartida**: exige que todos los módulos usen la misma base, que hoy se cumple. Si un módulo pasa a otra base, hay que cambiar a una saga.
