# Tasks

## 1. Dominio y datos (Occupancy)

- [x] 1.1 Entidades `Unit`, `Membership`, `Occupancy` y `Delegation` con las reglas de titular único, co-titular único, misma propiedad y delegación solo a integrantes comunes; verificar con pruebas unitarias del dominio
- [x] 1.2 Tablas del esquema `occupancy` con RLS, índices únicos y migración; verificar con las pruebas de aislamiento por organización

## 2. Servicios y API

- [x] 2.1 Servicios y endpoints de grupos, integrantes (incluido pasar la titularidad), ocupaciones y delegaciones con `access.read` y `access.manage` sobre la propiedad entera; verificar con los escenarios de `Groups of a site`, `Members and roles`, `Occupied spaces` y `Delegated management`
- [x] 2.2 Regla de quién gestiona y quién ve todo (`Unit.Managers`, `Unit.FullViewers`, expuesta por `IUnitService.ManagersAsync`) y `GET /groups/{id}/managers`; verificar con `Delegate management`, `Revoke a delegation` y `Delegates do not see the whole group`
- [x] 2.3 `ISiteUsage`, `ISpaceUsage` y `ISubjectUsage` con los grupos; verificar con los escenarios de `Groups keep sites, spaces and subjects in use`

## 3. Acceso por ocupación (Access)

- [x] 3.1 Origen `occupancy` en los otorgamientos, con el grupo en la columna `origin_id` que ya existía (sin migración en Access); rechazo de operaciones manuales sobre ellos (400)
- [x] 3.2 `IGroupAccessListener` en `Occupancy.Contracts`, llamado tras cada cambio de integrantes u ocupaciones con el conjunto completo, e implementación idempotente en Access; verificar con los escenarios de `Grants from occupancy`
- [x] 3.3 `GET /groups/{id}/grants` con los otorgamientos de todos los integrantes (lo arma el controller con los contratos de Occupancy y Access); verificar con `Permissions of the group`
- [x] 3.4 Paso de `migrate` que vuelve a aplicar el gancho a todos los grupos; verificar con una prueba de reparación
- [x] 3.5 Contrato OpenAPI regenerado y revisado

## 4. SPA

- [x] 4.1 `npm run api:generate` y API simulada de grupos
- [x] 4.2 Sección "Grupos" de la propiedad: lista, detalle con integrantes, espacios, delegaciones y permisos del grupo, y acciones según el permiso; verificar con los escenarios de `Groups screen`
- [x] 4.3 Grupos en la ficha de la persona; verificar con `Groups of a person`
- [x] 4.4 Recorrer en el navegador: crear un grupo, ocupar un departamento y ver el permiso de ocupación en los permisos del grupo; sumar integrantes, delegar y pasar la titularidad quedan cubiertos por las pruebas de la API y de la SPA

## 5. Documentación y verificación

- [x] 5.1 `docs/02` (grupos, delegación y permisos de ocupación) y plan (9 y 9b)
- [x] 5.2 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate add-occupancy-model --strict` en verde
