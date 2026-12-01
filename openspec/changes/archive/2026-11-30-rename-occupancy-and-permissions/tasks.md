# Tasks

## 1. SPA

- [x] 1.1 Textos de `es.json` de "grupo" a "ocupación" con su género y número, "espacios ocupados" para el vínculo y "Permisos" para la sección de accesos; verificar con la regla nueva de la prueba del catálogo y con las pruebas existentes actualizadas
- [x] 1.2 Direcciones `/propiedades/{id}/ocupaciones` y `/propiedades/{id}/permisos`, parámetro `?ocupacion=` y redirección de las viejas conservando la consulta; verificar con pruebas de `Occupancy and permissions naming`
- [x] 1.3 Recorrer en el navegador ocupaciones, permisos, reservas y la ficha de una persona buscando "grupo" o mala concordancia
  - La pestaña de permisos de la ocupación quedó en "Permisos" (con "Permisos de la ocupación" no entraba). Aun así, las cuatro pestañas desbordan unos 60 px en la columna del detalle a 1280 de ancho y se desplazan; ya pasaba antes con "Permisos del grupo" y queda para un ajuste de diseño aparte.

## 2. API

- [x] 2.1 Textos en español de `GroupsController`, `ReservationsController` y sus mensajes de error; regenerar el contrato y `schema.d.ts` y comprobar en el diff que cambian solo textos
- [x] 2.2 Regla nueva en la prueba de textos del contrato que falla ante "grupo"; verificar con `dotnet test`

## 3. Documentación

- [x] 3.1 `docs/01` (D-45, notas en D-06 y D-41), `docs/02`, `docs/03`, `docs/08`, `README.md`, `openspec/config.yaml` y el README de la SPA
  - `README.md` y `openspec/config.yaml` no nombraban grupos (en `config.yaml`, "grupo" es un grupo de tareas). Se actualizó además `docs/05`, que nombraba la sección "Accesos".
- [x] 3.2 Propósitos en español de `openspec/specs/groups` y `openspec/specs/reservations`

## 4. Verificación

- [x] 4.1 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate rename-occupancy-and-permissions --strict` en verde
