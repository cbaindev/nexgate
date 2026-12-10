# nexgate-web

SPA progresiva (PWA) de Nexgate (D-29): una sola aplicación web, instalable, con vistas según los permisos del usuario (D-05), que consume solo la API REST a través de tipos generados del contrato (D-34). Diseño en `openspec/specs/admin-shell` y en el cambio `add-admin-panel-shell`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias (versiones fijas, `package-lock.json` versionado) |
| `npm run dev` | Servidor de desarrollo en `http://localhost:5173`, con proxy de `/api` hacia la API (`NEXGATE_API`, por defecto `http://localhost:5095`) |
| `npm run check` | Verificación completa: tipos de la API al día, TypeScript, lint, pruebas, build y PWA |
| `npm run api:generate` | Regenera `src/api/schema.d.ts` desde `api/nexgate-v1.openapi.json` |
| `npm test` | Pruebas (Vitest, Testing Library y una API simulada con MSW) |
| `npm run build` y `npm run preview` | Build de producción y servidor local del build (con el service worker) |
| `npm run icons` | Regenera el isotipo y los íconos de la PWA desde `scripts/icons.mjs` |

## Cómo está armada

- **Cliente de la API** (`src/api`):
  - `schema.d.ts` se genera del contrato con openapi-typescript y no se edita a mano; `npm run api:check` falla si no coincide con el contrato.
  - `client.ts` expone `api` (operaciones de negocio con el token, que ante un 401 renueva y reintenta una vez) y `authApi` (autenticación, con la cookie).
- **Sesión** (`src/session/session.ts`):
  - El token de acceso vive solo en memoria.
  - El de renovación viaja en la cookie `nexgate_refresh`: `HttpOnly`, `SameSite=Strict`, acotada a `/api/v1/auth`. JavaScript nunca la lee.
  - Al cargar, la sesión se restaura renovando con esa cookie. La renovación se programa un minuto antes del vencimiento.
  - Las renovaciones van de a una, también entre pestañas (Web Locks): el servidor revoca la sesión si ve dos veces el mismo token de renovación.
  - Cambiar de organización es renovar con `organizationId` y vacía toda la caché de datos.
- **Navegación** (`src/app/sections.ts`): una tabla única de secciones con el permiso que exige cada una. De ahí salen el menú lateral, el menú inferior en celular y las rutas. Una sección sin permiso muestra "sin permiso" sin pedir datos. Es solo presentación: el servidor verifica cada operación.
- **Pantallas** en `src/features/<sección>`, con sus consultas de TanStack Query. Las claves empiezan por `['org', organizationId]`; las de una propiedad, por `['org', organizationId, 'sites', siteId]`, así invalidar la propiedad refresca todo lo suyo.
- **Raíz del árbol** (cambio `add-property-root-space`, D-38): la raíz nace, se renombra y se elimina con la propiedad. Espacios no ofrece crearla, renombrarla ni eliminarla (de la raíz solo cambia el área común), y Propiedades ofrece eliminar una propiedad vacía con confirmación.
- **Espacios y puertas en un árbol** (cambio `unify-access-points-in-space-tree`, D-48; `src/features/spaces`):
  - La sección "Espacios" muestra un solo árbol: cada puerta cuelga del espacio al que da acceso (`SpaceTreeView`), y el filtro encuentra espacios y puertas.
  - Se elige un espacio con `?espacio=` o una puerta con `?puerta=` (`AccessPointDetail`, con editar, eliminar y probar el acceso). La pestaña de puertas ya no existe: `?vista=puertas` se quita de la dirección.
  - "Agregar adentro" (`AddInsideForm`) ofrece en un solo selector agrupado los tipos de espacio y de puerta; con un tipo de puerta carga una que da acceso a ese espacio (`AccessPointForm`). Por dentro la puerta sigue siendo un punto de acceso: la API no cambia.
- **Categorías del árbol** (cambio `categorize-space-tree-order`, D-50, reemplaza el peso individual de D-49): entre hermanos, espacios y puertas se ordenan juntos por el peso de su categoría, después por la posición y por nombre (`compareByWeight`). Las categorías son de la organización y se gestionan en "Categorías del árbol" (`CategoriesPage`, solo con `spaces.manage` de organización). Los formularios tienen el selector "Categoría en el árbol" y, en "Avanzado", la posición (`CategoryField`); en el alta la categoría sigue al tipo (`defaultCategoryKeys`, la misma tabla que `SpaceCategoryDefaults.KeyOf` de la API) hasta que el usuario elige otra; la raíz no lo muestra. "Estacionamiento" (`car_park`) y "Cochera" (`parking`) son tipos distintos.
- **Borrar un espacio con su contenido** (cambio `cascade-space-deletion`, D-52): al eliminar un espacio, `SpacesPage` pide la vista previa (`GET /spaces/{id}/deletion-preview`). Si responde y el espacio no está vacío (`isEmptyDeletion`), `SpaceDeletionDialog` advierte las cantidades y habilita "Eliminar todo" al escribir el nombre (`DELETE ?withContents=true`); con 403 (sin el rol administrador de la organización o la propiedad) o un espacio vacío queda la confirmación simple de siempre.
- **Registro de operaciones y log de sistema** (cambio `add-system-and-audit-logs`, D-53): `src/features/audit`.
  - "Registro de operaciones" (`OperationsPage`, `/registro-de-operaciones`) se ofrece a todo integrante. Con `audit.read` de organización lista las de todos, con filtro por usuario y la retención (editable con `audit.manage`); sin él se titula "Tus operaciones". El detalle de una entrada muestra cada campo antes y después; de un campo personal, solo el nombre.
  - "Log de sistema" (`SystemLogPage`) es la pantalla de la sección Plataforma, solo para operadores: filtra por nivel, período y código de referencia, y el detalle muestra la excepción.
- **Navegación por propiedad** (cambio `add-property-navigation`, D-39):
  - Dos tablas en `src/app/sections.ts`:
    - `sections`, de la organización: inicio, propiedades, miembros, categorías del árbol, registro de operaciones y plataforma;
    - `propertySections`, de cada propiedad: espacios, ocupaciones, reservas, permisos, dispositivos y eventos, en `/propiedades/{id}/<sección>`. Una sección que cambió de nombre declara `renamedFrom` y su dirección vieja redirige (D-45).
  - `allowsInSite` decide si una sección de la propiedad se ve. Ocupaciones, reservas, permisos, dispositivos y eventos exigen el permiso sobre la propiedad entera; espacios acepta también un alcance de espacio. La misma regla arma la barra, la entrada a `/propiedades/{id}` y la página "sin permiso".
  - `src/components/property` tiene:
    - `PropertyLayout`, que resuelve la propiedad de la ruta (o muestra "no disponible" sin pedir datos);
    - `useCurrentSite()`, para las pantallas;
    - `useRouteSite()`, para el marco;
    - `useSites()`, que es la misma consulta de la lista.
  - Dentro de una propiedad, la barra lateral muestra:
    - su bloque, con el nombre, el tipo, el selector (que lleva a la misma sección de otra propiedad) y "Todas las propiedades";
    - sus secciones y, abajo, las de la organización.
  - En el celular, el menú inferior muestra "Propiedades" y las secciones, y el selector va en el encabezado.
  - Lo que se elige dentro de una sección sigue en la consulta: `?espacio=`, `?vista=`, `?sujeto=`, `?dispositivo=` y los filtros de eventos.
  - Las direcciones viejas (`/espacios?propiedad=X`) redirigen.
- **Hora de la propiedad** (`src/lib/zoned-time.ts`): las fechas y horas se cargan y se muestran en la zona horaria de la propiedad, no en la del navegador (`toSiteInstant`, `toSiteLocal` y `formatSiteDateTime`, solo con `Intl`). Las pruebas corren con `TZ=Asia/Tokyo` para que nada dependa de la zona del proceso.
- **Ocupaciones** (cambios `add-occupancy-model` y `define-occupancies-in-spaces`, D-42, D-45 y D-47; `src/features/groups`):
  - Se cargan en el detalle del espacio (`SpaceOccupancies`), para espacios que no son comunes ni la raíz y con `access.read` sobre la propiedad entera. No hay sección propia en el menú.
  - Cada ocupación se muestra por sus espacios y su titular (`groupLabel` en `model.ts`), en el espacio, las reservas y la ficha de la persona.
  - Desde el espacio se agrega una nueva (titular con `PersonPicker`) o una existente, se quita del espacio (avisa si es el último, que la elimina) y se gestiona en un panel lateral (`OccupancyPanel`, con `?ocupacion=` en la dirección): integrantes, titular, espacios, delegaciones y permisos de toda la ocupación.
  - Las direcciones viejas (`ocupaciones?ocupacion=` y `grupos?grupo=`) llevan al primer espacio de la ocupación con el panel abierto (`OldOccupancyAddress`).
  - La ficha de la persona lista sus ocupaciones con el rol y enlaza a su espacio.
- **Reservas** (cambio `add-common-space-reservations`, D-43 y D-44; `src/features/reservations`):
  - Es una sección de la propiedad en `/propiedades/{id}/reservas`, visible con `access.read` sobre la propiedad entera.
  - Muestra la agenda de los próximos 30 días por día, con filtro por espacio. Con `access.manage` se pide una reserva para una persona, buscada por nombre o documento (`refine-reservation-requests`, D-46), se aprueba, se rechaza con motivo, se cancela y se suman o quitan autorizados.
  - En el detalle de un espacio común se configura si requiere reserva, a quién da acceso y sus reglas de tiempo (horas o días, máximo y horario). `src/features/reservations/slots.ts` calcula las horas válidas y el fin como lo hace la API.
- **Métodos de ingreso** (cambio `add-entry-methods`, D-40):
  - En la interfaz, las credenciales se llaman "métodos de ingreso".
  - El documento es automático: sale de la ficha, va primero en la lista y solo se puede suspender o habilitar. Se muestra abreviado ("DNI ···456") solo con `people.read`.
  - El alta manual ofrece tarjeta, llavero y PIN.
  - La prueba de acceso elige el método: tarjeta, llavero, PIN, documento escaneado o documento tipeado. El tipeado pide el PIN, que no queda en la dirección ni en el navegador.
- **Valor de las credenciales**: se escribe una sola vez, vive solo en el estado del formulario y se descarta al guardar. Nunca va a la dirección, al navegador, a una clave de consulta ni a la consola. Lo mismo vale para el valor de la prueba de acceso.
- **Ficha de la persona** (cambio `add-people-registry`, `src/features/access/PersonForm.tsx` y `person.ts`):
  - Un solo formulario en cuatro secciones (documento, persona, contacto y domicilio) para el alta, para completar la ficha de un sujeto viejo y para corregirla. Valida con las mismas reglas que la API.
  - Los países salen de `src/lib/country-codes.ts` (la misma lista ISO que la API) con el nombre en español de `Intl.DisplayNames`.
  - Al salir del número de documento busca a la persona en el padrón (`people/lookup`) y, si existe, completa el formulario.
  - La ficha completa se pide solo con `people.read` y vive en la caché en memoria sin conservarse (`gcTime: 0`). Como el valor de las credenciales, nunca va a la dirección, al navegador ni a la consola.
  - La lista, los eventos y los encabezados muestran "Apellidos, Nombres" (`subjectName`); un sujeto sin ficha se muestra por su alias.
- **Código de reclamo de un dispositivo** (`src/features/devices/ClaimCodeDialog.tsx`):
  - Se muestra una sola vez, en texto y en QR (`src/components/ui/qr-code.tsx`, con `uqr`), y se descarta al cerrar el diálogo.
  - Nunca va a la caché de consultas, a la dirección ni al navegador.
- **Miembros** (cambio `add-members-screen`, D-03 y D-05; `src/features/members`):
  - Sección de la organización en `/miembros`, visible con `members.read`. Invitar, asignar y revocar roles y dar de baja exigen `members.manage` con alcance de organización.
  - El alcance de cada rol se dice en palabras con las propiedades y sus árboles de espacios (`useScopeDirectory`); un rol de espacio no trae la propiedad, se busca en los árboles.
  - El enlace de la invitación (`/invitacion#token=…`) se muestra una sola vez en `InvitationLinkDialog`, como el código de reclamo: no va a la caché, a la dirección ni al navegador. Mientras no haya correos, quien invita lo comparte.
- **Aceptar una invitación** (`src/features/invitations`): página pública fuera de la barrera de sesión. Lee el token del fragmento, que no viaja al servidor, y lo quita de la dirección. Sin cuenta, se elige la contraseña; con cuenta, se inicia sesión ahí mismo y se acepta, y se entra a la organización nueva.
- **Eventos**:
  - La lista se actualiza sola cada 15 s mientras la pestaña está visible, el rango no tiene fin y no está en pausa.
  - La actualización pide solo la primera página, en una consulta aparte, y suma arriba lo nuevo.
  - Los filtros van en la dirección (`?puerta=`, `?persona=`, `?desde=` y `?hasta=`).
- **Carga por sección**: espacios, reservas, permisos, dispositivos, eventos, miembros y la aceptación de invitaciones se cargan con `lazy` al abrirlos, así el inicio no crece con cada pantalla. El service worker igual precarga todos los fragmentos.
- **Permisos con alcance:**
  - `hasPermissionOnSite` y `hasPermissionOnSpace` en `session.ts` deciden qué acciones se muestran.
  - Un permiso con alcance de un espacio alcanza a ese espacio y a todo lo que tiene adentro; las puertas se manejan con permiso sobre el espacio al que dan.
  - Es solo presentación: el servidor verifica cada operación.
- **Sistema de diseño** (cambio `refine-admin-panel-design`):
  - **Colores:** tokens en `src/index.css` (`--primary`, `--muted`, `--success`, `--sidebar`, …) para claro y oscuro. Las pantallas usan las clases de los tokens (`bg-primary`, `text-muted-foreground`), nunca la paleta de Tailwind directa (`indigo-600`). `src/test/contrast.test.ts` verifica el contraste WCAG AA de los pares de tokens: si cambiás un color, corré las pruebas.
  - **Tipografía:** Inter variable (`@fontsource-variable/inter`), servida desde el build. El service worker precarga los subconjuntos latinos.
  - **Componentes** de shadcn/ui adaptados en `src/components/ui`:
    - `button` (con `loading`), `card`, `alert` (con variantes y su ícono), `form`, `badge` y `dropdown-menu`.
    - `sheet` (panel lateral para formularios), `skeleton`, `avatar` (iniciales), `empty-state` (con ilustración), `page-header` y `separator`.
    - `tabs`, `table` y `confirm-dialog`, la confirmación de lo que no se puede deshacer, que deja el mensaje del servidor en el diálogo si rechaza.
    - Un componente nuevo se copia de shadcn/ui y se adapta a los tokens.
  - **Muestra:** `http://localhost:5173/_design`, solo en desarrollo: la paleta y los componentes en el tema activo. El build de producción no la incluye (`scripts/check-pwa.mjs` lo verifica).
  - **Movimiento:** animaciones con `@keyframes` propias (`animate-enter`, `animate-sheet-in`, `animate-rise`, …). Con `prefers-reduced-motion` se anulan todas.
  - **Logo:** el isotipo y los íconos de la PWA salen de `scripts/icons.mjs` (`npm run icons`). Los archivos generados se versionan.
- **Tema** (`src/theme/theme.ts`):
  - Claro, oscuro o del sistema (por defecto), elegido desde el menú de la cuenta o desde el botón de las pantallas sin sesión.
  - La preferencia se guarda con la clave `nexgate.theme`. Es lo único que la aplicación guarda en el navegador, y por eso es el único archivo con excepción a la regla del lint.
  - `public/theme-init.js`, bloqueante en el `<head>`, aplica la clase `dark` antes del primer pintado, sin destello. Es un archivo y no un script en línea, así una CSP no necesita `unsafe-inline`.
- **Textos** en `src/i18n/es.json`: ninguna pantalla escribe textos sueltos, y una prueba falla si falta una clave.
- **PWA** (vite-plugin-pwa):
  - El service worker precarga solo los archivos del build, sin reglas de caché para `/api`. `scripts/check-pwa.mjs` lo verifica sobre el build.
  - Sin red, la aplicación abre y avisa que no hay conexión.

## Reglas

- Nada de `localStorage`, `sessionStorage` ni `document.cookie` para datos de sesión (lo impide el lint). La única excepción es la preferencia de tema, en `src/theme/theme.ts`.
- La SPA y la API se sirven en el **mismo origen** (la cookie no viaja con CORS). En producción, el servidor estático o el proxy inverso enruta `/api` hacia la API.
- Una pantalla nueva:
  - Se agrega a `sections.ts` con su grupo y su descripción, y se registra en `App.tsx`.
  - Empieza con `PageHeader`, muestra esqueletos al cargar y un `EmptyState` sin datos, y sus formularios van en un `Sheet`.
  - Si trabaja dentro de una propiedad, usa `useSelectedSite`, `SitePicker` y `SiteGate`.
  - Eliminar pasa por `ConfirmDialog` (o, para lo que borra contenido, por una advertencia con confirmación por nombre como `SpaceDeletionDialog`).
  - Sus textos van a `es.json` y sus pruebas usan la API simulada de `src/test/fakeApi.ts`.
