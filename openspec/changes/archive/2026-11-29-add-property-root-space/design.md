# Design

## Context

- **Módulos**: Tenancy es dueño de las propiedades (`tenancy.site`) y Spaces del árbol (`spaces.space`). Spaces ya depende de `Tenancy.Contracts` (`ISiteDirectory`), así que Tenancy no puede llamar a Spaces directamente sin crear un ciclo.
- **Patrón existente**: para lo que cruza módulos hay "ganchos" en los contratos del módulo dueño, implementados por los demás. Spaces define `ISpaceUsage` y Access e Identity lo implementan para impedir eliminar un espacio usado.
- **Persistencia**: cada módulo tiene su `DbContext` y su conexión, con RLS forzada (`FORCE ROW LEVEL SECURITY`), y no hay claves foráneas entre esquemas. No hay una transacción que abarque dos módulos.

## Goals / Non-Goals

**Goals**
- Que toda propiedad tenga exactamente una raíz con su mismo nombre, también las que ya existen.
- Eliminar una propiedad vacía sin dejar restos en ningún módulo.
- Respetar la regla de dependencias de D-32: entre módulos, solo por `Contracts`.

**Non-Goals**
- Transacciones distribuidas o una unidad de trabajo compartida entre módulos.
- Archivar o borrar en cascada.

## Decisions

### 1. Ganchos en `Tenancy.Contracts`

```csharp
public interface ISiteLifecycle
{
    Task SiteCreatedAsync(SiteDto site, CancellationToken ct);
    Task SiteRenamedAsync(SiteDto site, CancellationToken ct);
    Task SiteDeletingAsync(Guid siteId, CancellationToken ct);
}

public interface ISiteUsage
{
    /// <summary>Lo que el módulo tiene en la propiedad, en plural y en español ("espacios", "dispositivos"); vacío si nada.</summary>
    Task<IReadOnlyList<string>> GetUsageAsync(Guid siteId, CancellationToken ct);
}
```

- Spaces implementa `ISiteLifecycle`. Tenancy recibe todas las implementaciones registradas, igual que Spaces recibe los `ISpaceUsage`.
- Cada módulo con datos por propiedad implementa `ISiteUsage`:
  - Spaces: espacios aparte de la raíz, y puertas.
  - Occupancy: personas.
  - Access: horarios, credenciales y permisos.
  - Devices: dispositivos.
  - Events: eventos.
  - Identity: roles e invitaciones pendientes con alcance en la propiedad o en cualquiera de sus espacios.
- Se evalúan con la organización activa (RLS), como `ISpaceUsage`.
- El mensaje del 409 junta las palabras en una frase ("La propiedad tiene espacios, personas y dispositivos.").
- Alternativa descartada: que el controller de propiedades llame a Tenancy y a Spaces. Deja la regla fuera del servicio y cada consumidor tendría que repetirla.

### 2. Orden y compensación sin transacción compartida

- **Alta**: Tenancy guarda la propiedad y llama a `SiteCreatedAsync`. Si el gancho falla, Tenancy elimina la propiedad recién creada y deja subir el error (500). Crear una raíz en una propiedad nueva no tiene conflictos posibles: no tiene hermanos ni otra raíz. Así que la falla solo puede venir de la base, y la compensación es una eliminación simple.
- **Renombrar**: Tenancy valida el nombre (formato y único en la organización), llama a `SiteRenamedAsync` y después guarda. Si guardar falla, por ejemplo por un nombre tomado entre la validación y el guardado, vuelve a llamar al gancho con el nombre anterior. Renombrar la raíz no puede chocar: no tiene hermanos.
- **Eliminar**:
  1. Tenancy junta los `ISiteUsage`.
  2. Si alguno informa algo, responde 409 `site_not_empty`.
  3. Si no, llama a `SiteDeletingAsync`, que elimina la raíz, y después elimina la propiedad.
  4. Si eliminar la propiedad falla, la raíz ya no está. El paso de reparación (decisión 4) la vuelve a crear la próxima vez que corra `migrate`, y mientras tanto la propiedad se ve sin árbol.
- Alternativa descartada: una conexión y una transacción compartidas por todos los `DbContext` del pedido. Es más correcto, pero cambia la infraestructura de todos los módulos. Queda como mejora si aparecen más operaciones que crucen módulos.

### 3. La raíz en Spaces

- El padre pasa a ser obligatorio al crear un espacio: sin padre responde 400 con el campo `parentId`.
  - En el contrato el campo sigue siendo opcional. Se verifica en el servicio, después del alcance, así quien no gestiona la propiedad entera recibe 403 antes que un 400, como pide `Space-scoped manager creates a root`.
  - En el dominio, solo el gancho crea raíces, con una fábrica aparte (`Space.CreateRoot`).
- **Modificar la raíz**:
  - La marca de área común se puede cambiar.
  - Un nombre distinto del actual responde 400 en `name`, con el mensaje "El nombre de la raíz es el de la propiedad: cambialo desde la propiedad."
  - El tipo sigue fijo, como hoy.
- **Eliminar la raíz** desde `DELETE /spaces/{id}` responde 409 `space_root_managed`. Solo el gancho la elimina.
- El alcance de espacio sigue igual: quien maneja solo un edificio nunca pudo crear raíces y ahora nadie puede.

### 4. Reparación de propiedades existentes en `migrate`

- `DatabaseMigrator` aplica las migraciones. Después, un paso idempotente recorre las organizaciones y, con cada una como organización activa (RLS forzada), hace dos cosas con cada propiedad:
  - crea la raíz si no tiene;
  - si la raíz tiene otro nombre, le pone el de la propiedad.
- No puede ser una migración SQL: la RLS forzada impide al dueño ver filas sin organización activa.
- Para listar las organizaciones, una migración de Tenancy agrega la política `organization_owner_select`, que vale solo para el rol owner. La lectura usa la conexión `Migrations`, la misma de `migrate`.
  - Se descartó habilitar la lectura con la marca de operación de plataforma: la prueba `Platform_operation_flag_does_not_expose_business_data` protege a propósito que esa marca no deje ver organizaciones al rol de la aplicación, y así se mantiene.
- Escribe en el log solo cantidades, nunca nombres.

### 5. Pantallas

- **Espacios**:
  - Se quitan el estado vacío "crear el espacio raíz" y la acción equivalente.
  - En la raíz, el formulario de edición muestra el nombre deshabilitado con la ayuda "Se cambia desde la propiedad" y no ofrece eliminar.
  - Si por un error llega una propiedad sin raíz (por ejemplo, entre una eliminación fallida y la reparación), se muestra un estado vacío sin acciones, que dice que la propiedad todavía no tiene árbol.
- **Propiedades**:
  - Cada tarjeta suma "Eliminar" en su menú, solo con el permiso de gestionar propiedades en toda la organización.
  - Usa `confirm-dialog`, que deja en el diálogo el mensaje del 409.
  - Al eliminar se invalida la lista de propiedades. Si la propiedad eliminada era la elegida en la dirección, el selector la trata como "no disponible", que ya existe.

## Risks / Trade-offs

- **Sin atomicidad real** entre Tenancy y Spaces. Mitigación: compensación en alta y cambio de nombre, y el paso de reparación para el caso raro de una eliminación a medias.
- **BREAKING en la API** (crear sin padre, renombrar o eliminar la raíz): el único cliente es la SPA de este repositorio, que se ajusta en el mismo cambio.
- **"Vacía" es estricta**: una propiedad que alguna vez tuvo un dispositivo no se puede eliminar, porque los dispositivos se revocan pero no se eliminan. Es lo elegido. Si molesta, la salida es archivar, que queda fuera de este cambio.
- **Carrera al eliminar**: otro usuario podría agregar algo entre la verificación y la eliminación. Con dos administradores a la vez, el resultado sería una persona o un dispositivo huérfano de una propiedad eliminada. Se acepta para el prototipo y queda anotado para cuando haya transacción compartida.
