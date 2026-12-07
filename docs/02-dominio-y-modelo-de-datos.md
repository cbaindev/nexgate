# 02 Dominio y modelo de datos

## Vista general

```mermaid
erDiagram
    ORGANIZACION ||--o{ PROPIEDAD : contiene
    PROPIEDAD ||--o{ ESPACIO : "árbol de espacios"
    ESPACIO ||--o{ ESPACIO : "padre/hijo"
    PROPIEDAD ||--o{ PUNTO_ACCESO : tiene
    PUNTO_ACCESO }o--|| ESPACIO : "da acceso a (hacia)"
    PUNTO_ACCESO }o--o| DISPOSITIVO : "controlado por"
    PROPIEDAD ||--o{ UNIDAD : tiene
    UNIDAD ||--o{ OCUPACION : ocupa
    OCUPACION }o--|| ESPACIO : "sobre"
    UNIDAD ||--o{ MEMBRESIA : agrupa
    MEMBRESIA }o--|| SUJETO : "de"
    SUJETO }o--o| PERSONA : "vinculado (opaco)"
    SUJETO ||--o{ CREDENCIAL : posee
    SUJETO ||--o{ OTORGAMIENTO : recibe
    OTORGAMIENTO }o--|| ESPACIO : "destino"
    OTORGAMIENTO }o--o| HORARIO : "limitado por"
    OCUPACION ||--o{ INVITACION : "habilita a invitar"
    INVITACION ||--|| OTORGAMIENTO : genera
    PROPIEDAD ||--o{ EVENTO : registra
    PROPIEDAD ||--o{ NOVEDAD : registra
```

## Los conceptos clave

| Concepto | Qué es | Ejemplo |
|---|---|---|
| **Propiedad** | Lo que administra una organización: un edificio, un country, una empresa o una casa. Es la raíz de su árbol de espacios. En el código y la API se llama `Site` (D-37). | Torre Alvear |
| **Persona** | Identidad única en toda la plataforma (padrón), con su ficha completa cifrada. La ven las organizaciones que tienen un sujeto vinculado (D-36). | Ana Pérez, DNI 30.123.456 |
| **Sujeto** | Representación local de alguien en una propiedad. Es lo que usan todas las tablas operativas. Todo sujeto nuevo apunta a una Persona; los anteriores al padrón quedan con la ficha incompleta. | La residente del 5B |
| **Unidad** (en la interfaz, **Ocupación**, D-45) | Entidad que ocupa un espacio y agrupa personas. Tiene un titular y puede tener un co-titular, que ven y gestionan los permisos de toda la ocupación y pueden delegar la gestión (D-42). | Familia, empresa, lote, departamento |
| **Espacio** | Nodo del árbol físico. | Propiedad → Torre A → Piso 5 → Depto 5B |
| **Membresía** | Sujeto ↔ Unidad, con rol y vigencia. | Titular, cónyuge, hijo, empleado |
| **Ocupación** | Unidad ↔ Espacio, con rol y vigencia. | Propietario, inquilino, residente |
| **Otorgamiento** | Permiso único: Sujeto → Destino → Horario → Vigencia → Origen. | Empleada doméstica, 5B, L-V 8 a 17 |

> La clave de la privacidad: las tablas de negocio solo guardan `SujetoId`. Solo el módulo **People** guarda la relación Sujeto ↔ Persona y la ficha; una organización ve una persona solo a través de sus propios sujetos y nunca sabe en qué otras organizaciones está (ver [06](06-privacidad-y-legal.md)).

## Árbol de espacios y puntos de acceso

- `Espacio` es un árbol por propiedad (tabla con `padre_id` y un `path` tipo `ltree`). La raíz es de tipo propiedad y sin padre, y nace, se renombra y se elimina con la propiedad, con su mismo nombre (D-38): desde espacios no se crea, no se renombra ni se elimina. Una propiedad solo se elimina vacía; los puntos del perímetro dan acceso a la raíz. Tipos: propiedad (solo la raíz), torre, piso, unidad, área común, estacionamiento, lote y zona. Hasta 10 niveles debajo de la raíz.
- Un `PuntoAcceso` (puerta, portón, barrera, molinete, ascensor) tiene un solo atributo espacial importante: **hacia qué espacio da acceso**. El modo de fallo se elige siempre de forma explícita.
- **Derivación del camino a un destino:** los puntos permitidos para llegar al espacio *E* son todos los puntos cuyo `hacia` sea *E* o alguno de sus **ancestros**. Es una consulta sobre el árbol, sin grafos: el `path` de *E* ya tiene los identificadores de sus ancestros (`GET /api/v1/spaces/{id}/access-path`).

Ejemplo para llegar al Depto 5B:

```
Propiedad (portón principal)  →  Torre A (puerta del hall)  →  Piso 5 (ascensor/puerta de piso)  →  5B (puerta del depto)
```

Un otorgamiento al **Hall** cubre solo el portón y la puerta del hall, no los pisos.

## Esquema por módulo

Cada módulo tiene su propio **schema** de PostgreSQL. Todas las tablas de los módulos con datos de negocio llevan `organizacion_id` (y `sitio_id` cuando corresponde), con RLS por tenant.

Los nombres de tablas y columnas de este documento están en español como referencia conceptual. En la base se usan en inglés, según la regla de identificadores del proyecto: `organizacion_id` es `organization_id`, `sitio_id` es `site_id`, y así con el resto. Los módulos ya implementados muestran sus nombres reales.

### Tenancy (implementado)

Schema `tenancy`.

| Tabla | Campos principales |
|---|---|
| `organization` | id, name, status (active), created_at. El plan comercial queda para un cambio posterior. |
| `site` | id, organization_id, type (building, gated_community, company, house), name (único por organización sin distinguir mayúsculas), time_zone (IANA), configuration (jsonb), created_at, updated_at |

`site` tiene la política RLS estándar por `organization_id`. `organization` tiene políticas propias: se lee y modifica solo la organización activa, y solo se crea en una operación de plataforma. Ver `openspec/specs/tenant-isolation`.

### Identity (implementado)

Schema `identity`.

| Tabla | Campos principales |
|---|---|
| `user_account` | id, email, normalized_email (único), password_hash, status (active, disabled), platform_operator, created_at. El vínculo con el Sujeto (`sujeto_ref`) llega con `add-people-registry`. |
| `membership` | id, organization_id, user_id (único por organización), created_at |
| `role_assignment` | id, organization_id, user_id, role (administrator, guard, resident, employee), scope_type (organization, site, space), scope_id (la propiedad o el espacio), valid_from, valid_until, created_at |
| `invitation` | id, organization_id, normalized_email, role, scope_type, scope_id, token_hash, expires_at, accepted_at, accepted_by, created_by, created_at |
| `refresh_session` | id, user_id, active_organization_id, created_at, expires_at, revoked_at |
| `refresh_token` | id, session_id, user_id, token_hash, created_at, used_at |

`membership`, `role_assignment` e `invitation` tienen la política RLS estándar por `organization_id`; `membership` además deja ver al usuario sus propias membresías. `user_account`, `refresh_session` y `refresh_token` tienen RLS aislado por usuario: una cuenta sirve para varias organizaciones (D-04). Las búsquedas previas a la autenticación usan funciones `SECURITY DEFINER` acotadas. Los tokens se guardan solo como hash. Ver `openspec/specs/tenant-isolation` y `openspec/specs/authentication`.

Un alcance de espacio (`scope_type` = space) cubre ese espacio y todos sus descendientes, y permite leer la propiedad que lo contiene, pero nunca gestionarlo. Un espacio usado como alcance de una asignación o de una invitación pendiente no se puede eliminar. El operador de plataforma es una marca de la cuenta, no un rol de organización.

### People (implementado: padrón global)

Schema `people`, implementado en `add-people-registry` (D-36). Solo lo usa el módulo People; una prueba de arquitectura lo verifica.

| Tabla | Campos principales | RLS |
|---|---|---|
| `person` | id, key_hash (HMAC-SHA256 de "tipo\|país\|número", índice único), document_type, issuing_country, record (ficha cifrada con AES-256-GCM: versión de clave, nonce, tag y texto; el id es el dato asociado), key_version, created_at, updated_at | No (excepción del padrón) |
| `subject_link` | subject_id (clave primaria), person_id, organization_id, site_id, created_at. Índice único (site_id, person_id): una persona tiene a lo sumo un sujeto por propiedad | Sí, la estándar |
| `audit` | id, person_id, user_id, organization_id, operation (lookup, read, create, correct), fields (solo los nombres de los campos cambiados), at. Nunca se expone por la API | No |

La ficha tiene documento (tipo `dni`, `passport` o `foreign_id`, país emisor ISO 3166-1 alfa-2 y número normalizado), apellidos, nombres, fecha de nacimiento, sexo (F, M o X), nacionalidad, teléfono, correo y domicilio (calle, número, piso y departamento opcionales, localidad, provincia, código postal opcional y país). Las claves (`People:EncryptionKey` y `People:LookupKey`) viven fuera de la base, como la de credenciales. Ver `openspec/specs/person-registry`.

### Spaces (implementado)

Schema `spaces`.

| Tabla | Campos principales |
|---|---|
| `space` | id, organization_id, site_id, parent_id (nulo solo en la raíz), path (`ltree`), type (site, building, floor, unit, common_area, parking, lot, zone), name (único entre hermanos sin distinguir mayúsculas), is_common, created_at, updated_at. Llegan con sus cambios: modo de presencia (ninguno, suave, duro), aforo máximo, cupo de invitados por unidad (reservado) y restricción por morosidad. |
| `access_point` | id, organization_id, site_id, name (único en la propiedad sin distinguir mayúsculas), type (door, gate, barrier, turnstile, elevator), to_space_id, from_space_id (opcional), fail_mode (fail_safe, fail_secure), created_at, updated_at. El dispositivo que lo controla vive en Devices (`device_access_point`). |

Las dos tablas tienen la política RLS estándar por `organization_id`. Las claves foráneas compuestas con `site_id` garantizan en la base que el padre, el destino y el origen son del misma propiedad, y con `ON DELETE RESTRICT` impiden eliminar un espacio con hijos o puntos relacionados. Ver `openspec/specs/space-tree` y `openspec/specs/access-points`.

### Occupancy (sujetos implementados)

Schema `occupancy`. El registro mínimo de sujetos llegó adelantado con `add-access-evaluator`; el resto llega con `add-occupancy-model`.

| Tabla | Campos principales |
|---|---|
| `subject` (implementado) | id, organization_id, site_id, kind (person; anonymous solo en sujetos anteriores al padrón), alias (opcional: vacío muestra "Apellidos, Nombres" de la persona), created_by, created_at, updated_at. Sin datos personales: la persona y el vínculo viven en People |
| `unidad` | id, sitio_id, tipo, nombre, estado_financiero (al_dia, moroso) |
| `ocupacion` | id, unidad_id, espacio_id, rol (propietario, inquilino, residente, titular_empresa), desde, hasta |
| `membresia` | id, unidad_id, sujeto_id, rol (titular, conyuge, hijo, empleado, ...), desde, hasta |
| `plantilla_acceso_rol` | sitio_id, rol_ocupacion, perfil_acceso_id, puede_invitar, acceso_puerta_unidad |
| `contacto` | id, owner_sujeto_id, sujeto_id, alias, telefono_cifrado, plantilla_horario_id |

### Access (horarios, credenciales y otorgamientos implementados)

Schema `access`. Todas las tablas tienen la política RLS estándar por `organization_id`; sujeto, espacio y punto se validan por contrato (sin claves foráneas entre schemas). Ver `openspec/specs/access-grants`, `policy-compilation` y `access-evaluation`.

| Tabla | Campos principales |
|---|---|
| `schedule` (implementado) | id, organization_id, site_id, name (único por propiedad sin distinguir mayúsculas), windows (jsonb: días y franjas `[from, to)` en la zona horaria de la propiedad), created_at, updated_at |
| `perfil_acceso` | id, sitio_id, nombre |
| `perfil_acceso_item` | perfil_id, destino_tipo (espacio, punto), destino_id, horario_id, efecto (permitir, denegar) |
| `credential` (implementado) | id, organization_id, site_id, subject_id, type (rf, card, pin; QR y BLE llegan con sus cambios), value_hash (HMAC con la clave de la propiedad, único por propiedad y tipo), valid_from, valid_until, created_at |
| `grant` (implementado) | id, organization_id, site_id, subject_id, target_type (space, access_point), target_id, schedule_id, valid_from, valid_until, effect (allow, deny), origin_type (por ahora solo manual), origin_id, remaining_uses, created_by, created_at |
| `invitacion` | id, ocupacion_id, creado_por_sujeto_id, sujeto_id, tipo (nominal, recurrente, temporal, guardia), destino_espacio_id, horario_id, desde, hasta, usos_max, estado, otorgamiento_id |

### Devices (dispositivos, puntos y versión de política implementados)

Schema `devices`. Todas las tablas tienen la política RLS estándar por `organization_id`. El reclamo y la autenticación usan funciones `SECURITY DEFINER` acotadas (`find_claim`, `claim_device`, `authenticate_device`) porque todavía no hay organización activa. Ver `openspec/specs/device-provisioning` y `policy-sync`.

| Tabla | Campos principales |
|---|---|
| `device` (implementado) | id, organization_id, site_id, name (único por propiedad sin distinguir mayúsculas), status (pending, active, revoked), claim_code_hash (SHA-256 del código de reclamo), claim_expires_at, certificate_thumbprint (SHA-256 del certificado vigente), certificate_expires_at, firmware_version, reported_policy_version, last_seen_at, created_by, created_at, updated_at. Batería y salud llegan con `add-device-ota-and-health` |
| `device_access_point` (implementado) | organization_id, device_id, access_point_id (único: un punto lo controla un solo dispositivo) |
| `device_policy` (implementado) | device_id, organization_id, version (monotónica), content_hash (de las políticas de los puntos), issued_at |
| `comando` | id, dispositivo_id, tipo (abrir, sincronizar, reiniciar, ota), payload, estado, creado_en. Llega con MQTT |

### Events (eventos de acceso implementados)

Schema `events`. Ver `openspec/specs/event-ingestion`.

| Tabla | Campos principales |
|---|---|
| `access_event` (implementado) | id, organization_id, site_id, device_id, device_event_id (único por dispositivo: idempotencia), access_point_id, occurred_at (instante del dispositivo), received_at, decision, reason, credential_id, subject_id, policy_version, uses_settled. Sin el hash de la credencial. Se particionará por mes con `add-privacy-and-retention` |
| `presencia` | sujeto_id, espacio_id, desde, expira_en, evento_id |
| `novedad` | id, sitio_id, tipo (invitado_vencido_sin_salir, puerta_forzada, dispositivo_offline, ...), estado (abierta, revisada, cerrada), referencias, creado_en, revisado_por |

## Ocupaciones (add-occupancy-model y define-occupancies-in-spaces)

En el código, la ocupación es `Unit` y su vínculo con un espacio es `Occupancy`; en la interfaz, ese vínculo se dice "espacio ocupado" (D-45).

- **Se define en el espacio** (D-47):
  - Nace en un espacio, con su titular, y ocupa siempre al menos uno. Al quitarle el último deja de existir con sus integrantes y delegaciones, salvo que tenga reservas.
  - Ocupa espacios de su propiedad que no son comunes ni la raíz. Un espacio puede tener varias ocupaciones (propietario e inquilino) y una ocupación, varios espacios (el departamento y su cochera).
  - No tiene nombre ni tipo: se la reconoce por sus espacios y su titular ("5B, Cochera 12 · García, Laura").
  - Las ocupaciones sin espacio de antes de D-47 no se borraron: siguen en la API (`DELETE /groups/{id}`), pero la interfaz no las ofrece al asignar ocupaciones.
- **Tablas** (esquema `occupancy`, con RLS):
  - `unit`: la propiedad y la fecha de alta.
  - `membership`: rol `holder`, `co_holder` o `member`, con vigencia.
  - `occupancy`: espacio ocupado, con vigencia.
  - `delegation`: a quién se delega, quién delegó, vigencia y revocación.
- **Roles**: un titular siempre y, como mucho, un co-titular. El titular se cambia pasándolo en una sola operación.
- **Acceso**: cada integrante recibe un otorgamiento de origen `occupancy` a cada espacio ocupado, con la intersección de las vigencias. Lo mantiene Access a través del gancho `IGroupAccessListener`, y no se toca a mano.
- **Quién ve y quién gestiona** (D-42):
  - gestionan el titular, el co-titular y los delegados vigentes;
  - ven los permisos de toda la ocupación solo el titular y el co-titular.
  - Lo responde `GET /groups/{id}/managers`. Las cuentas de residentes (cambios 10 y 19) lo van a usar para autorizar.

## Reservas de espacios comunes (add-common-space-reservations y refine-reservation-requests)

- **Configuración** (en `spaces.space`, D-43): un espacio común puede requerir reserva (`reservation_required`) con un alcance (`reservation_scope`):
  - `guests`: la reserva da acceso solo a sus autorizados; los integrantes de una ocupación pueden tener además un permiso propio;
  - `everyone`: la reserva da acceso a los integrantes de la ocupación que reservó y a sus autorizados; no hay permisos manuales.
  - Un espacio que deja de ser común pierde la configuración.
- **Reglas de tiempo** (en `spaces.space`, D-46), obligatorias con reserva y nulas sin ella:
  - `reservation_unit`: `hours` o `days`;
  - `reservation_max`: de 1 a 24 horas o de 1 a 30 días;
  - por horas, `reservation_opens_at` y `reservation_closes_at` (`time`, en horas enteras de la propiedad): si el cierre no es posterior a la apertura, el horario pasa la medianoche (de 10:00 a 02:00), y `00:00` a `00:00` es todo el día. Por días no hay horario.
  - Los espacios que ya requerían reserva quedaron por horas, con máximo 24 y todo el día.
- **Pedido** (D-46): se indica la persona (un sujeto de la propiedad), el espacio, el día, la cantidad y, por horas, la hora de inicio.
  - La ocupación sale de la persona: si integra una sola ocupación vigente de la propiedad, es esa; si integra varias, se indica una de ellas (`unit_required`); si ninguna, no puede pedir (`requester_without_unit`).
  - El sistema calcula la franja en la zona de la propiedad: por horas, desde el día a la hora de inicio y por la cantidad de horas en tiempo transcurrido (en un cambio de horario se conserva la duración; una hora que no existe ese día se rechaza); por días, de 00:00 a 00:00.
  - La franja tiene que entrar en el horario: en uno que pasa la medianoche, las horas de la madrugada son las del día elegido y cuentan contra la apertura del día anterior ("el sábado a la 1" es la madrugada del sábado).
  - Se rechaza una cantidad mayor que el máximo y un inicio en el pasado.
- **Tablas** (esquema `occupancy`, con RLS):
  - `reservation`: espacio, ocupación, quién la pidió (un integrante vigente), franja `[starts_at, ends_at)` que limitan las reglas del espacio, estado y decisión (quién, cuándo y motivo).
  - `reservation_guest`: los autorizados, personas del padrón de la propiedad, una vez cada una.
- **Estados** (D-44): `pending` → `approved` o `rejected`; `pending` o `approved` → `cancelled`. Lo aprueba el administrador, y no se aprueba una reserva que se pisa con otra aprobada del mismo espacio.
- **Acceso**: solo una reserva aprobada da acceso, con otorgamientos de origen `reservation` al espacio y vigencia igual a la franja. Los mantiene Access a través del gancho `IReservationAccessListener`, y no se tocan a mano. Una ocupación o un espacio con reservas no se eliminan.

## Cómo se resuelve "propietario con inquilino"

Dos unidades distintas pueden tener ocupación sobre el mismo espacio:

- **Unidad García** → ocupación `propietario` sobre 5B.
- **Unidad Pérez** → ocupación `inquilino` sobre 5B.

El rol efectivo de García pasa a `propietario_alquilado` mientras exista una ocupación `inquilino` activa sobre el mismo espacio. La plantilla de acceso de ese rol (configurable por propiedad) define qué recibe. Valor por defecto:

| Derecho | Propietario con inquilino | Inquilino |
|---|---|---|
| Acceso a la propiedad y zonas comunes | Sí | Sí |
| Puerta de la unidad | No | Sí |
| Invitar | No | Sí |

Cuando se cierra la ocupación del inquilino, el propietario recupera todo automáticamente.
