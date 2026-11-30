# Proposal

## Why

El usuario quiere que el número de documento sea una forma más de entrar, como primer paso hacia "todas las opciones de ingreso": tarjeta, control, PIN, documento, QR, celular, huella y rostro (D-40). Huella y rostro quedan para el cambio 24 (`add-biometric-entry`). Este cambio deja el concepto de **métodos de ingreso** y hace funcionar el **documento**.

Definiciones del usuario (conversación del 29/11/2026):

- **Cómo se presenta**: las dos formas, según el lector de la puerta. Se escanea el documento (el código PDF417 del DNI o la zona MRZ de un pasaporte) o se tipea el número en un teclado.
- **Seguridad**:
  - Escaneado, el documento abre solo.
  - Tipeado, pide además el **PIN** de la persona, porque un número de documento no es secreto.
- **Alta**: **automática para todos**. Toda persona registrada con su ficha puede entrar con su documento donde tenga permisos, sin activarlo.

## What Changes

- **Métodos de ingreso**:
  - En la interfaz, "credenciales" pasa a llamarse **métodos de ingreso**.
  - Los tipos son tarjeta o llavero, control RF, PIN y **documento**. QR, celular (BLE), huella y rostro llegan con sus cambios (D-40).
  - En la API y el código siguen siendo `credentials`.
- **Documento automático**:
  - Cada sujeto vinculado a una persona del padrón tiene un método `document`, que mantiene el sistema:
    - se crea al vincular la persona;
    - se recalcula si la ficha cambia de documento;
    - se elimina al desvincularla o al eliminar el sujeto.
  - Se guarda como las demás credenciales: solo el HMAC con la clave de la propiedad, sobre `document:<tipo>:<país>:<número normalizado>`. Nunca el número.
  - No se puede crear, modificar ni eliminar a mano: la API responde 400.
  - Sí se puede **suspender** por persona (por ejemplo, si perdió el documento) y volver a habilitar.
- **Documento tipeado con PIN**:
  - La política compilada pasa al **formato v2**, con dos datos nuevos en cada credencial:
    - el tipo, `document` o no;
    - la lista de PIN de su mismo sujeto (`pins`, índices de otras credenciales de la política).
  - La decisión recibe cómo se presentó la credencial (`scanned` o `typed`) y, si fue tipeada, el hash del PIN.
  - Un documento tipeado sin un PIN válido de su sujeto se deniega con el motivo nuevo `pin_required`.
  - El teclado solo sirve para DNI argentinos: el dispositivo arma `document:dni:AR:<número>`. Los demás documentos se escanean.
  - Escaneado, el documento abre como cualquier credencial.
  - El formato v1 deja de compilarse, así un dispositivo viejo nunca deja pasar un documento tipeado sin PIN.
- **Vectores compartidos v2** de la decisión y de la política, con los casos de documento escaneado, tipeado con y sin PIN, PIN de otra persona y documento suspendido. Los v1 se conservan como historial.
- **Prueba de acceso** (simulación): se elige el método (tarjeta, control, PIN, documento escaneado o documento tipeado con PIN).
- **SPA**:
  - En la persona, la sección **Métodos de ingreso** muestra el documento como automático, con suspender y habilitar, y debajo los demás métodos.
  - El alta manual ya no ofrece el documento.

Fuera de alcance:
- Huella y rostro (cambio 24), QR firmado (cambio 12) y celular BLE (cambio 22).
- El firmware que lee el PDF417 o el MRZ: el contrato es el formato v2 y sus vectores.
- Guardar en el evento cómo se presentó la credencial.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `access-grants`: método `document` automático por persona, suspensión, y rechazo de las altas manuales de documento.
- `policy-compilation`: formato v2 con el tipo de cada credencial y los PIN del mismo sujeto.
- `access-evaluation`: documento tipeado con PIN, motivo `pin_required` y simulación con el método.
- `admin-shell`: métodos de ingreso en la ficha de la persona.

## Impact

- **Access**:
  - `CredentialType.Document` y el origen de la credencial (manual o automática).
  - Una suspensión por credencial.
  - El compilador pasa al formato v2 y la evaluación suma el método y el PIN.
  - Migración del esquema `access`.
- **Occupancy y People**: avisan a Access cuando un sujeto se vincula, se desvincula o se elimina, y cuando cambia el documento de una persona, con un gancho en los contratos al estilo de `ISiteLifecycle`. Al implementar se crean los documentos de los sujetos ya vinculados.
- **Devices**: la política firmada que descarga el dispositivo pasa a v2.
- **API**:
  - Credenciales con `type: document` y `origin`.
  - `PUT /credentials/{id}/suspension`.
  - La simulación con `method` y `pin`.
  - Se regenera el contrato OpenAPI.
- **Vectores**: `vectors/access-evaluation/v2` y `vectors/device-policy/v2`.
- **Privacidad**: el hash de un número de documento se puede revertir por fuerza bruta si alguien obtiene la clave de la propiedad, que está en los dispositivos. Se anota en `docs/06` como riesgo para la revisión legal, con la mitigación: cifrado del almacenamiento del dispositivo y clave por propiedad.
- **Documentación**: D-40 con estas definiciones, `docs/03` (formato v2), `docs/04` (lectores), `docs/06` y el plan.
