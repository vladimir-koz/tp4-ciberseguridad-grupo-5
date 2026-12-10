# Delta — resenas-graphql

## MODIFIED Requirements

### Requirement: Coexistencia REST y errores públicos

C08 retira REST de reseñas. GraphQL SHALL preservar transporte, límites, formato público y protección CSRF de F01 y Apollo.

#### Scenario: F07-CA-07 — Contratos de transporte y coexistencia

- **GIVEN** (Dado) clientes GraphQL y solicitudes con origen o formato no permitido
- **WHEN** (Cuando) acceden a reseñas mediante sus respectivos contratos
- **THEN** (Entonces) `POST /graphql` acepta una mutación autorizada con JSON y cookie de sesión, sin exigir el token de REST. Conserva la prevención CSRF de Apollo y el control de origen de F01
- **AND** (Y) GraphQL rechaza antes de ejecutar resolvers un origen ajeno o `null` con HTTP 403 y un POST de origen permitido cuyo tipo de medio no es JSON con HTTP 415
- **AND** (Y) Las tres rutas REST retiradas devuelven HTTP 404. GraphQL rechaza los orígenes y formatos prohibidos antes del resolver y aplica autorización en las mutaciones
- **AND** (Y) las validaciones propias del resolver y la autorización devuelven errores de ejecución con HTTP 200, códigos públicos y nulabilidad del SDL
- **AND** (Y) en producción los errores conservan el formato público de F01 y S31, con mensaje genérico para fallos internos y sin eco de datos inválidos, trazas ni detalles internos
