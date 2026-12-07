# S32 — Límite de tamaño de petición GraphQL

## ADDED Requirements

### Requirement: Tamaño máximo del cuerpo JSON de GraphQL

El servidor SHALL admitir un cuerpo de hasta 102400 bytes inclusive en `POST /graphql`. SHALL medir el cuerpo completo en bytes antes de interpretar el JSON, tras descomprimirlo si corresponde. Si excede el límite, SHALL responder HTTP 413 con `{"error":"La solicitud supera el límite de tamaño."}` antes de invocar Apollo. SHALL aplicar el límite después de los controles de método, origen y tipo de medio y antes de validar la forma del cuerpo.

#### Scenario: S32-CA-01 — Bordes inclusivos del límite GraphQL

- **GIVEN** (Dado) un cliente del mismo origen y tres cuerpos JSON UTF-8 con una operación nombrada válida e idéntica, de 102399, 102400 y 102401 bytes.
- **WHEN** (Cuando) envía cada cuerpo por `POST /graphql` con `Content-Type: application/json`.
- **THEN** (Entonces) los cuerpos de 102399 y 102400 bytes reciben HTTP 200 con el resultado de la operación. El de 102401 recibe HTTP 413 con `{"error":"La solicitud supera el límite de tamaño."}`, carece de `data` y `errors` y queda sin invocar Apollo.

#### Scenario: S32-CA-03 — Conteo en bytes UTF-8

- **GIVEN** (Dado) dos cuerpos JSON UTF-8 válidos con la misma longitud de cadena, uno ASCII de 102400 bytes y otro con un carácter multibyte de 102401 bytes, además de un cuerpo con ese carácter ajustado a 102400 bytes.
- **WHEN** (Cuando) se envían por `POST /graphql` desde el mismo origen.
- **THEN** (Entonces) ambos cuerpos de 102400 bytes ejecutan la operación con HTTP 200. El de 102401 bytes recibe HTTP 413 con el mensaje público de tamaño y queda sin invocar Apollo.

#### Scenario: S32-CA-04 — Precedencia de los controles de transporte

- **GIVEN** (Dado) cuerpos mayores a 102400 bytes enviados con un método distinto de POST, con un origen ajeno o con un tipo de medio distinto de JSON. También se preparan dos arreglos JSON del mismo origen, uno dentro del límite y otro por encima.
- **WHEN** (Cuando) las solicitudes llegan a `/graphql`.
- **THEN** (Entonces) las tres primeras reciben HTTP 405 con `Allow: POST`, 403 sin permisos CORS para el origen ajeno y 415, respectivamente. El arreglo dentro del límite recibe el HTTP 400 de S29 y el que excede el límite recibe el HTTP 413 de S32. Ninguno invoca Apollo.

### Requirement: Independencia del tamaño JSON de REST y de la carga de imágenes

El límite de 102400 bytes SHALL aplicarse exclusivamente al POST GraphQL. REST SHALL conservar su parser JSON general de 1048576 bytes y los contratos vigentes. La carga REST de imágenes SHALL conservar el máximo de 524288 bytes decodificados y las verificaciones de sesión, rol ADMIN, CSRF y tipo de archivo.

#### Scenario: S32-CA-02 — Carga REST con sus propios límites y controles

- **GIVEN** (Dado) una imagen de tipo admitido de 524288 bytes y otra de 524289 bytes, con cuerpos JSON mayores a 102400 y menores a 1048576 bytes. Se prepara también un cuerpo de carga válido de 1048577 bytes y sesiones con permisos distintos.
- **WHEN** (Cuando) se envían las cargas por la ruta REST vigente, como ADMIN con token válido y, para la imagen admitida, también sin token o con rol insuficiente y token válido.
- **THEN** (Entonces) el ADMIN con token obtiene HTTP 201 para la imagen de 524288 bytes. La de 524289 bytes conserva el HTTP 413 propio de la ruta y el cuerpo de 1048577 bytes conserva el HTTP 413 del parser general. Las cargas sin token o con rol insuficiente conservan sus rechazos y solo la carga exitosa escribe un archivo.
