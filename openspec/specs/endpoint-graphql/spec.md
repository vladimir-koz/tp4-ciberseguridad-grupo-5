# endpoint-graphql Specification

## Purpose

Exponer las operaciones de negocio de Cafetería Origen mediante POST /graphql, con sesión, validación y errores públicos controlados. La API conserva salud y la subida protegida de imágenes como excepciones REST.

## Requirements

### Requirement: Consulta GraphQL por POST

El servidor SHALL ejecutar en `POST /graphql` una operación válida enviada como un objeto JSON con `query`, `variables` y `operationName` según corresponda. `yo` SHALL devolver una vista de la sesión actual con los nombres y roles definidos en el SDL.

#### Scenario: F01-CA-01 — Selección con sesión válida

- **GIVEN** (Dado) un usuario con una cookie de sesión válida emitida por la mutación `login` y una operación nombrada que selecciona solo `yo { usuario }`.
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

El servidor SHALL cargar el esquema versionado y servir sitio, panel y salud desde la aplicación que monta GraphQL. Salud, imágenes y los recursos de sitio, panel y barra SHALL conservar sus contratos y protecciones.

#### Scenario: F01-CA-06 — Arranque y regresión del TP4

- **GIVEN** (Dado) la imagen de la aplicación sin montajes del código y un proceso lanzado desde un directorio distinto al raíz del repositorio.
- **WHEN** (Cuando) se verifica el arranque y se consultan GraphQL, `/`, `/admin.html` y `/api/salud`.
- **THEN** (Entonces) un caso automatizado identificado como `F01-CA-06` comprueba que GraphQL responde con los datos esperados, el sitio y el panel sirven HTML, salud mantiene su contrato y se aplican las cabeceras del TP4. Las regresiones verifican la API final y ambas excepciones REST.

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

El límite de 102400 bytes SHALL aplicarse exclusivamente al POST GraphQL. El POST de imágenes SHALL conservar su parser JSON de 1048576 bytes. La carga REST de imágenes SHALL conservar el máximo de 524288 bytes decodificados y las verificaciones de sesión, rol ADMIN, CSRF y tipo de archivo.

#### Scenario: S32-CA-02 — Carga REST con sus propios límites y controles

- **GIVEN** (Dado) una imagen de tipo admitido de 524288 bytes y otra de 524289 bytes, con cuerpos JSON mayores a 102400 y menores a 1048576 bytes. Se prepara también un cuerpo de carga válido de 1048577 bytes y sesiones con permisos distintos.
- **WHEN** (Cuando) se envían las cargas por `POST /api/admin/imagenes`, como ADMIN con token válido y, para la imagen admitida, también sin token o con rol insuficiente y token válido.
- **THEN** (Entonces) el ADMIN con token obtiene HTTP 201 para la imagen de 524288 bytes. La de 524289 bytes conserva el HTTP 413 propio de la ruta y el cuerpo de 1048577 bytes conserva el HTTP 413 del parser general. Las cargas sin token o con rol insuficiente conservan sus rechazos y solo la carga exitosa escribe un archivo.

### Requirement: Ocultamiento de detalles de validación y coerción en producción

La instancia de Apollo que sirve `POST /graphql` SHALL suprimir sugerencias del esquema en producción y aplicar el formateador central vigente. Los errores previos a la ejecución SHALL excluir sugerencias, valores de entrada y detalles internos, con sus códigos y estados HTTP vigentes.

#### Scenario: S31-CA-01 — Sugerencias y valores inválidos en producción

- **GIVEN** (Dado) el endpoint en producción y solicitudes POST JSON del mismo origen con casos separados de campo desconocido, argumento desconocido, enum literal inválido y variables inválidas, incluidas un enum y una entrada anidada de tipo incorrecto con un marcador sintético.
- **WHEN** (Cuando) GraphQL rechaza cada solicitud en validación del documento o coerción de variables.
- **THEN** (Entonces) cada respuesta tiene HTTP 400, sin `data` y sin ejecutar resolvers. La validación conserva `GRAPHQL_VALIDATION_FAILED` y «El documento GraphQL no es válido para el esquema.». La coerción de variables conserva `BAD_USER_INPUT` y «El dato indicado no es válido.». Ningún error incluye sugerencias de campos, argumentos o valores de enum, ni reproduce los valores inválidos, el texto de la operación o el contenido de las variables. `extensions` contiene solo `code`.

### Requirement: Contrato de errores públicos preservado

El formateador central SHALL conservar los mensajes públicos permitidos y los códigos vigentes de protocolo, dominio y controles de operación. Los fallos internos SHALL responder con `INTERNAL_SERVER_ERROR` y el mensaje público genérico. Las respuestas GraphQL SHALL excluir stack traces y detalles internos en todos los entornos y conservar la ubicación, la ruta y el resultado de ejecución cuando correspondan.

#### Scenario: S31-CA-02 — Errores controlados y fallos internos

- **GIVEN** (Dado) errores de protocolo, de dominio y de controles previos a la ejecución con códigos vigentes, y fallos inesperados con trazas, SQL o marcadores internos sintéticos.
- **WHEN** (Cuando) los procesa el formateador de F01.
- **THEN** (Entonces) conserva los códigos y mensajes públicos de los errores controlados y devuelve `INTERNAL_SERVER_ERROR` con «Ocurrió un error interno.» en los fallos inesperados. Cada error contiene solo `message`, `locations` y `path` cuando correspondan, y `extensions.code`. La traza, el SQL y las demás extensiones internas quedan fuera incluso cuando acompañan a un error controlado.

### Requirement: Configuración nativa de Apollo en producción

La fábrica de la aplicación SHALL construir Apollo Server 4.13.0 con `hideSchemaDetailsFromClientErrors: true` cuando el entorno configurado es `production`, mantener `includeStacktraceInErrorResponses: false` y conservar el formateador central de F01 en la misma instancia.

#### Scenario: S31-CA-03 — Opción de Apollo activa en la fábrica

- **GIVEN** (Dado) la fábrica de la aplicación con la configuración de producción.
- **WHEN** (Cuando) construye la instancia que sirve GraphQL.
- **THEN** (Entonces) esa instancia recibe `hideSchemaDetailsFromClientErrors: true`, `includeStacktraceInErrorResponses: false` y la función `formatError` de `src/graphql/seguridad.ts`. La comprobación distingue la configuración nativa del enmascarado observable de S31-CA-01.

### Requirement: Compatibilidad con el transporte, los límites y el esquema vigentes

S31 SHALL conservar el SDL, el resultado de las operaciones válidas y las condiciones de rechazo de F01, F02, F03, F04, S27, S28, S29 y S32. Los cambios de formato SHALL respetar el estado HTTP, los datos y la propagación de nulos de cada contrato.

#### Scenario: S31-CA-04 — Operaciones legítimas y controles vigentes

- **GIVEN** (Dado) operaciones válidas y casos de regresión de transporte, catálogo, precios, pedidos y límites.
- **WHEN** (Cuando) se ejecutan con el cambio S31.
- **THEN** (Entonces) una operación válida en producción devuelve HTTP 200 con los datos esperados. Se conservan los resultados del catálogo, el precio exacto, el alta de pedidos y sus errores de dominio. Profundidad, paginación y costo conservan sus rechazos HTTP y códigos vigentes. Origen ajeno, cuerpo por lotes y tamaño excedido conservan sus respuestas de transporte y siguen impidiendo la ejecución de resolvers. Salud y la ruta de imágenes conservan sus límites y comportamiento.

### Requirement: Introspección según el entorno de aplicación

La fábrica de Apollo SHALL configurar la opción nativa de introspección según el entorno de la aplicación. En producción SHALL deshabilitar `__schema` y `__type`. En desarrollo y pruebas SHALL permitir esos campos, sujetos a los controles de transporte, validación y límites vigentes.

#### Scenario: S25-CA-01 — Introspección en producción, desarrollo y pruebas

- **GIVEN** (Dado) instancias de la fábrica real con el SDL vigente en los tres entornos y documentos nombrados dentro de los límites que seleccionan `__schema` o `__type`.
- **WHEN** (Cuando) se envían por POST JSON, incluidos casos de producción con un campo de dominio válido junto al campo de introspección.
- **THEN** (Entonces) producción devuelve HTTP 400 con `GRAPHQL_VALIDATION_FAILED`, sin `data` ni llamadas al resolver de dominio. Desarrollo y pruebas devuelven HTTP 200 y los datos de introspección solicitados.

### Requirement: Landing de Apollo deshabilitada en producción

La fábrica SHALL instalar el plugin nativo que deshabilita la landing de Apollo en producción. El router público SHALL conservar el contrato POST de F01.

#### Scenario: S25-CA-02 — Landing deshabilitada y frontera pública intacta

- **GIVEN** (Dado) la instancia de producción lanzada por la fábrica y un cliente que solicita HTML.
- **WHEN** (Cuando) el cliente pide GET o HEAD al endpoint público y se verifica también el comportamiento HTTP de Apollo directamente sobre esa instancia.
- **THEN** (Entonces) el endpoint público devuelve HTTP 405 y `Allow: POST` sin invocar Apollo. GET conserva el mensaje público «Método no permitido.» y HEAD omite el cuerpo. En la comprobación directa, la instancia tiene la landing deshabilitada y no entrega HTML. Un POST JSON válido en la aplicación produce una respuesta GraphQL normal.

### Requirement: Ejecución legítima y disponibilidad de typename

S25 SHALL conservar `__typename` en las operaciones permitidas y los contratos de ejecución en producción.

#### Scenario: S25-CA-03 — Consulta y mutación válidas en producción

- **GIVEN** (Dado) la aplicación en producción con una sesión de prueba y documentos nombrados de consulta y mutación que seleccionan `__typename`.
- **WHEN** (Cuando) se ejecuta una consulta de identidad y después una mutación `logout` por POST JSON.
- **THEN** (Entonces) ambas operaciones devuelven HTTP 200 con los datos esperados y sin errores. `__typename` identifica los tipos raíz y el tipo del usuario cuando se selecciona. El cierre conserva su efecto sobre la sesión.

### Requirement: Error público de introspección

El rechazo de introspección SHALL conservar el formato público de F01 y S31. La respuesta SHALL omitir sugerencias, valores de entrada, trazas y detalles internos.

#### Scenario: S25-CA-04 — Mensaje controlado para ambos campos de introspección

- **GIVEN** (Dado) una aplicación en producción y dos documentos válidos para un entorno con introspección habilitada, uno con `__schema` y otro con `__type` y un nombre de tipo sintético.
- **WHEN** (Cuando) Apollo rechaza ambas solicitudes durante la validación.
- **THEN** (Entonces) cada error conserva `GRAPHQL_VALIDATION_FAILED` y «El documento GraphQL no es válido para el esquema.». Las extensiones públicas contienen solo `code`. La respuesta no repite el nombre consultado, el texto del documento ni mensajes internos de Apollo.

### Requirement: Descubrimiento de la cobertura S25 en la suite de seguridad

La batería `npm run test:seguridad` SHALL incluir la cobertura S25 de la fábrica de Apollo y del endpoint público.

#### Scenario: S25-CA-05 — Selección de pruebas por Vitest

- **GIVEN** (Dado) los archivos previstos con prefijo `s25-` y los proyectos vigentes de Vitest.
- **WHEN** (Cuando) se listan y ejecutan los casos de ambos proyectos de seguridad.
- **THEN** (Entonces) las pruebas de integración se descubren en `seguridad` y las pruebas de resolvers en `seguridad-graphql`. El comando de seguridad ejecuta la cobertura S25 sin incorporar nuevos patrones.

### Requirement: Superficie HTTP final sin REST legado

La app SHALL exponer negocio mediante `POST /graphql`, salud mediante `GET /api/salud` y subida protegida mediante `POST /api/admin/imagenes`. SHALL conservar los recursos estáticos. Las rutas REST de negocio, el diagnóstico, el token legado y el alias de subida SHALL quedar retirados sin reemplazarlos por redirects ni operaciones de diagnóstico en el SDL.

#### Scenario: C08-CA-01 — Retiro de rutas y preservación de excepciones

- **GIVEN** (Dado) la fábrica real, sesiones anónima, CLIENTE y ADMIN, el inventario de rutas retiradas y un upload temporal válido.
- **WHEN** (Cuando) se prueban las rutas por sus métodos anteriores con solicitudes bien formadas, se consulta salud y recursos, se realiza un upload con token GraphQL y se envían operaciones GraphQL válidas e inválidas.
- **THEN** (Entonces) las antiguas rutas devuelven 404 sin efectos ni cookies. Salud y estáticos conservan su contrato. La imagen solo se escribe con los controles actuales completos y se sirve confinada con CSP. Se preservan el SDL y las defensas GraphQL.

### Requirement: Regresiones migradas y checker de superficie final

La batería SHALL acreditar cada aserción original aplicable del TP4 en la frontera vigente y retener S25–S32. El checker SHALL verificar las fuentes efectivas conservando los controles críticos y su salida no cero ante un fallo.

#### Scenario: C08-CA-02 — Equivalencia y detección de regresiones

- **GIVEN** (Dado) el inventario por caso original, los equivalentes GraphQL, las dos excepciones REST y los fixtures estáticos del checker.
- **WHEN** (Cuando) se ejecutan pruebas focalizadas, suites general y seguridad, checker, Chromium y verificación estricta de OpenSpec.
- **THEN** (Entonces) cada aserción del TP4 tiene su evidencia de conservación o mapeo aprobado, las suites de seguridad descubren las ocho defensas nuevas y el checker falla al faltar una defensa crítica en su fuente real. Las comprobaciones integradas quedan en verde.
