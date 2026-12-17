# S25 — Introspección GraphQL en producción

## ADDED Requirements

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
