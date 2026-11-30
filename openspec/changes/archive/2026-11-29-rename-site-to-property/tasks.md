# Tasks

## 1. SPA

- [x] 1.1 Textos de `es.json` de "sitio" a "propiedad" con su género y número, incluida la etiqueta del tipo de espacio `site`; verificar con la prueba nueva del catálogo que falla ante "sitio" y con las pruebas existentes actualizadas
- [x] 1.2 Sección en `/propiedades`, redirección de `/sitios` conservando la consulta y parámetro `?propiedad=`; verificar con pruebas de los escenarios `Section name`, `Old address` y `Chosen property in the address`
- [x] 1.3 Recorrer en el navegador inicio, propiedades, espacios y puertas, accesos, dispositivos y eventos (con y sin propiedades, con una y con varias) buscando textos con "sitio" o con mala concordancia

## 2. API

- [x] 2.1 `EndpointSummary`, `EndpointDescription` y mensajes de error en español de los controllers de "sitio" a "propiedad"; regenerar el contrato con `NEXGATE_UPDATE_OPENAPI=1` y `schema.d.ts` con `npm run api:generate`, y comprobar en el diff que cambian solo textos
- [x] 2.2 Prueba de la API que falla si un `summary` o `description` del documento OpenAPI contiene "sitio"; verificar con `dotnet test`

## 3. Documentación

- [x] 3.1 `docs/01` a `docs/08`, `README.md`, `openspec/config.yaml` y `src/01.Client/nexgate-web/README.md` con "propiedad", y en `docs/02` la aclaración de que en el código es `Site`
- [x] 3.2 Propósitos en español de `openspec/specs/*` con "propiedad"

## 4. Verificación

- [x] 4.1 `dotnet build`, `dotnet test` y `npm run check` en verde, y `openspec validate rename-site-to-property --strict`
