# resenas-graphql Specification

## Purpose

Permitir la lectura pública de reseñas, su publicación con la identidad de una sesión vigente y su eliminación administrativa. Preservar el texto original y la información histórica del TP4.

## Requirements

### Requirement: Lectura pública y proyección histórica

El sistema SHALL publicar `resenas(limit: Int, offset: Int): [Resena!]!` sin exigir sesión, con los campos públicos `id`, `autor`, `texto`, `puntaje` y `creadaEn`.

#### Scenario: F07-CA-01 — Consulta anónima e históricos anulables

- **GIVEN** (Dado) reseñas completas y reseñas históricas con campos SQL nulos
- **WHEN** (Cuando) un cliente anónimo consulta `resenas`
- **THEN** (Entonces) recibe únicamente los campos públicos solicitados, con `id` como cadena, la fecha presente en ISO 8601 UTC y los nulos originales como `null`
- **AND** (Y) el texto se devuelve íntegro como cadena, incluidos espacios y secuencias de aspecto similar a HTML, y cada reseña histórica sigue disponible

### Requirement: Publicación autenticada

El sistema SHALL exponer `crearResena(texto: String!, puntaje: Int!): Resena!` a toda sesión vigente y asignar el autor a partir del nombre de usuario de esa sesión.

#### Scenario: F07-CA-02 — Autor de sesión y texto original

- **GIVEN** (Dado) una sesión vigente y texto y puntaje válidos
- **WHEN** (Cuando) se publica una reseña
- **THEN** (Entonces) se guarda el `username` de la sesión, el texto original y el puntaje, y se devuelve la reseña creada con su fecha registrada
- **AND** (Y) el contrato rechaza un argumento de autor y la solicitud sin sesión vigente devuelve `UNAUTHENTICATED` sin escribir una fila

### Requirement: Validación de reseñas nuevas

El sistema SHALL aceptar texto original de 1 a 500 puntos de código Unicode con contenido distinto de blancos y puntajes enteros de 1 a 5. Las entradas incompatibles con la persistencia literal SHALL rechazarse como datos inválidos.

#### Scenario: F07-CA-03 — Límites, blancos y tipos

- **GIVEN** (Dado) una sesión válida y datos de publicación en los límites o fuera de ellos
- **WHEN** (Cuando) se intenta crear la reseña
- **THEN** (Entonces) se aceptan los extremos válidos, se cuentan los caracteres del texto original y los espacios se conservan
- **AND** (Y) el texto vacío, compuesto solo de blancos, superior a 500 puntos de código, con U+0000 o con sustitutos Unicode sin pareja devuelve `BAD_USER_INPUT` sin acceso de escritura
- **AND** (Y) los puntajes fuera del rango se rechazan sin escribir y GraphQL rechaza los valores que no puede representar como `Int`

### Requirement: Eliminación administrativa

El sistema SHALL exponer `eliminarResena(id: ID!): Boolean!` solo para ADMIN. Si la eliminación se realiza devuelve `true`. El identificador SHALL representar un entero positivo dentro del rango de `integer` de PostgreSQL.

#### Scenario: F07-CA-04 — Permisos, ID inválido y fila inexistente

- **GIVEN** (Dado) un ADMIN, un usuario de cada rol restante y un solicitante sin sesión
- **WHEN** (Cuando) solicitan eliminar una reseña
- **THEN** (Entonces) el ADMIN elimina una reseña existente y recibe `true`
- **AND** (Y) con ADMIN un identificador inválido devuelve `BAD_USER_INPUT` sin consultar la fila y un identificador válido inexistente devuelve `NOT_FOUND`
- **AND** (Y) sin sesión se devuelve `UNAUTHENTICATED` y con otro rol `FORBIDDEN`, con independencia de si el ID válido identifica una fila y sin acceso al servicio

### Requirement: Paginación determinista

La consulta pública SHALL ordenar las reseñas por ID descendente y aplicar los límites y valores por defecto de S28 a ese orden.

#### Scenario: F07-CA-05 — Páginas estables y acotadas

- **GIVEN** (Dado) reseñas con IDs distintos, fechas coincidentes y fechas nulas
- **WHEN** (Cuando) se consultan páginas consecutivas sobre el mismo conjunto de filas
- **THEN** (Entonces) se recuperan en ID descendente, `limit` admite 1 a 50 y `offset` admite 0 a 10000
- **AND** (Y) omitir ambos parámetros o enviar `null` usa 20 y 0 respectivamente y una página sin filas devuelve `[]`
- **AND** (Y) un rango inválido devuelve HTTP 400 y `BAD_USER_INPUT` antes de ejecutar el resolver

### Requirement: Identidad vigente por campo de mutación

El sistema SHALL determinar la identidad y el rol al ejecutar cada campo de publicación o borrado, conforme a F08.

#### Scenario: F07-CA-06 — Cambios de identidad en la misma petición

- **GIVEN** (Dado) una mutación serial con `login`, `crearResena`, `logout` y un nuevo `crearResena`
- **WHEN** (Cuando) se ejecuta en ese orden
- **THEN** (Entonces) la primera publicación identifica al usuario recién autenticado y la última devuelve `UNAUTHENTICATED` sin escribir
- **AND** (Y) se conserva la primera publicación aunque la propagación de nulos produzca `data: null`

#### Scenario: F07-CA-06 — Rol actualizado y sesión revocada

- **GIVEN** (Dado) una sesión revocada o una operación serial que cambia la identidad de ADMIN por la de otro rol mediante `login`
- **WHEN** (Cuando) se ejecuta el siguiente campo protegido
- **THEN** (Entonces) una sesión revocada se trata como ausente y la nueva identidad de menor privilegio recibe `FORBIDDEN` al intentar borrar

### Requirement: Coexistencia REST y errores públicos

El sistema SHALL conservar las rutas REST de reseñas hasta su retirada en C08 y aplicar a GraphQL el transporte, los límites y el formato público vigentes. GraphQL SHALL conservar la protección CSRF de F01 y Apollo. El POST y DELETE REST SHALL conservar el token del TP4.

#### Scenario: F07-CA-07 — Contratos de transporte y coexistencia

- **GIVEN** (Dado) consumidores REST vigentes y clientes GraphQL
- **WHEN** (Cuando) acceden a reseñas mediante sus respectivos contratos
- **THEN** (Entonces) `POST /graphql` acepta una mutación autorizada con JSON y cookie de sesión, sin exigir el token de REST. Conserva la prevención CSRF de Apollo y el control de origen de F01
- **AND** (Y) GraphQL rechaza antes de ejecutar resolvers un origen ajeno o `null` con HTTP 403 y un POST de origen permitido cuyo tipo de medio no es JSON con HTTP 415
- **AND** (Y) REST conserva el GET público y exige para POST y DELETE un token válido vinculado a las cookies vigentes, además de validar el origen informado. REST devuelve HTTP 403 con `csrf_invalido` cuando falta el token o es inválido
- **AND** (Y) las validaciones propias del resolver y la autorización devuelven errores de ejecución con HTTP 200, códigos públicos y nulabilidad del SDL
- **AND** (Y) en producción los errores conservan el formato público de F01 y S31, con mensaje genérico para fallos internos y sin eco de datos inválidos, trazas ni detalles internos
