# S31 — Errores seguros en GraphQL

## ADDED Requirements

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
- **THEN** (Entonces) una operación válida en producción devuelve HTTP 200 con los datos esperados. Se conservan los resultados del catálogo, el precio exacto, el alta de pedidos y sus errores de dominio. Profundidad, paginación y costo conservan sus rechazos HTTP y códigos vigentes. Origen ajeno, cuerpo por lotes y tamaño excedido conservan sus respuestas de transporte y siguen impidiendo la ejecución de resolvers. Las rutas REST, incluida la carga de imágenes, conservan sus límites y comportamiento.
