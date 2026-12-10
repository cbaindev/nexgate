# Tasks

## 1. Módulo Audit

- [x] 1.1 Proyectos `Nexgate.Domain.Audit`, `Nexgate.Data.Audit`, `Nexgate.Service.Audit` y `.Contracts`, con pruebas de arquitectura en verde.
- [x] 1.2 Tablas:
  - `operation_entry`, con RLS, solo `INSERT` y `SELECT` para la aplicación;
  - `system_entry`;
  - `retention` por organización;
  - migración `InitialAudit`.
- [x] 1.3 Diario de cambios (`IChangeJournal` con su interceptor de EF Core) con campos personales solo por nombre (`IsPersonalData`, `HasPersonalData`, `IsNotAudited`).

## 2. Captura

- [x] 2.1 `OperationAuditMiddleware` para las acciones de escritura, con resultado, correlación y los cambios del diario; escritura aparte si el negocio se revierte.
- [x] 2.2 Marcas de datos personales y de tablas técnicas en los módulos; People anota solo los nombres de los campos corregidos.
- [x] 2.3 Inicio de sesión, salida, fallo y cambio de organización desde Identity.
- [x] 2.4 `SystemLogLoggerProvider` con canal acotado y escritura en lotes en la API y en Workers.
- [x] 2.5 Purga diaria en Workers según la retención.

## 3. API

- [x] 3.1 Endpoints:
  - `GET /api/v1/audit/operations`, con alcance propio o de toda la organización;
  - `GET /api/v1/platform/system-log`;
  - `GET`/`PUT /api/v1/audit/retention`;
  - permisos `audit.read` y `audit.manage` en el rol administrador.
- [x] 3.2 Pruebas de la API:
  - escenarios de `audit-log` y `system-log`;
  - inmutabilidad (el rol de la aplicación no puede actualizar ni borrar);
  - aislamiento;
  - sin datos personales.

  Después, regenerar `api/nexgate-v1.openapi.json`.

## 4. SPA

- [x] 4.1 `npm run api:generate`; API falsa con operaciones y log de sistema.
- [x] 4.2 Pantalla "Registro de operaciones" con filtros, detalle de antes y después, y vista "Tus operaciones".
- [x] 4.3 Sección Plataforma con "Log de sistema", con filtros y búsqueda por código de referencia.
- [x] 4.4 `es.json` y pruebas de los escenarios de `admin-shell`; `npm run check`.

## 5. Cierre

- [x] 5.1 Docs:
  - `docs/01`: D-53;
  - `docs/05`: observabilidad;
  - `docs/08`: fila 11k como implementada.
- [x] 5.2 Recorrido en el navegador con la API real:
  - renombrar un espacio y verlo con antes y después;
  - provocar un error y encontrarlo por su código en Plataforma.
- [x] 5.3 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate add-system-and-audit-logs --strict`; archivar.
