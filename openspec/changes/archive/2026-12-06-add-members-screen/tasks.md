# Tasks

## 1. Base

- [x] 1.1 API simulada con miembros, invitaciones (con token), aceptación (200, 401 con cuenta existente, 400), asignación y revocación de roles y baja con 409 `last_administrator`; verificar con las pruebas existentes en verde

## 2. Miembros

- [x] 2.1 Sección `/miembros` construida, lista con buscador por correo y detalle con roles y su alcance en palabras (organización, propiedad, espacio con camino) y vigencia; verificar con pruebas de `List members`, `Space scope in words`, `Filter by email`, `Another organization` y `Without permission to manage`
- [x] 2.2 Invitar con rol y alcance, diálogo con el enlace (`/invitacion#token=…`), copiar y vencimiento, descartado al cerrar; verificar con pruebas de los escenarios de `Member invitations`
- [x] 2.3 Asignar rol con vigencia, revocar con confirmación y dar de baja con confirmación, con el mensaje del último administrador; verificar con pruebas de `Member roles and removal`

## 3. Aceptación

- [x] 3.1 Página pública `/invitacion`: lee el token del fragmento y lo quita de la dirección; cuenta nueva con contraseña dos veces; cuenta existente con inicio de sesión y aceptación con sesión; mensaje único de enlace inválido; verificar con pruebas de `Invitation acceptance page`

## 4. Verificación y documentación

- [x] 4.1 Recorrer en el navegador con la API real: invitar a un guardia de una propiedad, abrir el enlace sin sesión, crear la cuenta, iniciar sesión y ver solo esa propiedad; asignar y revocar un rol; intentar dar de baja al último administrador
- [x] 4.2 README de la SPA (invitaciones) y `docs/08` (7f)
- [x] 4.3 `npm run check`, `dotnet build`, `dotnet test` y `openspec validate add-members-screen --strict` en verde
