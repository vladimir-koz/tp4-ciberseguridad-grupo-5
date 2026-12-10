# Delta — administracion-reportes

## MODIFIED Requirements

### Requirement: Autorización administrativa en servidor

Cada operación de F09 SHALL exigir una sesión vigente con rol ADMIN y controlar el permiso antes de leer, escribir, emitir cookies o ejecutar procesos. Los campos administrativos accesibles desde tipos compartidos SHALL validar el permiso en su propio resolver. Se conservan los permisos de los campos de pedidos definidos por S30.

#### Scenario: F09-CA-02 — Rol y controles por campo

- **GIVEN** (Dado) un anónimo, una sesión vencida o revocada, sesiones CLIENTE, MOZO y BARISTA, y un ADMIN.
- **WHEN** (Cuando) se solicitan las operaciones de F09, incluidas variantes con alias o fragmentos, los campos de pedidos protegidos por S30.
- **THEN** (Entonces) los solicitantes sin sesión vigente reciben `UNAUTHENTICATED` y los roles insuficientes reciben `FORBIDDEN`, sin efectos de los resolvers protegidos. Un rechazo de campo conserva sus hermanos permitidos y señala el campo en `errors[].path`. ADMIN obtiene el resultado permitido. Los campos de pedidos conservan la matriz de S30.

### Requirement: Eliminación administrativa de reseñas mediante F07

La equivalencia de borrado de reseñas SHALL usar la operación única de F07, protegida con sesión vigente y rol ADMIN antes de invocar el servicio. El panel SHALL poder confirmar el resultado de ese contrato sin una mutación duplicada de F09.

#### Scenario: F09-CA-11 — Equivalencia de moderación

- **GIVEN** (Dado) una reseña existente, una sesión ADMIN y solicitantes sin rol administrativo.
- **WHEN** (Cuando) se ejercita la operación de F07.
- **THEN** (Entonces) ADMIN puede borrar la reseña, que deja de estar en el listado público. El resto recibe `UNAUTHENTICATED` o `FORBIDDEN` y la reseña permanece. El caso de ID inexistente sigue el contrato aprobado de F07. Los rechazos conservan la reseña.

### Requirement: Cambio de rol y revocación de sesiones

`cambiarRol` SHALL cambiar solo el rol de otra cuenta existente. Si el cambio se confirma, SHALL revocar sus sesiones. Las escrituras fallidas o sin cambio SHALL conservarlas. La emisión de sesiones GraphQL SHALL coordinarse con la escritura y revocación para impedir sesiones con el rol anterior.

#### Scenario: F09-CA-03 — Revocación efectiva después de persistir

- **GIVEN** (Dado) un ADMIN, otra cuenta con dos sesiones activas y una tercera cuenta con sesión independiente.
- **WHEN** (Cuando) el ADMIN cambia el rol de la segunda cuenta, y se comprueban además la repetición sin cambio y una escritura fallida en fixtures separados. Se intercalan inicios de sesión GraphQL con cambios de rol sobre la misma cuenta en ambos órdenes de confirmación.
- **THEN** (Entonces) ambas sesiones previas de la cuenta modificada dejan de autenticar por GraphQL. Un inicio posterior obtiene el rol persistido. Las sesiones ajenas siguen vigentes. La repetición y el fallo de escritura preservan las sesiones de sus fixtures. Los inicios simultáneos emiten con el rol vigente o sus sesiones previas quedan revocadas. Las autorizaciones posteriores en la misma petición consultan la identidad vigente.

#### Scenario: F09-CA-04 — Rol propio o usuario inexistente

- **GIVEN** (Dado) un ADMIN, su propio ID y un ID válido de una cuenta inexistente.
- **WHEN** (Cuando) llama a `cambiarRol` con su ID, incluso si repite ADMIN, y luego con el ID inexistente.
- **THEN** (Entonces) obtiene `FORBIDDEN` y `NOT_FOUND` respectivamente, sin escritura ni revocación. Un ID mal formado produce `BAD_USER_INPUT`.

### Requirement: Equivalencia de los cinco reportes TP4

F09 SHALL conservar facturación y cantidad de pedidos, unidades por tipo, producto más vendido, ticket promedio y ventas por variedad. Estos reportes SHALL incluir los estados y fechas de los informes originales TP4. SHALL sumar cantidades e importes de las fuentes históricas, con agrupación y orden reproducibles y resultados definidos para una base vacía.

#### Scenario: F09-CA-07 — Resultados equivalentes sobre los mismos pedidos

- **GIVEN** (Dado) pedidos de varios estados, entre ellos cancelados, con cantidades diferentes, productos dados de baja, precios editados, nombres y tipos de fixture, y una base vacía en un caso separado.
- **WHEN** (Cuando) ADMIN consulta los cinco equivalentes GraphQL y se contrastan con los resultados históricos TP4 fijados para el mismo conjunto de datos.
- **THEN** (Entonces) coinciden sumas, promedios y grupos según el diseño. Las ventas por variedad usan el precio unitario de cada ítem. Un empate del más vendido usa el menor ID. En vacío los importes y el conteo son cero, `masVendido` es `null` y las listas son `[]`.
