# 01 Decisiones

Registro de decisiones tomadas durante la fase de definición (2026-11-06). Cada decisión tiene un ID para referenciarla desde el código y los demás documentos.

## Decisiones tomadas

### Alcance y estructura

| ID | Decisión |
|---|---|
| D-01 | Primer alcance: edificios de Córdoba. El modelo es genérico para countries, barrios cerrados, empresas y casas. |
| D-02 | Dos niveles de multitenancy: **Organización** (cuenta que contrata y es el límite de aislamiento y facturación) → **Sitio** (edificio, country, empresa o casa). En la interfaz y la documentación se llama **Propiedad** (D-37). |
| D-03 | Los roles se asignan por **alcance**: Usuario + Rol + Alcance (organización, propiedad o espacio). |
| D-04 | Un usuario puede tener membresía en varias organizaciones (selector de organización al ingresar). La delegación entre organizaciones queda para después. |
| D-05 | Una sola aplicación y un solo panel con vistas según rol: administrador, guardia, residente o empleado. |

### Personas, unidades y espacios

| ID | Decisión |
|---|---|
| D-06 | Tres conceptos separados: **Persona** (identidad), **Unidad** (familia, empresa, lote; en la interfaz se llama **Ocupación**, D-45) y **Espacio** (nodo del árbol físico). Se relacionan con **Membresía** (Persona↔Unidad) y **Ocupación** (Unidad↔Espacio; en la interfaz, "espacio ocupado", D-45), ambas con rol y vigencia. |
| D-07 | Los residentes y empleados los da de alta el **administrador**. Los invitados los da de alta el **owner** del espacio. |
| D-08 | Una persona puede ser owner de más de un espacio y puede invitar a cada uno por separado. |
| D-09 | Los espacios comunes son espacios como cualquier otro: tienen owners que pueden invitar. Sin cupo por ahora (el campo queda previsto). Algunos requieren reserva (D-43). |

### Alquiler y propietarios

| ID | Decisión |
|---|---|
| D-10 | Con el espacio alquilado, el que invita es el **inquilino**. |
| D-11 | El propietario conserva acceso a la propiedad según una **plantilla de acceso por rol de ocupación**, configurable por propiedad con un valor por defecto: acceso a la propiedad y zonas comunes, sin la puerta de la unidad y sin derecho a invitar mientras haya inquilino activo. |
| D-12 | Si el propietario necesita entrar a la unidad alquilada, pide un acceso temporal que el inquilino aprueba desde la app. |

### Permisos, invitados y presencia

| ID | Decisión |
|---|---|
| D-13 | Todo permiso es un **Otorgamiento**: Sujeto → Destino → Horario → Vigencia → Origen. Un solo motor de evaluación. Gana siempre la denegación. |
| D-14 | Tipos de invitación: **nominal**, **recurrente** (empleada doméstica, con días y horarios), **temporal** (QR anónimo) y **temporal de guardia**. |
| D-15 | Al invitar, el owner elige solo destino y horario. Las puertas del camino se derivan automáticamente. |
| D-16 | Visita sin aviso: si hay guardia, este crea un acceso temporal y avisa al owner. Si no hay guardia, el owner crea un permiso temporal desde la app (QR de un solo uso sin documento). |
| D-17 | Control de presencia solo en zonas con lector de entrada y de salida. Modo suave por defecto, modo duro opcional por zona. El estado de presencia caduca solo. Sin conexión, se degrada a suave. |
| D-18 | Si un invitado no salió al vencer su permiso, **no se alerta al guardia**: se genera una **Novedad** en el módulo de administración, con estado y trazabilidad. |
| D-19 | La morosidad puede restringir el acceso a **espacios comunes** (opción por zona). Nunca restringe la puerta de la unidad ni el acceso principal a la propiedad. En V1 el estado lo carga el administrador a mano. |
| D-20 | La facturación se define más adelante. |

### Privacidad

| ID | Decisión |
|---|---|
| D-21 | **Padrón único** de personas por documento o pasaporte para toda la plataforma. La clave es tipo de documento + país emisor + número, con hash HMAC para búsqueda. Guarda la **ficha completa** de cada persona (D-36), cifrada. |
| D-22 | ~~Cada tenant ve solo Sujetos locales y la relación con el padrón es opaca, sin consultas ni datos devueltos.~~ **Reemplazada por D-36** (23/11/2026): las organizaciones que tienen un sujeto vinculado a una persona ven y corrigen su ficha, y quien gestiona personas puede buscarla por documento. No hay anti-enumeración: la búsqueda está limitada por usuario y auditada, y nunca dice en qué otras organizaciones está la persona. |
| D-23 | Cada owner tiene su **libreta de contactos frecuentes** (alias, teléfono, plantilla de horarios). |
| D-24 | ~~El administrador no ve los datos personales de los invitados.~~ **Reemplazada por D-36** (23/11/2026): el administrador ve la ficha completa de todas las personas de sus propiedades, también invitados. El guardia ve solo nombre y documento. |
| D-25 | ~~Los invitados temporales son anónimos y no entran al padrón.~~ **Modificada por D-36** (23/11/2026): todos se registran con su ficha, también invitados y entregas. Sigue pendiente cómo cargar menores o personas sin documento. |
| D-26 | Retención configurable por organización, con un valor por defecto corto para invitados y anonimización automática. |

### Tecnología

| ID | Decisión |
|---|---|
| D-27 | Backend **.NET** como **monolito modular** con un esquema de PostgreSQL por módulo, una sola base de datos y comunicación entre módulos por contratos y eventos (outbox). |
| D-28 | Base de datos única **PostgreSQL** con Row-Level Security por tenant. |
| D-29 | Frontend **React + TypeScript**: toda la aplicación web es una sola **SPA progresiva (PWA)**, instalable, con vistas según rol (D-05), que consume la API REST. El backend no genera HTML: solo expone la API REST con controllers (D-33). |
| D-30 | Dispositivos **ESP32** con firmware propio. ESPHome solo para prototipos. Comunicación MQTT sobre TLS. (En `add-device-sync-protocol` el prototipo sincroniza por **HTTPS con sondeo**: reclamo, política, latido y eventos. MQTT llega después para avisos inmediatos y comandos; la descarga de la política sigue siendo por HTTPS.) |
| D-31 | Retrofit: aceptar los controles RF 433 MHz existentes para migrar gradualmente, empujando después a credenciales seguras (BLE, NFC, QR dinámico). |
| D-32 | Estructura de la solución en **capas numeradas al estilo SMT** (`01.Client`, `02.Api`, `03.Service`, `04.Data`, `05.Domain`, `06.Common`, `07.Test`) con **un proyecto por módulo dentro de cada capa** (`Nexgate.Service.<Modulo>`, `Nexgate.Service.<Modulo>.Contracts`, `Nexgate.Data.<Modulo>`, `Nexgate.Domain.<Modulo>`). Sentido de dependencias `Api → Service → Data → Domain`, con `Common` para todos; entre módulos, solo por `Contracts`. Mantiene D-27. |
| D-33 | API REST con **controllers** (`[ApiController]`) en `Nexgate.Api.Rest/Controllers/<Modulo>`, versionada por segmento de URL (`api/v{version}`), en lugar de Minimal API. Los controllers solo usan los contratos públicos de los módulos. |
| D-34 | El contrato entre el frontend y el backend es el **documento OpenAPI** de la API, versionado en el repositorio y verificado por las pruebas. El frontend se comunica a través de un cliente o proxy generado desde ese documento. (En `add-openapi-contract` figura como D-32; se renumeró al integrar las ramas en `integrate-modules-into-layers`.) |
| D-35 | Cada dispositivo se identifica con un **certificado de cliente (mTLS)** emitido por una autoridad de certificación propia de Nexgate al reclamarlo con el código de la caja. La clave privada nunca sale del dispositivo; el backend acepta solo el certificado vigente de un dispositivo activo, así revocar o volver a reclamar lo invalida al instante, sin listas de revocación. Las políticas van firmadas con una clave aparte (ECDSA P-256). Se descartó el token secreto por dispositivo. |
| D-36 | **Ficha completa en un padrón global compartido** (pedido del usuario, 23/11/2026). Toda persona que pasa por una puerta se registra con los datos de su documento: tipo (DNI, pasaporte o documento extranjero), país emisor y número; apellidos y nombres por separado; fecha de nacimiento; sexo (F, M o X); nacionalidad; teléfono; correo y domicilio. La ficha es una sola para toda la plataforma: cada organización con un sujeto vinculado la ve y la corrige, y la corrección vale en todas. Se guarda cifrada (AES-256-GCM), cada lectura, búsqueda, alta y corrección se audita, y los datos personales nunca van a logs. El guardia ve solo nombre y documento. Reemplaza D-22 y D-24 y modifica D-25. Requiere revisión legal antes del piloto (ver [06](06-privacidad-y-legal.md)). |
| D-37 | **"Sitio" pasa a llamarse "Propiedad"** en la interfaz y la documentación (pedido del usuario, 29/11/2026): se entiende igual para un edificio, un country, una empresa o una casa. En el código y la API sigue siendo `Site`: en inglés es el término habitual de control de acceso y `Property` choca con las propiedades de C#. |
| D-38 | **El espacio raíz es la propiedad** (pedido del usuario, 29/11/2026): al crear una propiedad se crea sola su raíz, con el mismo nombre; al renombrarla se renombra la raíz y al eliminarla se elimina con ella. Nadie crea, renombra ni elimina la raíz a mano. |
| D-39 | **Navegación centrada en la propiedad** (pedido del usuario, 29/11/2026): se entra a una propiedad desde la lista y adentro están sus secciones (espacios y puertas, accesos —hoy "Permisos", D-45—, dispositivos, eventos). Reemplaza el selector de sitio que pedía cada sección. Lo que es de la organización (propiedades, miembros) queda afuera. |
| D-40 | **Métodos de ingreso** (pedido del usuario, 29/11/2026): las credenciales son un solo concepto con un tipo por método, pensado para cubrir todas las opciones de ingreso: tarjeta o llavero, control RF, PIN, número de documento, QR, celular (BLE), huella y rostro. El número de documento entra primero, ligado al padrón (D-36). Huella y rostro van en un cambio propio: son datos sensibles, necesitan consentimiento expreso, revisión legal y elegir los lectores, y la plantilla biométrica se guarda cifrada, no sale del ámbito de los lectores y nunca va a logs. **Definido en `add-entry-methods`:** el documento es **automático para toda persona con ficha**. Escaneado (PDF417 del DNI o MRZ del pasaporte) abre solo. Tipeado (solo DNI argentino) pide además un PIN de la misma persona; sin él, `pin_required`. Se puede **suspender** por persona, por ejemplo si perdió el documento. La política pasa al formato v2. |
| D-41 | *(El nombre lo reemplaza D-45: ahora "Ocupación".)* **La Unidad de D-06 se llama "Grupo"** en la interfaz y la documentación (pedido del usuario, 30/11/2026). En una vivienda es el grupo familiar y en una oficina, el equipo de la empresa; por eso no se habla de "grupo familiar". También evita confundirla con el tipo de espacio "unidad" (el departamento). En el código sigue siendo `Unit`. |
| D-42 | **Titular y co-titular de un grupo** (pedido del usuario, 30/11/2026). Cada grupo tiene un titular y puede tener un co-titular. **Ver**: solo ellos dos ven los permisos de todo el grupo; los demás integrantes ven solo los suyos, y el administrador ve todo. **Gestionar**: el titular y el co-titular dan, cambian y quitan permisos de los integrantes y sus invitados (por ejemplo, la empleada doméstica) y pueden **delegar** esa gestión en otro integrante, con vigencia y revocable. |
| D-43 | **Espacios comunes con reserva** (pedido del usuario, 30/11/2026). Un espacio común puede requerir reserva; los que no la requieren funcionan como hasta ahora (D-09). Cada espacio con reserva define si la reserva alcanza **solo a los invitados** (los integrantes entran como siempre y solo se autoriza a invitados dentro de una reserva propia) o **a todos** (nadie entra sin reserva). Las autorizaciones que dependen de una reserva valen solo en su horario y caen si se cancela. |
| D-44 | **Las reservas las aprueba el administrador** (pedido del usuario, 30/11/2026). Un grupo pide un turno de un espacio con reserva y queda **pendiente** hasta que el administrador la aprueba o la rechaza; mientras está pendiente no da acceso. La morosidad (D-19) puede impedir pedir reservas en los espacios donde aplica. |
| D-45 | **"Ocupación" y "Permisos"** (pedido del usuario, 01/12/2026). La Unidad de D-06, que D-41 llamaba "Grupo", se llama **"Ocupación"** en la interfaz y la documentación: dice quién ocupa un espacio, en una vivienda o en una oficina. El vínculo de la unidad con un espacio, que D-06 llama "ocupación", pasa a decirse **"espacio ocupado"**, para que no haya dos cosas con el mismo nombre. La sección "Accesos" se llama **"Permisos"**. En el código siguen `Unit`, `Occupancy` y `Access`. Se aplica en `rename-occupancy-and-permissions`. |
| D-46 | **Reservas por persona y con reglas de tiempo del espacio** (pedido del usuario, 01/12/2026). La reserva se pide para una **persona** del padrón de la propiedad, buscada por nombre o documento; la ocupación (D-45) sale de ella y, si integra varias, se elige entre las suyas; sin ninguna, no puede reservar. Cada espacio con reserva define **unidad** (horas o días), **máximo** y, por horas, **horario habilitado**, que puede pasar la medianoche (el SUM, por horas, hasta 8, de 10 a 2). Se elige el día, la hora de inicio y la cantidad, y el sistema calcula el fin en la hora de la propiedad. Se define en `refine-reservation-requests`. |
| D-47 | **Las ocupaciones se definen en el espacio** (pedido del usuario, 06/12/2026). Al definir un espacio se cargan sus ocupaciones: se crea una con su titular o se asigna una que ya existe en la propiedad (la cochera de la familia del 5B). Un espacio puede tener varias ocupaciones (propietario e inquilino, D-10 y D-11) y una ocupación puede ocupar varios espacios. La ocupación **no tiene tipo** (hogar u oficina): el tipo ya lo tiene el espacio. Tampoco tiene **nombre**: se la reconoce por sus espacios y su titular ("5B · García, Laura"). Ocupa siempre al menos un espacio y deja de existir al quitarle el último. La sección "Ocupaciones" sale de la navegación: integrantes, titular, delegaciones y permisos se gestionan desde el detalle del espacio. Reemplaza el nombre y el tipo de D-41 y D-45. Se define en `define-occupancies-in-spaces`. |
| D-48 | **Las puertas se ven y se cargan en el árbol de espacios** (pedido del usuario, 09/12/2026). Cada punto de acceso aparece en el árbol de la propiedad debajo del espacio al que da acceso, y desde dónde se entra queda como dato de la puerta. Al agregar algo dentro de un espacio se elige de una sola lista de tipos: los de espacio y los de puerta (puerta, portón, barrera, molinete, ascensor). La pestaña "Puertas" desaparece y la sección se llama "Espacios". Es un cambio de la interfaz: por dentro la puerta sigue siendo un punto de acceso (D-13), y dispositivos, permisos, política y eventos no cambian. Se define en `unify-access-points-in-space-tree`. |
| D-49 | **Peso de cada elemento del árbol** (pedido del usuario, 09/12/2026). Cada espacio y cada puerta tiene un peso que lo ordena entre sus hermanos: primero el de menor peso y, a igual peso, por nombre; espacios y puertas se ordenan juntos y los hijos siguen dentro de su padre. La raíz de la propiedad pesa siempre 0; el resto, de 1 a 99, editable al crear o modificar. Sin indicarlo, toma el peso fijo de su tipo: puerta, portón, barrera y molinete 1; ascensor 2; edificio y lote 3; piso y cochera 4; unidad y área común 5; zona 6. Cambiar el tipo no cambia el peso. Los pesos por omisión no se configuran por organización, y el peso solo ordena: no restringe qué tipo va dentro de cuál. Se define en `order-space-tree-by-weight`. |

## Preguntas abiertas

| ID | Pregunta | Propuesta |
|---|---|---|
| Q-01 | ¿Retención exacta de eventos e invitados? | Configurable por organización. Defaults a definir con el abogado. |
| Q-02 | ¿Modelo de cobro (por puerta, unidad o propiedad)? | Diferido. Contar entidades desde el día uno para poder decidir con datos. |
| Q-03 | ¿Forma jurídica del producto (SAS) y responsable del padrón? | Definir antes del piloto. |
| Q-04 | ¿Idioma del código? | **Resuelta** (aplicada en `add-solution-foundation`): identificadores y código en inglés, interfaz y documentación en español, i18n desde el inicio. |
| Q-05 | ¿Edificio piloto y cantidad de puertas? | Conseguir uno cercano para validar hardware y flujos. |
| Q-06 | ¿Hardware: fabricar placa propia o módulos comerciales? | Prototipo con módulos, placa propia después del piloto. |
| Q-07 | ¿Integración con administración de consorcios para morosidad? | Fuera del MVP; carga manual primero. |
