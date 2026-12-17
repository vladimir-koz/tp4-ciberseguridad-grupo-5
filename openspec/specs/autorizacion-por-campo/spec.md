# autorizacion-por-campo Specification

## Purpose
Garantizar que los datos de pedidos reservados al personal solo se entreguen a ADMIN, BARISTA o MOZO, controlando el rol en el resolver de cada campo sensible y no solo en la consulta raíz.

## Requirements

### Requirement: Campos sensibles reservados al personal

`Mesa.pedidos` y `Pedido.cliente` SHALL entregarse solo a sesiones con rol ADMIN, BARISTA o MOZO, cualquiera sea la consulta raíz, alias o fragment por el que se los pida. Sin sesión el campo SHALL fallar con `UNAUTHENTICATED` y con otro rol con `FORBIDDEN`, sin leer datos de ese campo.

#### Scenario: S30-CA-01 — Acceso público a un campo sensible

- **GIVEN** (Dado) un pedido existente de la mesa 4 con contacto de cliente, otros pedidos de la misma mesa, y contextos de anónimo y de cliente.
- **WHEN** (Cuando) cada uno consulta `pedido(id)` pidiendo `estado`, `total`, `cliente` y `mesa { numero pedidos { id cliente } }`, de forma directa, con alias en los campos sensibles y dentro de un fragment.
- **THEN** (Entonces) en cada variante `cliente` y `mesa.pedidos` llegan en `null` con un error por campo (`UNAUTHENTICATED` para anónimo y `FORBIDDEN` para cliente) cuyo `path` señala el campo, la lectura de pedidos de la mesa no se invoca, y `estado`, `total` y `mesa.numero` llegan completos.

### Requirement: Respuesta parcial sin propagar el error

`Mesa.pedidos` y `Pedido.cliente` SHALL declararse anulables, para que el error de autorización anule solo ese campo y los campos públicos de la misma selección mantengan su valor. La respuesta SHALL ser HTTP 200 con `data` y `errors`, sin datos del campo protegido en ninguna parte del cuerpo.

#### Scenario: S30-CA-04 — Consulta mixta por HTTP

- **GIVEN** (Dado) la aplicación de la fábrica real, la base de test con dos pedidos de la mesa 4 (uno con el contacto `Caro`) y un mozo con sesión iniciada.
- **WHEN** (Cuando) un cliente sin cookie y luego el mozo envían por `POST /graphql` la misma operación nombrada con `estado`, `cliente` y `mesa { numero pedidos { id } }` del primer pedido.
- **THEN** (Entonces) el anónimo recibe HTTP 200 con `estado` y `mesa.numero`, `cliente` y `mesa.pedidos` en `null`, dos errores `UNAUTHENTICATED` y ningún rastro de `Caro` ni del ID del otro pedido en el cuerpo; el mozo recibe HTTP 200 sin `errors`, `cliente: "Caro"` y los dos pedidos de la mesa.

### Requirement: Pedidos de la mesa para el personal

Para ADMIN, BARISTA y MOZO, `Mesa.pedidos(estado, limit, offset)` SHALL devolver los pedidos de esa mesa que cumplan el filtro de estado, en orden de llegada y con la página de S28 aplicada después de filtrar; sin coincidencias SHALL devolver `[]`. `Pedido.cliente` SHALL devolver el contacto persistido o `null` si no hay.

#### Scenario: S30-CA-02 — Personal con filtro y página

- **GIVEN** (Dado) una mesa con cinco pedidos en distintos estados, uno de ellos con el contacto `Caro`, y contextos de admin, barista y mozo.
- **WHEN** (Cuando) cada uno pide `mesa { pedidos }` sin argumentos, con `estado: PENDIENTE`, con `limit: 2` y `offset: 1`, con un estado sin pedidos, y el `cliente` de cada pedido.
- **THEN** (Entonces) recibe exactamente los pedidos que corresponden en orden de ID ascendente, `[]` para el estado sin pedidos, `cliente: "Caro"` en el pedido que lo tiene y `null` en los demás, sin `errors`.

### Requirement: Límites sobre la relación real

Con `Mesa.pedidos` en el SDL, los límites de S27 y S28 SHALL seguir rechazando antes de ejecutar las consultas que navegan la relación recursiva o paginan fuera de rango, para cualquier rol.

#### Scenario: S30-CA-03 — Profundidad y paginación sobre la relación recursiva

- **GIVEN** (Dado) la aplicación de la fábrica real con el SDL que incluye `Mesa.pedidos`, un contexto de admin y resolvers instrumentados.
- **WHEN** (Cuando) envía `pedido { mesa { pedidos { mesa { pedidos { mesa { id } } } } } }` (7 niveles), la misma consulta con 6 niveles, y `pedido { mesa { pedidos(limit: 51) { id } } }`.
- **THEN** (Entonces) la de 7 niveles responde `GRAPHQL_VALIDATION_FAILED`, la de `limit: 51` responde `BAD_USER_INPUT`, ambas con HTTP 400 y sin ejecutar resolvers, y la de 6 niveles se ejecuta.

### Requirement: La autorización precede a la lectura

El control de rol de un campo protegido SHALL ejecutarse antes de invocar servicios o loaders de ese campo. Los servicios y loaders SHALL carecer de lógica de autorización propia y no SHALL invocarse cuando el control falla.

#### Scenario: S30-CA-05 — Envoltorio de resolvers protegidos

- **GIVEN** (Dado) un resolver de campo instrumentado envuelto con la protección por roles de personal y contextos de anónimo, cliente, mozo, barista y admin.
- **WHEN** (Cuando) se invoca el resolver envuelto con cada contexto.
- **THEN** (Entonces) anónimo y cliente reciben el error de su código sin que el resolver interno se ejecute, y mozo, barista y admin obtienen el resultado del resolver interno, que recibe los mismos argumentos.
