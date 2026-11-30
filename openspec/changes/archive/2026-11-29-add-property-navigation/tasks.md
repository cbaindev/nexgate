# Tasks

## 1. Base

- [x] 1.1 `sections.ts` con secciones de organización y de propiedad, requisito con alcance (`whole`) y una función única de permiso por sección en una propiedad; verificar con las pruebas de la SPA de los casos de alcance
- [x] 1.2 `PropertyLayout` y `useCurrentSite()` que resuelven la propiedad de la ruta con la consulta de propiedades, con el estado "propiedad no disponible"; verificar con pruebas de `Site that is not available`

## 2. Rutas

- [x] 2.1 Rutas anidadas `/propiedades/:siteId/{espacios,accesos,dispositivos,eventos}`, redirección de `/propiedades/:siteId` a la primera sección visible y página de "sin permiso" para una sección no permitida; verificar con pruebas de `Enter a site` y `Section of a site without permission by address`
- [x] 2.2 Redirecciones de `/espacios`, `/accesos`, `/dispositivos` y `/eventos` con y sin `?propiedad=`, conservando el resto de la consulta; verificar con pruebas de `Old section address`

## 3. Marco

- [x] 3.1 Barra lateral en modo propiedad (bloque con nombre, tipo, selector y "Todas las propiedades", secciones de la propiedad y luego las de la organización); verificar con pruebas de `Switch to another site`, `Back to the list` y los escenarios de `Navigation by permissions`
- [x] 3.2 Menú inferior del celular en modo propiedad y selector en el encabezado de la página; verificar en el navegador con el tamaño de celular
- [x] 3.3 Título de la pestaña con sección y propiedad

## 4. Pantallas

- [x] 4.1 Espacios, accesos, dispositivos y eventos con `useCurrentSite()` y sin `SitePicker` ni `SiteGate`; eliminar `src/components/site-picker` y sus textos; adaptar las pruebas existentes a las direcciones nuevas; verificar con `npm test`
- [x] 4.2 Lista de propiedades con la tarjeta como enlace y las acciones encima; inicio con las propiedades visibles y las secciones de la organización; verificar con pruebas de `Enter a site` y `Home shows the sites`
- [x] 4.3 Recorrer en el navegador como administrador: entrar, moverse entre secciones, cambiar de propiedad y ver el celular (el guardia con alcance de espacio, las direcciones viejas y la propiedad ajena quedan cubiertos por las pruebas de la SPA)

## 5. Documentación y verificación

- [x] 5.1 README de la SPA, `docs/05` (secciones por propiedad) y plan (7i)
- [x] 5.2 `npm run check`, `dotnet test` (sin cambios esperados) y `openspec validate add-property-navigation --strict` en verde
