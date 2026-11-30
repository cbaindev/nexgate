# Design

## Context

- **Sujetos:** viven en `occupancy.subject` (id, organización, sitio, kind, alias) con RLS. Credenciales, permisos y eventos solo referencian el `SubjectId`.
- **People:** el módulo está previsto en `docs/02` y `docs/05` como padrón global fuera de RLS. Todavía no existe.
- **Claves:** `Access` ya deriva claves HMAC desde una clave maestra de configuración (`AccessOptions`, `CredentialHash`).
- **Permisos:** salen del catálogo de Identity (`IdentityContracts`, permisos por rol).
- **SPA:** la pantalla de accesos (7d) tiene la lista y el detalle de sujetos, con un formulario de tipo y alias.

**Decisiones del usuario (23/11/2026):**
- Ficha completa con los datos del documento, más país emisor y nacionalidad.
- **Padrón global compartido**: cada organización vinculada ve y corrige la misma ficha.
- **Todos registrados**, también invitados.
- Hacerlo ahora, antes de 7f.

## Goals / Non-Goals

**Goals**
- Una ficha por persona en toda la plataforma, con clave por documento, cifrada en la base y auditada.
- Que los datos de negocio sigan referenciando solo el sujeto: el vínculo sujeto ↔ persona vive en People.
- Que el guardia identifique a la persona (nombre y documento) sin ver contacto ni domicilio.

**Non-Goals**
- RENAPER, lectura del DNI con la cámara, fusión de duplicados, portal del titular, retención automática y unidades.

## Decisions

### 1. Módulo People y almacenamiento

- Proyectos nuevos, con las mismas capas que los demás módulos:
  - `Nexgate.Domain.People` (entidades y normalización);
  - `Nexgate.Data.People` (EF, schema `people`, migración);
  - `Nexgate.Service.People` y `Nexgate.Service.People.Contracts`.
- **Tablas:**

  | Tabla | Columnas |
  | --- | --- |
  | `people.person` | `id`, `key_hash` (único), `document_type`, `issuing_country`, `record` (ficha cifrada), `key_version`, `created_at`, `updated_at` |
  | `people.subject_link` | `subject_id` (clave primaria), `person_id`, `organization_id`, `site_id`, `created_at` |
  | `people.audit` | `id`, `person_id`, `user_id`, `organization_id`, `operation` (`lookup`, `read`, `create`, `correct`), `fields`, `at` |

  - `person` va sin RLS: es la excepción del padrón de `CLAUDE.md`.
  - `subject_link` lleva la política RLS estándar por `organization_id`. Así una organización "ve" a una persona solo si tiene un vínculo, y el vínculo es dato de negocio.
  - `audit` va sin RLS y nunca se expone por la API. `fields` tiene solo los nombres de los campos cambiados.
- **Solo People toca el schema `people`.** Una prueba de arquitectura nueva falla si otro proyecto referencia `Nexgate.Data.People` o `Nexgate.Service.People` sin pasar por `.Contracts`.
- **Rol de base de datos propio:** `docs/05` lo prevé para el padrón, pero queda para después, en un cambio de infraestructura, porque exige separar cadenas de conexión. Por ahora el aislamiento lo dan el código y la prueba de arquitectura. Queda anotado en riesgos.
- **Alternativa descartada:** la ficha en `occupancy.subject`. Duplicaría a la persona por sitio y rompería la ficha única que pidió el usuario.

### 2. Cifrado y clave

- **La ficha completa** (documento, nombres, nacimiento, sexo, nacionalidad, contacto y domicilio) se serializa en JSON y se cifra con **AES-256-GCM**:
  - nonce aleatorio por escritura;
  - un byte de versión de clave al inicio, para rotarla después;
  - `person.id` como dato asociado, así no se puede mover un cifrado a otra fila.
- **Clave de búsqueda:** `HMAC-SHA256(claveBúsqueda, "tipo|país|número normalizado")`.
- **Configuración** en `PeopleOptions`:
  - `EncryptionKey` y `LookupKey`, en base64 y de al menos 32 bytes;
  - separadas de la clave de credenciales de Access;
  - en desarrollo, en `appsettings.Development.json` como la de Access; en producción, en un secreto.
  - Sin ellas la API no arranca (validación de opciones al inicio).
- `document_type` e `issuing_country` quedan en claro porque no identifican a nadie solos y sirven para estadística. El número y todo lo demás van cifrados.

### 3. Ficha y validación

- **Documento:**
  - tipo: `dni`, `passport` o `foreign_id`;
  - país emisor: código ISO 3166-1 alfa-2;
  - número normalizado según el tipo: el DNI se queda con los dígitos (7 u 8); el pasaporte y el documento extranjero, con letras y dígitos en mayúscula (de 4 a 20).
- **Persona:**
  - `lastNames` y `firstNames`, de 1 a 100 cada uno, recortados y con los espacios repetidos colapsados;
  - `birthDate` (fecha sin hora, entre 1900 y hoy);
  - `sex`: `F`, `M` o `X`, como el DNI desde la Ley 26.743;
  - `nationality`: ISO alfa-2.
- **Contacto:**
  - `phone`: de 6 a 20 caracteres, con dígitos, `+`, espacios y guiones;
  - `email`: forma válida, hasta 254.
- **Domicilio:**
  - `street`, `number`, `floor` (opcional), `apartment` (opcional), `city`, `province`, `postalCode` (opcional) y `country` (ISO alfa-2).
- La normalización y la validación viven en `Nexgate.Domain.People`, con pruebas unitarias. La lista de países ISO va en `Nexgate.Common.BuildingBlocks` y también la usa la SPA.

### 4. Vínculo con los sujetos

- **Contrato:** `IPersonRegistry` en `People.Contracts` ofrece:
  - `Upsert(record, actor)`: crea o actualiza por clave y devuelve el `personId`;
  - `Link(subjectId, siteId, personId)`;
  - `FindByKey`;
  - `Read(subjectId)`;
  - `Correct(subjectId, record)`;
  - `Summaries(subjectIds)`.
- **Occupancy** usa ese contrato:
  - Dar de alta un sujeto hace `Upsert` y `Link` en la misma transacción que el sujeto; las dos tablas están en la misma base.
  - Si la persona ya tiene un sujeto en ese sitio, responde 409.
- **Alias:** opcional. Si falta, se guarda "Apellidos, Nombres".
- **`kind`:**
  - Deja de pedirse en el alta: todo sujeto nuevo es `person` (decisión de registrar a todos).
  - Los `anonymous` existentes se muestran como "ficha incompleta", igual que los `person` sin vínculo.
- **Borrar un sujeto** borra su vínculo, no la persona.

### 5. Permisos

- Identity suma dos permisos al catálogo, ambos para el administrador:
  - `people.read`: ficha completa;
  - `people.manage`: alta, búsqueda y corrección.
  - Como en accesos, valen solo con alcance de organización o de sitio.
- **Alta de un sujeto:** exige `access.manage` y `people.manage`.
- **Leer un sujeto** con `access.read` trae el **resumen**: apellidos, nombres, tipo, país y número de documento. Es lo que el guardia necesita para identificar a alguien en la puerta.
- **Ficha completa:** `GET /subjects/{id}/person` exige `people.read`. Cada lectura se audita.

### 6. API

- `POST /api/v1/sites/{siteId}/subjects`, con `{ alias?, person: PersonRecord }`.
  - Responde 201 con `SubjectDto`, que ahora trae `person: PersonSummary | null` y `recordComplete`.
- `GET /api/v1/sites/{siteId}/subjects`: lista con resumen, ordenada por apellidos y nombres.
  - Los nombres se descifran en el servicio y se ordenan en memoria: un sitio tiene cientos de sujetos, no millones.
- `GET /api/v1/subjects/{id}/person`: ficha completa, con `people.read` y auditada.
- `PUT /api/v1/subjects/{id}/person`:
  - completa (vincula) o corrige la ficha, con `people.manage` y auditada;
  - si el documento cambia a la clave de otra persona, responde 409.
- `POST /api/v1/people/lookup`, con `{ documentType, issuingCountry, number }`:
  - responde 200 con la ficha, o 404;
  - exige `people.manage`;
  - tiene un límite de 20 búsquedas por minuto por usuario, con el mismo mecanismo de rate limiting del inicio de sesión (429), y se audita.
  - La respuesta no dice en qué otras organizaciones está la persona.
- El contrato se regenera con `NEXGATE_UPDATE_OPENAPI=1` y la SPA regenera sus tipos.

### 7. SPA

- **Formulario de persona** en el `sheet`, en cuatro secciones con `fieldset`:
  - **Documento:** tipo, país emisor (Argentina por defecto) y número.
  - **Persona:** apellidos, nombres, fecha de nacimiento, sexo (Femenino, Masculino, X) y nacionalidad (Argentina por defecto).
  - **Contacto:** teléfono y correo.
  - **Domicilio:** calle, número, piso, departamento, localidad, provincia, código postal y país.
  - El alias queda al final, como "Cómo se muestra (opcional)".
- **Países** con `Intl.DisplayNames('es', { type: 'region' })` sobre la lista ISO: nombres en español, sin dependencias.
- **Búsqueda por documento:**
  - Al salir del campo número, si tipo, país y número son válidos, la SPA llama a `people/lookup`.
  - Si existe, completa el formulario y muestra un aviso: "Esta persona ya está registrada en Nexgate. Los cambios se aplican en todas las organizaciones donde está".
  - El 429 se muestra como en el inicio de sesión.
- **Lista:** "Apellidos, Nombres" con el documento debajo ("DNI 30.123.456 · AR"), y el filtro busca por nombre o por los dígitos del documento.
- **Detalle:**
  - Con `people.read`, una sección "Ficha" con todos los datos, en lectura, con "Corregir" (`people.manage`).
  - Sin `people.read` (guardia), solo nombre y documento.
  - "Ficha incompleta" con "Completar ficha" para los sujetos viejos.
- **Eventos:** la columna Persona usa "Apellidos, Nombres" en lugar del alias.
- Los datos personales viven solo en la caché de consultas en memoria y en el estado de los formularios. Nunca van a la dirección, al almacenamiento ni a la consola. Una prueba de la SPA lo verifica para la ficha.

### 8. Decisiones y documentación

- **`docs/01`:**
  - D-21: el padrón guarda la ficha completa, cifrada.
  - D-22: las organizaciones vinculadas ven y corrigen la ficha; sin anti-enumeración, con búsqueda limitada y auditada.
  - D-24: el administrador ve la ficha de todos, también invitados.
  - D-25: todos se registran.
  - Una decisión nueva (D-36) con la definición del usuario y su fecha.
- **`docs/02`:** las tablas de People de este diseño.
- **`docs/06`:**
  - el padrón con ficha completa compartida;
  - la empresa de Nexgate como responsable;
  - consentimiento y aviso al alta;
  - el riesgo de que una organización vea datos cargados por otra;
  - un ítem del checklist para revisarlo con un abogado.

## Risks / Trade-offs

- **Riesgo legal del padrón compartido** → es la decisión del usuario. Se mitiga con cifrado, auditoría de cada lectura y corrección, búsqueda limitada y documentación en `docs/06` para la revisión legal antes del piloto.
- **Una organización puede corregir datos que otra cargó** → la auditoría registra quién y desde dónde. La fusión y la reversión quedan manuales y de plataforma.
- **Sin rol de base de datos propio todavía** → el aislamiento depende del código y de la prueba de arquitectura hasta el cambio de infraestructura.
- **Descifrar para listar y ordenar** → costo lineal en la cantidad de sujetos del sitio. Si un barrio grande lo necesita, se agrega un índice de orden cifrado de forma determinística o una paginación por servicio.
- **Más fricción en la puerta para invitados** → es la decisión del usuario. Las invitaciones con QR (cambio 11) van a poder pedir los datos al invitado antes de llegar.

## Migration Plan

- Migración aditiva del schema `people`. `occupancy.subject` no cambia: los sujetos existentes quedan sin vínculo, con "ficha incompleta".
- Las claves `People:EncryptionKey` y `People:LookupKey` se configuran en cada entorno antes de desplegar. En desarrollo, si faltan, se usan claves fijas y públicas, como la de credenciales de Access (ver "Ajustes al implementar").
- Rollback: revertir la migración borra el padrón. Antes de producción no hay datos reales.

## Ajustes al implementar

- **Lista de países:** va en `Nexgate.Service.People.Contracts` (`Countries`), no en `Common`: las reglas de arquitectura no dejan que `Domain` dependa de `Common`. La SPA tiene la misma lista en `src/lib/country-codes.ts`.
- **Claves en desarrollo:** como `AccessOptions`, `PeopleOptions` trae claves fijas y públicas para Development y las rechaza en cualquier otro entorno; no van en `appsettings.Development.json`. La clave AES se deriva con HKDF-SHA256 de `EncryptionKey`.
- **Alta en dos pasos, no una transacción:** People y Occupancy tienen `DbContext` y conexiones separadas. El alta valida todo primero (alias y ficha juntos), guarda la persona y el vínculo, y después el sujeto; si el sujeto no se puede guardar, borra el vínculo. Los índices únicos (`key_hash` y sitio + persona) resuelven las carreras con 409.
- **Contratos sin dependencias entre sí:** `Occupancy.Contracts` no puede referenciar `People.Contracts`, así que tiene sus propios `SubjectPersonInput` y `SubjectPersonDto` con los mismos campos, y el servicio de Occupancy los traduce. `ISubjectDirectory` devuelve ahora una `SubjectReference` (id y sitio): Access solo necesitaba eso.
- **Alias sin datos personales:** guardar "Apellidos, Nombres" como alias por defecto habría puesto datos personales en `occupancy.subject`. El alias queda vacío y la API devuelve `alias` (el texto a mostrar: el alias o "Apellidos, Nombres") y `customAlias` (el alias elegido, o nulo). `PUT /subjects/{id}` cambia solo el alias.
- **Número de documento:** el campo se llama `documentNumber` en la API (y no `number`) para no confundirlo con el número del domicilio.
- **Orden de la lista:** la API corre con globalización invariante, así que el orden por apellidos usa una clave propia (minúsculas, sin tildes, la ñ después de la n). Los sujetos sin ficha van al final.
- **Decisión nueva:** es D-36; D-35 ya existía (certificados de dispositivos).
- **Revisión en el navegador:** se hizo con el administrador (completar la ficha de un sujeto viejo, la misma persona en otro sitio con la ficha reutilizada y una corrección vista desde el otro sitio). Lo del guardia (solo resumen) quedó cubierto por las pruebas de la API y de la SPA, sin iniciar sesión como guardia en el navegador.

## Open Questions

Ninguna para implementar. La validación legal del padrón compartido queda en el checklist de `docs/06`.
