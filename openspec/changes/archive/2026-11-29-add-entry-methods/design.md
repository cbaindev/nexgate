# Design

## Context

- **Credenciales hoy** (`access.credential`): pertenecen a un sujeto de la propiedad y tienen tipo `rf`, `card` o `pin`, el HMAC con la clave de la propiedad sobre `tipo:valorNormalizado` (`CredentialHash`) y una vigencia opcional. El valor no se guarda nunca.
- **Política compilada v1**: lleva la lista de credenciales activas, `{ hash, from, to }`, y las entradas por credencial y otorgamiento. El dispositivo calcula el mismo HMAC sobre lo que lee y decide sin conexión (D-13), con vectores compartidos con el firmware.
- **Sujetos y personas**: un sujeto puede estar vinculado a una persona del padrón (People, D-36). La ficha tiene el tipo de documento (`dni`, `passport`, `foreign_id`), el país emisor y el número. Occupancy vincula y desvincula; People corrige la ficha.

## Goals / Non-Goals

**Goals**
- Entrar con el documento sin cargarlo a mano.
- Que un documento tipeado nunca alcance solo.
- Que nada del padrón viaje en claro a la política ni a los dispositivos.

**Non-Goals**
- Biometría, QR, BLE, firmware de lectores y método en el evento.

## Decisions

### 1. El documento es una credencial más, mantenida por el sistema

- Se guarda como una fila de `access.credential` con `type = document` y `origin = registry`. Las demás credenciales quedan con `origin = manual`.
- Así no cambian la cobertura, la compilación por entrada, el descuento de usos ni la ingesta de eventos: todo trabaja con credenciales.
- El valor que se hashea es `document:<tipo>:<país>:<número>`, con el número normalizado como en People (sin puntos ni espacios, en mayúsculas).
- La fila no tiene vigencia propia: vale lo que valgan los otorgamientos del sujeto.
- Alternativa descartada: derivar el documento al compilar, sin filas. Obliga a que el compilador, la simulación y la ingesta consulten el padrón, y la ingesta no podría resolver el sujeto de un evento por hash sin recalcular todo.

### 2. Sincronización por gancho

- `People.Contracts` define `ISubjectDocumentListener`, con `DocumentSetAsync(SubjectDocument)` y `DocumentRemovedAsync(subjectId)`. Access lo implementa.
- El gancho quedó en People y no en Occupancy (como decía la propuesta) porque el padrón es quien vincula, corrige y desvincula, también desde el endpoint de la ficha. Así no queda ningún camino sin avisar.
- `documentKey` es el tipo, el país y el número ya normalizado. Viaja solo en memoria, dentro del proceso, y no se registra en ningún log.
- **Quién lo llama**:
  - El padrón, al vincular una persona a un sujeto: en el alta y al completar la ficha de un sujeto viejo.
  - El padrón, al desvincularla: al eliminar el sujeto.
  - El padrón, cuando una corrección cambia el documento. Avisa por todos los sujetos de esa persona en la organización activa; los de otras organizaciones se ponen al día con el paso de `migrate` (decisión 6).
- Se usa el mismo patrón de compensación que `ISiteLifecycle`: si el gancho falla, la operación que lo llamó se deshace.
- Un documento repetido en la misma propiedad no puede pasar: el padrón ya impide dos sujetos de la misma persona por propiedad, y dos personas no comparten documento.

### 3. Suspender

- `PUT /credentials/{id}/suspension` con `{ suspended: bool }`, con el permiso de gestionar accesos. Vale para cualquier credencial, aunque la interfaz lo ofrece solo para el documento.
- Una credencial suspendida no entra en la política. Al presentarla se deniega con `credential_invalid`, igual que una desconocida.
- La suspensión sobrevive a un cambio de documento: la fila se recalcula pero queda suspendida.

### 4. Formato v2 de la política

```json
"credentials": [
  { "hash": "…", "from": null, "to": null, "document": false, "pins": [] },
  { "hash": "…", "from": null, "to": null, "document": true,  "pins": [0] }
]
```

- `document` dice si la credencial es un documento.
- `pins` lista los índices de las credenciales PIN activas del mismo sujeto. Solo tiene contenido en los documentos.
- **Decisión del dispositivo** con `(hash, method, pinHash?)`:
  1. Busca la credencial por hash, como en v1.
  2. Si es un documento presentado `typed`, exige que `pinHash` sea el hash de una credencial de su lista `pins` y que esa credencial esté vigente.
     - Si no, deniega con `pin_required`, que va antes que cualquier entrada.
  3. Después sigue la regla de v1.
  4. Un PIN presentado solo sigue siendo una credencial como hasta ahora.
- **Compatibilidad**: el formato sube a 2 y el compilador deja de producir v1. Un dispositivo con firmware v1 rechaza la política por formato y sigue con la que tenía. Mientras no exista el firmware, el riesgo es nulo.

### 5. Teclado: solo DNI argentino

- El teclado no tiene letras ni sabe el país. Por eso el dispositivo arma `document:dni:AR:<dígitos>` con lo que se tipea.
- Un pasaporte o un documento extranjero solo entra escaneado: el PDF417 y el MRZ traen el tipo y el país.
- Esto queda escrito en `docs/04` como regla del firmware y en los vectores v2.

### 6. Documentos de sujetos que ya existen

- Al implementar, la migración no puede leer el padrón: está cifrado y vive en otro esquema.
- Un paso idempotente de `migrate` crea las credenciales de documento de los sujetos vinculados que no la tienen. Usa la misma técnica que la reparación de raíces: recorre las organizaciones con el rol owner y, para cada una, usa los servicios con esa organización activa.
- El mismo paso recalcula los documentos que hayan quedado desactualizados en otra organización (decisión 2).

### 7. Interfaz

- **Ficha de la persona**: la sección se llama "Métodos de ingreso".
  - Primero, "Documento", con el tipo y el número abreviado ("DNI ···456"), la marca "Automático" y "Suspender" o "Habilitar".
  - Debajo, los métodos manuales como hasta ahora.
  - El número abreviado sale de la ficha que la pantalla ya tiene con `people.read`, nunca de la credencial. Sin ese permiso se muestra solo "Documento".
- **Alta manual**: ofrece tarjeta o llavero, control RF y PIN.
- **Prueba de acceso**: suma un selector de método. Con "documento tipeado" pide también el PIN. Ninguno de los dos valores queda en la dirección ni en el navegador.

## Risks / Trade-offs

- **Fuerza bruta sobre el hash del documento**: un DNI tiene 8 dígitos, así que con la clave de la propiedad, que está en los dispositivos, se pueden recuperar los documentos de esa propiedad.
  - Mitigación: clave por propiedad (ya existe), cifrado del almacenamiento del ESP32 en el firmware y nada del padrón en claro.
  - Queda como riesgo en `docs/06` para la revisión legal.
- **El escaneo abre solo**: un DNI perdido abre las puertas donde la persona tiene permiso. Para eso está suspender, y la regla queda escrita en la interfaz.
- **Gancho entre módulos sin transacción compartida**: se compensa como en `add-property-root-space`, y el paso de `migrate` repara lo que haya quedado desfasado.
