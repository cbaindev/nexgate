# Design

## Context

- **Logs de la API hoy**: la API escribe JSON en la consola. `RequestContextMiddleware` asigna el código de correlación y `TelemetryEnrichmentMiddleware` agrega la organización y el usuario. `GlobalExceptionHandler` registra las excepciones y devuelve el código al cliente.
- **Auditoría del padrón**: People tiene su tabla `audit` del padrón (lecturas, búsquedas y correcciones), que no se expone.
- **Acciones de la API**: toda acción declara un requisito de acceso con un atributo (D-33), así que el método HTTP y el atributo distinguen lectura de escritura.

## Goals / Non-Goals

**Goals**
- Saber quién hizo cada cambio, cuándo, sobre qué y con qué valores, sin datos personales.
- Buscar un error a partir del código de referencia que ve el usuario.

**Non-Goals**
- Reemplazar OpenTelemetry ni un servidor de logs externo.
- Registrar lecturas.

## Decisions

### 1. Módulo `Audit` propio

- **Schema y tablas**: el módulo tiene su schema `audit` y dos tablas:
  - `operation_entry`, con RLS por organización;
  - `system_entry`, sin `organization_id` obligatorio y con acceso solo por operación de plataforma.
- **Tablas reales**: `operation_entry` (los cambios van en `changes`, `jsonb`), `system_entry` y `retention` (días por organización).
- **Contrato**: los demás módulos solo ven `Audit.Contracts` (`IOperationLog` para escribir; lectores, retención y purga).
- **Alternativa descartada: una tabla por módulo**, como la del padrón. Así no hay una vista única por usuario, y cada módulo repetiría la purga.

### 2. Registro de operaciones: middleware y diario de cambios

- **Middleware** (`OperationAuditMiddleware`, después del contexto de la solicitud): registra toda acción de un controller con método `POST`, `PUT`, `PATCH` o `DELETE`, de un usuario con organización activa. No registra las anónimas ni las de dispositivos. Guarda:
  - usuario, organización y propiedad (de la ruta `siteId` o del diario);
  - acción y tipo de elemento, del nombre de la operación del contrato (`updateSpace` → `update`, `space`; `approveReservation` → `approve`, `reservation`);
  - identificador (de la ruta o del alta en el diario) y nombre visible;
  - resultado (código HTTP; 500 si hubo una excepción) y correlación.
- **Diario de cambios** (`IChangeJournal`, en Common): un interceptor de EF Core, registrado en el `DbContext` de cada módulo, anota cada fila agregada, modificada o borrada con sus campos antes y después cuando el guardado se confirma. Así ningún servicio tiene que describir sus cambios.
  - Los nombres de campos van en camelCase; las fechas, en ISO; los valores, hasta 500 caracteres. No se anotan la organización ni las marcas de tiempo.
  - Los campos personales se marcan en el modelo con `IsPersonalData()` (o toda la entidad con `HasPersonalData()`) y se guardan solo por nombre: correo de invitaciones y cuentas, alias de sujetos, hash de credenciales y de códigos de vinculación.
  - Las tablas técnicas se excluyen con `IsNotAudited()` (sesiones, tokens, política de dispositivos, eventos de acceso, auditoría del padrón).
  - La ficha de una persona va cifrada: `PersonRegistry` anota a mano solo los nombres de los campos corregidos.
- **Inicio y fin de sesión**: los registra Identity con `IOperationLog`, porque pasan por acciones anónimas. El inicio sin organización elegida, y el fallido, se registran en cada organización del usuario. Un correo desconocido no deja entrada.
- **Un pedido que falla** también se registra, con su resultado. Si la transacción del negocio se revierte, la entrada se escribe igual, en una conexión aparte, para que el intento quede registrado.
- **Inmutable**: el rol de la aplicación solo tiene `INSERT` y `SELECT` sobre `operation_entry`. La purga corre con el rol owner, desde Workers.
- **Alternativa descartada: triggers de base.** No conocen al usuario ni la correlación sin pasarlos por variables de sesión, y no distinguen los campos personales.
- **Alternativa descartada: event sourcing.** Es mucho más grande de lo que se pidió.

### 3. Log de sistema: proveedor de `ILogger`

- **Proveedor** `SystemLogLoggerProvider`: toma los niveles `Warning` y superiores y los encola en un `Channel` acotado (2000). `SystemLogWriter`, un `BackgroundService`, los inserta en lotes. Lo que escribe el propio escritor no se vuelve a registrar.
- **Si la base no responde o la cola está llena**: se descartan y se cuentan en la métrica `nexgate.system_log.dropped`. Nunca se bloquea el pedido.
- **Qué guarda**: instante, nivel, categoría, mensaje, excepción (tipo, mensaje y stack), correlación, organización y proceso (`api` o `workers`).
- **Datos personales**: se aplica la regla de los logs de `platform-api`. Una prueba recorre los mensajes de nivel `Warning` y superiores de la API y verifica que no incluyen campos de la ficha.
- **Alternativa descartada: un servidor externo (Seq o Grafana).** El usuario lo quiere en la aplicación. OpenTelemetry sigue disponible para sumarlo después.

### 4. Lectura y permisos

- **`GET /api/v1/audit/operations`**:
  - con `audit.read` (permiso nuevo del rol administrador, alcance de organización), devuelve todo;
  - sin ese permiso, solo las operaciones del usuario que pregunta;
  - filtros: `userId`, `from`, `to`, `siteId`, `entityType` y `action`;
  - paginado por cursor.
- **`GET /api/v1/platform/system-log`**:
  - solo para operadores de plataforma;
  - filtros: `level`, `from`, `to` y `correlationId`;
  - paginado por cursor.
- **Retención**:
  - `GET /api/v1/audit/retention` con `audit.read` y `PUT` con `audit.manage` (los dos, permisos nuevos del rol administrador, alcance de organización): días por organización, de 30 a 3650, 365 por omisión;
  - la purga corre una vez por día en Workers con el rol owner, que tiene políticas propias de lectura y borrado sobre las dos tablas;
  - la retención del log de sistema va en la configuración de la plataforma (`Audit:SystemRetentionDays`, 30).

### 5. SPA

- **Registro de operaciones**:
  - Sección `operations` (`/registro-de-operaciones`) en el grupo de administración, visible para todo usuario con organización activa. Sin `audit.read` la pantalla dice "Tus operaciones" y no filtra por usuario.
  - La tabla muestra instante, usuario, propiedad, elemento, acción y resultado. El detalle muestra el antes y el después en dos columnas.
- **Log de sistema**: la sección `platform` deja de estar "en construcción" y su primera pantalla es "Log de sistema". El filtro por código de referencia acepta el que el usuario copia del mensaje de error.

## Risks / Trade-offs

- **Volumen**: cada escritura suma una fila. Para la escala de V1 (edificios) alcanza un índice por `(organization_id, at desc)` y la purga diaria. Más adelante se puede particionar por mes.
- **Campos personales**: si se agrega un campo personal nuevo y no se marca con `IsPersonalData()`, sus valores se guardarían. Las pruebas de la API verifican que el correo de una invitación y de un inicio de sesión no quedan en el registro; un campo nuevo necesita su marca al revisarse el modelo.
