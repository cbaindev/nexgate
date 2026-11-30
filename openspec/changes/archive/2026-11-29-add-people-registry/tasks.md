# Tasks

## 1. Dominio y datos

- [x] 1.1 `Nexgate.Domain.People`: ficha, normalización del documento por tipo y validación de cada campo, con la lista ISO de países en `People.Contracts` (ver "Ajustes al implementar" del design); verificar con pruebas unitarias de normalización y de cada escenario de `Invalid record` y `Document types`
- [x] 1.2 Cifrado AES-256-GCM con versión de clave y dato asociado, HMAC de la clave de búsqueda y `PeopleOptions` validadas al inicio; verificar con pruebas de ida y vuelta, de manipulación del cifrado y de que la API no arranca sin claves
- [x] 1.3 `Nexgate.Data.People` con el schema `people` (`person`, `subject_link` con RLS y `audit`) y su migración; verificar con pruebas de aislamiento del vínculo y de `Data at rest`

## 2. Servicio y permisos

- [x] 2.1 `IPersonRegistry` (alta o actualización por clave, vínculo, búsqueda, lectura, corrección y resúmenes) con auditoría; verificar con pruebas de `Unique document key`, `Person details and correction` y `Audit of personal data`
- [x] 2.2 Occupancy vincula el sujeto a la persona en la misma transacción, alias por defecto, 409 por persona repetida en el sitio y ficha incompleta para los viejos; verificar con pruebas de los escenarios modificados de `subjects`
- [x] 2.3 Permisos `people.read` y `people.manage` en Identity para el administrador; verificar con la prueba de `Permissions by role` y la de la consulta de permisos
- [x] 2.4 Prueba de arquitectura: solo People usa sus proyectos de datos y de servicio; verificar que falla con una referencia agregada a propósito y pasa sin ella

## 3. API y contrato

- [x] 3.1 Alta y listado de sujetos con ficha y resumen, `GET` y `PUT /subjects/{id}/person` y `POST /people/lookup` con límite de 20 por minuto; verificar con pruebas de API de todos los escenarios de `person-registry` y `subjects`
- [x] 3.2 Sin datos personales en logs y trazas; verificar con la prueba de `Logs of a registration`, que captura los logs de un alta, una búsqueda, una lectura y una corrección
- [x] 3.3 Regenerar `api/nexgate-v1.openapi.json` y los tipos de la SPA; verificar con `dotnet test` y `npm run api:check`

## 4. SPA

- [x] 4.1 Formulario de persona en secciones con países por `Intl.DisplayNames`, validación junto a cada campo y búsqueda por documento que completa la ficha existente; verificar con pruebas de `Full person record` y `Existing person`
- [x] 4.2 Lista con "Apellidos, Nombres" y documento y filtro por nombre o documento, detalle con la ficha según el permiso, corrección, y "Completar ficha" para los sujetos viejos; verificar con pruebas de `List subjects`, `Record by permission`, `Incomplete record` y `Read-only users`
- [x] 4.3 Eventos con el nombre de la persona, y la API simulada con el padrón; verificar con las pruebas de eventos y con que la ficha no queda en la dirección ni en el almacenamiento

## 5. Documentación y verificación

- [x] 5.1 `docs/01` (D-21, D-22, D-24, D-25 y D-36), `docs/02` (People), `docs/06` (roles, riesgos y checklist) y `docs/08` (cambio 8 adelantado), y README de la SPA; verificar releyendo contra los specs
- [x] 5.2 Revisión en el navegador con la API real: un sujeto viejo con ficha incompleta que se completa, la misma persona en otro sitio (ficha reutilizada por la búsqueda) y una corrección vista desde el otro sitio, en escritorio y en celular. El guardia con solo el resumen quedó verificado por las pruebas de la API y de la SPA, no en el navegador
- [x] 5.3 Verificación final: `dotnet build` y `dotnet test` en verde, `npm run check` en verde y `openspec validate --strict`
