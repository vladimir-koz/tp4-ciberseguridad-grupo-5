# Delta — endpoint-graphql

## MODIFIED Requirements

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

### Requirement: Continuidad de Express

El servidor SHALL cargar el esquema versionado y servir sitio, panel y salud desde la aplicación que monta GraphQL. Salud, imágenes y los recursos de sitio, panel y barra SHALL conservar sus contratos y protecciones.

#### Scenario: F01-CA-06 — Arranque y regresión del TP4

- **GIVEN** (Dado) la imagen de la aplicación sin montajes del código y un proceso lanzado desde un directorio distinto al raíz del repositorio.
- **WHEN** (Cuando) se verifica el arranque y se consultan GraphQL, `/`, `/admin.html` y `/api/salud`.
- **THEN** (Entonces) un caso automatizado identificado como `F01-CA-06` comprueba que GraphQL responde con los datos esperados, el sitio y el panel sirven HTML, salud mantiene su contrato y se aplican las cabeceras del TP4. Las regresiones verifican la API final y ambas excepciones REST.

### Requirement: Independencia del tamaño JSON de REST y de la carga de imágenes

El límite de 102400 bytes SHALL aplicarse exclusivamente al POST GraphQL. El POST de imágenes SHALL conservar su parser JSON de 1048576 bytes. La carga REST de imágenes SHALL conservar el máximo de 524288 bytes decodificados y las verificaciones de sesión, rol ADMIN, CSRF y tipo de archivo.

#### Scenario: S32-CA-02 — Carga REST con sus propios límites y controles

- **GIVEN** (Dado) una imagen de tipo admitido de 524288 bytes y otra de 524289 bytes, con cuerpos JSON mayores a 102400 y menores a 1048576 bytes. Se prepara también un cuerpo de carga válido de 1048577 bytes y sesiones con permisos distintos.
- **WHEN** (Cuando) se envían las cargas por `POST /api/admin/imagenes`, como ADMIN con token válido y, para la imagen admitida, también sin token o con rol insuficiente y token válido.
- **THEN** (Entonces) el ADMIN con token obtiene HTTP 201 para la imagen de 524288 bytes. La de 524289 bytes conserva el HTTP 413 propio de la ruta y el cuerpo de 1048577 bytes conserva el HTTP 413 del parser general. Las cargas sin token o con rol insuficiente conservan sus rechazos y solo la carga exitosa escribe un archivo.

### Requirement: Compatibilidad con el transporte, los límites y el esquema vigentes

S31 SHALL conservar el SDL, el resultado de las operaciones válidas y las condiciones de rechazo de F01, F02, F03, F04, S27, S28, S29 y S32. Los cambios de formato SHALL respetar el estado HTTP, los datos y la propagación de nulos de cada contrato.

#### Scenario: S31-CA-04 — Operaciones legítimas y controles vigentes

- **GIVEN** (Dado) operaciones válidas y casos de regresión de transporte, catálogo, precios, pedidos y límites.
- **WHEN** (Cuando) se ejecutan con el cambio S31.
- **THEN** (Entonces) una operación válida en producción devuelve HTTP 200 con los datos esperados. Se conservan los resultados del catálogo, el precio exacto, el alta de pedidos y sus errores de dominio. Profundidad, paginación y costo conservan sus rechazos HTTP y códigos vigentes. Origen ajeno, cuerpo por lotes y tamaño excedido conservan sus respuestas de transporte y siguen impidiendo la ejecución de resolvers. Salud y la ruta de imágenes conservan sus límites y comportamiento.

## ADDED Requirements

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
