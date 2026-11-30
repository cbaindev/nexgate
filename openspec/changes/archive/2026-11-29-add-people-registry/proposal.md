# Proposal

## Why

Hoy un sujeto es solo un alias por sitio ("Titular 5B"), sin datos personales, tal como pedían D-22, D-24 y el spec `subjects`. El usuario definió que **las personas tienen que estar registradas por completo**: tipo y número de documento, apellido y nombre por separado, fecha de nacimiento, sexo, teléfono, correo y domicilio, es decir, los datos del documento. Lo decidió en la conversación del 23/11/2026, con estas definiciones:

- **Padrón global compartido**: una sola ficha por persona para toda la plataforma. Cualquier organización que la tenga vinculada la ve completa y la puede actualizar.
- **Registro completo para todos**, también invitados y entregas. Esto deja sin efecto la excepción de D-25.
- Además de lo pedido: **país emisor del documento y nacionalidad**.
- Se hace **ahora**: adelanta el cambio 8 (`add-people-registry`) antes de 7f.

Esto reemplaza parte del diseño de privacidad vigente: el padrón opaco y el anti-enumeración (D-22), y que el administrador no vea datos de invitados (D-24). El cambio actualiza esas decisiones y `docs/06`, y deja anotados los riesgos legales para revisarlos con un abogado antes del piloto.

## What Changes

- **Módulo People** (nuevo, backend, capas SMT):
  - **Padrón global** de personas en el schema `people`, fuera de RLS. Es la única excepción a la regla de `organizacion_id`, ya prevista en `CLAUDE.md`.
  - **Clave única:** tipo de documento + país emisor + número normalizado, con HMAC para buscar y el resto de la ficha cifrada en la base.
- **Ficha de la persona**:
  - **Documento:** tipo (DNI, pasaporte o documento extranjero), país emisor y número.
  - **Persona:** apellidos y nombres por separado, fecha de nacimiento, sexo (F, M o X, como el DNI) y nacionalidad.
  - **Contacto:** teléfono y correo.
  - **Domicilio:** calle, número, piso y departamento, localidad, provincia o estado, código postal y país.
  - Todo es obligatorio salvo piso, departamento y código postal.
- **Sujetos vinculados a una persona**:
  - Dar de alta un sujeto exige la ficha de su persona.
  - Si el documento ya está en el padrón, el sujeto se vincula a esa persona: el formulario la muestra para completarla o corregirla, sin cargarla de nuevo.
  - El alias pasa a ser opcional y, si falta, se arma con apellido y nombre.
  - Los sujetos existentes sin ficha se marcan como "ficha incompleta" hasta completarla.
- **Permisos nuevos**:
  - `people.read`: la ficha completa.
  - `people.manage`: cargar y corregir.
  - El administrador tiene los dos. El guardia ve nombre y documento (para verificar en la puerta) pero no el contacto ni el domicilio. El rol se puede ampliar después.
- **Auditoría** de cada lectura completa y de cada cambio de una ficha: quién, desde qué organización y cuándo, sin los datos. Así se puede responder el derecho de acceso: a quién se mostraron los datos de una persona.
- **Contrato OpenAPI**:
  - Endpoints nuevos: buscar por documento y leer o corregir la ficha.
  - Endpoints cambiados: el alta y el listado de sujetos, que traen el resumen de la persona.
  - Hay que regenerarlo.
- **SPA**:
  - En Accesos, el formulario de persona pasa a ser la ficha completa, en secciones (Documento, Persona, Contacto, Domicilio), y busca por documento al escribirlo.
  - La lista muestra "Apellido, Nombre" y el documento, con un filtro por cualquiera de los dos.
  - El detalle muestra la ficha según el permiso.
  - Los eventos muestran el nombre.
- **Documentación**:
  - `docs/01`: D-21, D-22, D-24 y D-25 revisadas y una decisión nueva.
  - `docs/02`: modelo de People.
  - `docs/06`: roles, anti-enumeración y riesgos.
  - `docs/08`: el cambio 8 adelantado.

Fuera de alcance:
- Validación contra RENAPER y lectura del código del DNI con la cámara.
- Fusión de duplicados, por ejemplo DNI y pasaporte de una misma persona: sigue siendo manual y de plataforma, como en `docs/06`.
- Portal para que la persona vea o corrija sus propios datos.
- Derechos ARCO automatizados.
- Retención y anonimización automáticas.
- Unidades, membresías y ocupaciones: siguen en el cambio 9.

## Capabilities

### New Capabilities

- `person-registry`: padrón global de personas con ficha completa, clave por documento, búsqueda, corrección, permisos, cifrado y auditoría.

### Modified Capabilities

- `subjects`: el sujeto se vincula a una persona del padrón, y el listado se ordena por apellido y nombre con el resumen de la persona.
- `role-scopes`: suma `people.read` y `people.manage` al catálogo de permisos por rol.
- `admin-shell`: la pantalla de personas pasa a cargar y mostrar la ficha completa.

## Impact

- **Backend**:
  - `Nexgate.Domain.People`, `Nexgate.Data.People`, `Nexgate.Service.People` y `.Contracts`: nuevos.
  - Migración del schema `people`.
  - `Occupancy` usa `People.Contracts` para vincular sujetos.
  - Identity suma los permisos.
  - Controllers y modelos de la API.
  - Pruebas de API y de arquitectura, para que solo People toque el schema `people`.
- **Configuración**: una clave de cifrado y una clave HMAC del padrón, separadas de la de credenciales. En desarrollo van en `appsettings.Development` o en variables de entorno, como la clave de Access.
- **Contrato**: `api/nexgate-v1.openapi.json`, regenerado con `NEXGATE_UPDATE_OPENAPI=1`.
- **SPA**: Accesos (formulario, lista y detalle), Eventos (nombres), la API simulada y las pruebas.
- **Riesgo legal**: el padrón compartido con datos visibles entre organizaciones convierte a la empresa de Nexgate en responsable de esa base y exige consentimiento y aviso al alta. Queda en el checklist de `docs/06` para validarlo con un abogado antes del piloto.
