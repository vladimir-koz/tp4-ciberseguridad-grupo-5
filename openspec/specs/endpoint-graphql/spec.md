# endpoint-graphql Specification

## Purpose

Proveer una entrada GraphQL tipada que consulte la sesión existente y conviva con REST durante la migración de Cafetería Origen.

## Requirements

### Requirement: Consulta GraphQL por POST

El servidor SHALL ejecutar en `POST /graphql` una operación válida enviada como un objeto JSON con `query`, `variables` y `operationName` según corresponda. `yo` SHALL devolver una vista de la sesión actual con los nombres y roles definidos en el SDL.

#### Scenario: F01-CA-01 — Selección con sesión válida

- **GIVEN** (Dado) un usuario con una cookie de sesión válida del login REST y una operación nombrada que selecciona solo `yo { usuario }`.
- **WHEN** (Cuando) el usuario envía esa operación en un POST JSON aceptado.
- **THEN** (Entonces) recibe HTTP 200 y `data.yo` contiene exactamente `usuario` con el nombre de inicio de sesión. No aparecen otros campos de la sesión.

#### Scenario: F01-CA-07 — Identidad ausente o vencida

- **GIVEN** (Dado) un cliente sin sesión válida, por ausencia de cookie o por vencimiento.
- **WHEN** (Cuando) consulta `yo`.
- **THEN** (Entonces) recibe HTTP 200 y `data.yo: null`, sin un error de autenticación.

### Requirement: Método y tipo de cuerpo

El endpoint SHALL limitar la ejecución a POST con `Content-Type: application/json`, admitiendo parámetros válidos del tipo de medio. Las solicitudes rechazadas en esta frontera SHALL quedar sin ejecución de resolvers.

#### Scenario: F01-CA-02 — Método distinto de POST

- **GIVEN** (Dado) un cliente que prepara una consulta para `/graphql`.
- **WHEN** (Cuando) la pide por GET o envía otro método distinto de POST.
- **THEN** (Entonces) la frontera responde HTTP 405 y `Allow: POST` antes de ejecutar la consulta. Para HEAD se respeta la semántica HTTP sin cuerpo.

#### Scenario: F01-CA-08 — Tipo o cuerpo inválido

- **GIVEN** (Dado) un POST al endpoint.
- **WHEN** (Cuando) el tipo de medio falta o es distinto de JSON, o cuando se anuncia JSON pero el cuerpo falta, es mal formado o el objeto no tiene un `query` válido como cadena no vacía.
- **THEN** (Entonces) el primer caso devuelve HTTP 415 y el segundo HTTP 400, sin resolver. La respuesta de frontera informa el rechazo de forma controlada.

### Requirement: Origen y protección CSRF

El servidor SHALL aceptar el uso del endpoint desde el mismo origen. Si la solicitud informa un `Origin` ajeno o `null`, SHALL rechazarla antes de ejecución y sin habilitar CORS para ese origen. Los clientes sin `Origin` se rigen por los mismos requisitos de método, JSON y sesión.

#### Scenario: F01-CA-03 — Origen ajeno

- **GIVEN** (Dado) un POST con un encabezado `Origin` ajeno al de Cafetería Origen.
- **WHEN** (Cuando) llega como petición simple o como POST JSON.
- **THEN** (Entonces) devuelve HTTP 403, sin resolver ni exponer permisos CORS al origen ajeno. La aceptación legítima se comprueba en F01-CA-01.

### Requirement: Errores públicos de ejecución

Las respuestas GraphQL SHALL conservar los códigos de error esperados y sus mensajes públicos en castellano. Un fallo inesperado SHALL exponerse como `INTERNAL_SERVER_ERROR` con mensaje genérico. La respuesta SHALL excluir la traza, SQL y detalles internos.

#### Scenario: F01-CA-05 — Error esperado y fallo inesperado

- **GIVEN** (Dado) un fallo esperado con código y mensaje público y otro fallo interno con detalles sensibles.
- **WHEN** (Cuando) ambos se convierten en respuestas GraphQL.
- **THEN** (Entonces) el primero conserva código y mensaje y el segundo devuelve `INTERNAL_SERVER_ERROR` con mensaje genérico. Ninguno incluye rastros, SQL ni detalles privados.

### Requirement: Continuidad de Express

El servidor SHALL cargar el esquema versionado y servir sitio, panel y salud desde la aplicación que monta GraphQL. Las rutas REST existentes SHALL conservar su comportamiento y sus controles, incluidos sesión, CSRF, autorización y cabeceras de seguridad.

#### Scenario: F01-CA-06 — Arranque y regresión del TP4

- **GIVEN** (Dado) la imagen de la aplicación sin montajes del código y un proceso lanzado desde un directorio distinto al raíz del repositorio.
- **WHEN** (Cuando) se verifica el arranque y se consultan GraphQL, `/`, `/admin.html` y `/api/salud`.
- **THEN** (Entonces) un caso automatizado identificado como `F01-CA-06` comprueba que GraphQL responde con los datos esperados, el sitio y el panel sirven HTML, salud mantiene su contrato y se aplican las cabeceras del TP4. Las regresiones REST se ejecutan como comprobación complementaria.

### Requirement: Contrato TypeScript generado desde el SDL

El repositorio SHALL generar tipos de esquema y resolvers de forma reproducible mediante `npm run codegen`. El tipo del contexto SHALL formar parte de las firmas generadas.

#### Scenario: F01-CA-04 — Regeneración y verificación estática

- **GIVEN** (Dado) el SDL, la configuración y el lockfile versionados.
- **WHEN** (Cuando) se ejecutan Codegen y el chequeo de tipos.
- **THEN** (Entonces) un caso automatizado identificado como `F01-CA-04` exige que dos generaciones coincidan entre sí y con los tipos versionados, que TypeScript verifique con `strict` y que el código manual de F01 carezca de usos explícitos de `any`.

### Requirement: Ciclo de vida comprobable

La composición de la app SHALL permitir crear y cerrar una instancia para pruebas. La app de proceso SHALL aceptar tráfico después de que Apollo esté listo. Al terminar el proceso deberán cerrarse sus recursos de HTTP, Apollo y PostgreSQL.

#### Scenario: F01-CA-09 — Arranque y cierre de recursos

- **GIVEN** (Dado) una app construida para una prueba o para un proceso servidor.
- **WHEN** (Cuando) se inicia, luego se invoca su cierre o el proceso recibe una señal de parada.
- **THEN** (Entonces) el endpoint queda disponible solo después del inicio de Apollo y libera los recursos que posee. La composición para pruebas no arranca un listener ni ejecuta el seed al importarse.

### Requirement: Una operación por solicitud HTTP

Si un `POST /graphql` cumple los requisitos de método, origen, tipo de medio y tamaño vigentes y su cuerpo JSON es un arreglo, el servidor SHALL rechazarlo antes de ejecutar cualquiera de sus elementos. SHALL responder HTTP 400 con `{"error":"Solicitud JSON inválida."}`. Con un objeto JSON válido, el servidor SHALL ejecutar únicamente la operación seleccionada, con `operationName` cuando el documento declare varias, sujeto a los límites de consultas vigentes.

#### Scenario: S29-CA-01 — Rechazo de arreglos JSON en el endpoint

- **GIVEN** (Dado) un cliente del mismo origen y cuerpos JSON dentro del límite vigente que son arreglos de cero, una o dos operaciones. En los arreglos con elementos, cada operación sería válida por separado.
- **WHEN** (Cuando) el cliente envía cada cuerpo por `POST /graphql` con `Content-Type: application/json`.
- **THEN** (Entonces) cada respuesta es HTTP 400 con el objeto `{"error":"Solicitud JSON inválida."}`. La respuesta carece de `data` y `errors`. Ninguna entrada llega a la ejecución GraphQL.

#### Scenario: S29-CA-02 — Selección de una operación en un documento con varias

- **GIVEN** (Dado) un cliente anónimo del mismo origen y un objeto JSON cuyo documento declara dos operaciones nombradas, válidas y dentro de los límites, con claves de respuesta distintas.
- **WHEN** (Cuando) el cliente envía el objeto por `POST /graphql` e indica la segunda operación en `operationName`.
- **THEN** (Entonces) recibe HTTP 200 y `data` contiene únicamente el resultado de la operación seleccionada. La respuesta carece de errores.
