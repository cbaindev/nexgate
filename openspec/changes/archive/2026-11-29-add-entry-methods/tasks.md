# Tasks

## 1. Dominio y datos

- [x] 1.1 `CredentialType.Document`, origen (`manual` o `registry`) y suspensión en el dominio y en `access.credential`, con su migración; verificar con pruebas unitarias del dominio y `dotnet build`
- [x] 1.2 Normalización y hash `document:<tipo>:<país>:<número>` con la misma normalización que People; verificar con las pruebas de la API (un DNI con puntos escaneado abre)

## 2. Sincronización

- [x] 2.1 `ISubjectDocumentListener` en `People.Contracts` (el padrón es quien vincula y corrige, así que avisa él), llamado al vincular, corregir el documento y desvincular, con compensación si falla; implementación en Access; verificar con los escenarios de `Document entry method`
- [x] 2.2 Rechazo de altas, cambios y eliminaciones manuales de documentos (400); verificar con `Manual document credential`
- [x] 2.3 `PUT /credentials/{id}/suspension`; verificar con los escenarios de `Credential suspension`
- [x] 2.4 Paso idempotente de `migrate` que crea y recalcula los documentos de los sujetos vinculados, organización por organización y sin datos personales en el log; verificar con una prueba de reparación

## 3. Política y decisión

- [x] 3.1 Compilador en formato v2 (`document`, `pins`, sin suspendidas); verificar con los escenarios de `Policy format v2 with entry methods` y el hash determinístico
- [x] 3.2 Decisión con método y PIN (`pin_required`) y simulación con `method` y `pin`; verificar con los escenarios de `Typed document needs the PIN`
- [x] 3.3 Vectores `vectors/access-evaluation/v2` con su README y pruebas que los recorren (los v1 quedan como historial); los de `device-policy` siguen en v1 porque solo prueban la firma, y su README documenta el paquete formato 2
- [x] 3.4 La política firmada del dispositivo en v2; verificar con las pruebas de Devices
- [x] 3.5 Contrato OpenAPI regenerado y revisado

## 4. SPA

- [x] 4.1 `npm run api:generate`, API simulada con documentos automáticos, suspensión y simulación con método
- [x] 4.2 "Métodos de ingreso" en la ficha: documento automático (abreviado solo con `people.read`), suspender y habilitar, y alta manual sin documento; verificar con los escenarios de `Entry methods of a subject`
- [x] 4.3 Prueba de acceso con selector de método y PIN para el documento tipeado; verificar con `Test a typed document`
- [x] 4.4 Recorrer en el navegador: persona con documento (creado por la reparación de `migrate`), probar tipeado sin PIN y escaneado; tipeado con PIN y suspender quedan cubiertos por las pruebas de la API y de la SPA

## 5. Documentación y verificación

- [x] 5.1 D-40 con las definiciones del usuario, `docs/03` (formato v2), `docs/04` (lectores y teclado solo DNI), `docs/06` (riesgo del hash del documento) y plan (7j)
- [x] 5.2 `dotnet build`, `dotnet test`, `npm run check` y `openspec validate add-entry-methods --strict` en verde
