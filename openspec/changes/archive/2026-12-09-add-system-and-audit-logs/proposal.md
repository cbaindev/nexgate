# Proposal

## Why

Hoy no hay forma de saber quién cambió qué. Los logs técnicos de la API van solo a la consola (JSON con OpenTelemetry, `platform-api`), y lo único que se audita es el padrón de personas, que no se ve en la aplicación. Cuando un usuario ve "Ocurrió un error inesperado" con su código de referencia, nadie puede buscar ese código sin entrar al servidor.

El usuario pidió, en la conversación del 09/12/2026: "debemos contar con un log de sistema y un log de operaciones que realiza cada usuario".

Elegido con el usuario:
- El registro de operaciones lo ven los administradores de la organización, y cada usuario ve sus propias operaciones.
- De cada cambio se guarda el antes y el después, sin datos personales.
- El log de sistema se consulta en la aplicación, solo los operadores de plataforma.

## What Changes

- **Registro de operaciones** (D-53), por organización:
  - **Qué registra**:
    - cada alta, modificación y borrado que hace un usuario por la API;
    - aprobaciones y rechazos;
    - asignación y revocación de roles, invitaciones;
    - ingreso, salida y fallo de inicio de sesión;
    - cambio de organización activa.
  - **Datos de cada entrada**:
    - instante;
    - usuario y organización;
    - propiedad, si corresponde;
    - tipo y identificador del elemento;
    - nombre visible del elemento cuando no es un dato personal;
    - acción;
    - resultado;
    - código de referencia (correlación).
  - **Cambios**: se guardan los valores anteriores y nuevos de los campos. De la ficha de una persona y de los métodos de ingreso solo se guardan los nombres de los campos cambiados, nunca los valores.
  - **Borrado con contenido** (D-52): la entrada lista las cantidades de lo que se borró.
  - **Inmutable**: nadie la modifica ni la borra, ni siquiera la aplicación. Solo la retención la purga.
  - **Quién lo ve**: los administradores de la organización ven todo el registro; cada usuario ve sus propias operaciones.
- **Log de sistema**, de plataforma:
  - **Qué guarda**:
    - los errores y advertencias de la API y de los procesos de fondo;
    - con nivel, instante, categoría, mensaje, excepción, código de referencia y organización.
  - **Sin datos personales**: no guarda datos personales ni secretos, la misma regla que ya tienen los logs (`platform-api`).
  - **Quién lo ve**: solo los operadores de plataforma, en la sección Plataforma. Pueden buscar por código de referencia.
- **Retención**:
  - Por omisión, 1 año para el registro de operaciones y 30 días para el log de sistema.
  - La retención del registro de operaciones se configura por organización (D-26). La del log de sistema la configura la plataforma.
  - Un proceso de fondo purga lo vencido.
- **Interfaz**:
  - **"Registro de operaciones"** en "Tu organización", con filtros por usuario, fechas, propiedad, tipo de elemento y acción, y el detalle con el antes y el después.
  - **"Log de sistema"** en "Plataforma", con filtros por nivel, fechas y código de referencia.

Fuera de alcance:
- Exportar a CSV o a un SIEM.
- Registrar lecturas: la auditoría de lecturas del padrón sigue como está.
- Alertas sobre el log de sistema.
- Registrar los eventos de acceso de los dispositivos, que ya tienen su módulo (Events).
- Enviar los logs a un servidor externo: OpenTelemetry sigue disponible para eso.

Decisiones: D-53 (nueva), D-26, D-36, D-52.

**Seguridad, privacidad y multitenancy**:
- **Aislamiento**: el registro de operaciones lleva `organizacion_id` y RLS. La aplicación solo puede insertar y leer, nunca actualizar ni borrar; la purga corre con el rol owner.
- **Log de sistema**: no tiene RLS por organización porque es de plataforma. Solo se lee por una operación que exige ser operador de plataforma.
- **Datos personales**: nunca se guardan en ninguno de los dos logs. Es la regla del proyecto (D-36, Ley 25.326) y hay pruebas que lo verifican.
- **Usuarios**: se identifican por su id; la pantalla muestra su email solo a quien ya puede ver los miembros.

## Capabilities

### New Capabilities

- `audit-log`: registro de operaciones de los usuarios por organización.
- `system-log`: log de sistema de la plataforma.

### Modified Capabilities

- `admin-shell`: pantallas "Registro de operaciones" y "Log de sistema".

## Impact

- **Nuevo módulo `Audit`**:
  - `Nexgate.Domain.Audit`, `Nexgate.Data.Audit` (schema `audit`), `Nexgate.Service.Audit` y `.Contracts`;
  - tablas `operation_entry` y `system_entry`.
- **Captura**:
  - **Operaciones**: un filtro de la API registra cada acción de escritura con su resultado. Los servicios aportan el antes y el después con `IAuditTrail` (`Audit.Contracts`).
  - **Log de sistema**: un proveedor de `ILogger` guarda los niveles Warning y superiores en `system_entry`, a través de un canal en segundo plano.
- **API**:
  - `GET /api/v1/audit/operations`;
  - `GET /api/v1/platform/system-log`;
  - configuración de retención;
  - regenerar `api/nexgate-v1.openapi.json`.
- **Workers**: purga diaria.
- **SPA**:
  - dos pantallas;
  - la sección Plataforma pasa a tener su primera pantalla;
  - `es.json`, la API falsa y las pruebas.
- **Documentación**:
  - `docs/01`: D-53;
  - `docs/05`: observabilidad;
  - `docs/08`: fila 11k.
