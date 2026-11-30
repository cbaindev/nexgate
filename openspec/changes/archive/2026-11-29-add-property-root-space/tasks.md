# Tasks

## 1. Contratos y dominio

- [x] 1.1 `ISiteLifecycle` e `ISiteUsage` en `Tenancy.Contracts`, código `site_not_empty`, y `space_root_managed` en `Spaces.Contracts`; verificar con `dotnet build` y las pruebas de arquitectura (sin referencias nuevas entre módulos fuera de `Contracts`)
- [x] 1.2 `Space.CreateRoot` y reglas de la raíz en el dominio: no se renombra ni cambia de tipo, solo la marca de área común; verificar con pruebas unitarias del dominio

## 2. Spaces

- [x] 2.1 Implementación de `ISiteLifecycle` en Spaces: crear, renombrar y eliminar la raíz; verificar con pruebas de servicio
- [x] 2.2 Crear un espacio exige padre (400 en `parentId`), renombrar la raíz responde 400 en `name` y eliminarla 409 `space_root_managed`; actualizar las pruebas de la API que creaban raíces a mano para que usen la raíz automática; verificar con los escenarios de `Space creation`, `Space modification` y `Space deletion`
- [x] 2.3 `ISiteUsage` de Spaces (espacios aparte de la raíz y puertas)

## 3. Tenancy

- [x] 3.1 El alta llama a `SiteCreatedAsync` y compensa si falla; el cambio de nombre llama a `SiteRenamedAsync` y revierte si no se guarda; verificar con pruebas de `New site has its root space`, `Renaming a site renames its root space` y `Rename rejected keeps the root name`, y una prueba con un gancho que falla
- [x] 3.2 Caso de uso y `DELETE /api/v1/sites/{id}` con permiso de alcance de organización, verificación con todos los `ISiteUsage`, 409 con el mensaje armado y eliminación de la raíz; verificar con los escenarios de `Site deletion`

## 4. Uso por módulo

- [x] 4.1 `ISiteUsage` en Occupancy (personas), Access (horarios, credenciales y permisos), Devices (dispositivos), Events (eventos) e Identity (roles e invitaciones pendientes con alcance en la propiedad o en sus espacios); verificar con una prueba por módulo que impide eliminar la propiedad (Events sin prueba propia: no hay cómo generar un evento sin un dispositivo, que ya bloquea por sí solo)
- [x] 4.2 Regenerar el contrato con `NEXGATE_UPDATE_OPENAPI=1` y revisar el diff: operación nueva, descripciones y códigos nuevos (`parentId` sigue opcional en el esquema, ver design decisión 3)

## 5. Reparación

- [x] 5.1 Paso de reparación de raíces en `migrate`, por organización y con log solo de cantidades; verificar con los escenarios de `Root space repair for existing sites` y una prueba de que el log no tiene nombres
- [x] 5.2 Correr `migrate` en la base local y comprobar que cada propiedad tiene su raíz con su nombre

## 6. SPA

- [x] 6.1 `npm run api:generate` y API simulada: alta con raíz, cambio de nombre que la renombra, eliminación con 409 y reglas de la raíz
- [x] 6.2 Espacios: sin acción ni estado vacío para crear la raíz, raíz con el nombre deshabilitado y sin eliminar, y estado de propiedad sin raíz; verificar con los escenarios de `Space tree screen`
- [x] 6.3 Propiedades: eliminar con confirmación, mensaje del 409 en el diálogo y acción solo con alcance de organización; verificar con los escenarios de `Sites screen`
- [x] 6.4 Recorrer en el navegador: crear una propiedad, ver su raíz, agregar un edificio, intentar eliminarla (409), vaciarla y eliminarla

## 7. Documentación y verificación

- [x] 7.1 `docs/02` (la raíz la crea la propiedad), README de la SPA y plan (7h)
- [x] 7.2 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate add-property-root-space --strict` en verde
