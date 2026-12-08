# F05 — Seguimiento de pedidos

## Purpose

Permitir que cualquier cliente, sin iniciar sesión, consulte el estado y el detalle de un pedido conociendo su ID, sin exponer datos personales.

## ADDED Requirements

### Requirement: Seguimiento público por ID

La consulta `pedido(id)` SHALL responder sin sesión y con cualquier rol el pedido persistido con ese ID: `id`, `estado`, `mesa` (`id` y `numero`), `items` (`producto`, `cantidad`, `subtotal`), `total` y `creadoEn` en ISO 8601 UTC. La respuesta SHALL contener solo los campos seleccionados y ningún dato de contacto del cliente.

#### Scenario: F05-CA-01 — Pedido existente consultado por un anónimo

- **GIVEN** (Dado) el pedido de ejemplo de la consigna ya persistido para la mesa 4, con dos espressos medianos de Colombia y un muffin por $17.220, y un cliente sin cookie de sesión.
- **WHEN** (Cuando) consulta `pedido(id)` con su ID seleccionando estado, mesa, ítems, total y fecha.
- **THEN** (Entonces) recibe `estado: PENDIENTE`, `mesa.numero: 4`, dos ítems con cantidades 2 y 1 y subtotales 14.720 y 2.500, `total: 17220` y `creadoEn` en formato ISO 8601 UTC, sin `errors`.

#### Scenario: F05-CA-03 — Pedido para retirar

- **GIVEN** (Dado) un pedido persistido sin mesa (para retirar en la barra).
- **WHEN** (Cuando) un anónimo lo consulta por ID.
- **THEN** (Entonces) recibe `mesa: null` y el resto del detalle (estado, ítems y total) completo, sin `errors`.

### Requirement: Identificadores inválidos o inexistentes

Un ID que no sea un entero positivo del rango de `integer` de PostgreSQL (1 a 2.147.483.647, en decimal sin signo ni ceros a la izquierda) SHALL producir `BAD_USER_INPUT` sin consultar la base. Un ID válido sin pedido SHALL producir `NOT_FOUND`. En ambos casos `data.pedido` SHALL ser `null` y el mensaje, en castellano, SHALL omitir el ID recibido.

#### Scenario: F05-CA-02 — ID mal formado e ID inexistente

- **GIVEN** (Dado) los IDs `"abc"`, `"0"`, `"-1"`, `"1.5"`, `"007"`, `""` y `"2147483648"`, y un ID válido sin pedido asociado.
- **WHEN** (Cuando) un anónimo consulta `pedido(id)` con cada uno.
- **THEN** (Entonces) los mal formados responden `BAD_USER_INPUT` sin invocar la lectura de pedidos, el inexistente responde `NOT_FOUND`, todos devuelven `data.pedido: null` con HTTP 200 y ningún mensaje contiene el ID enviado.

### Requirement: Detalle histórico de los ítems

El `subtotal` de cada ítem SHALL calcularse con el precio unitario guardado al crear el pedido multiplicado por la cantidad, y `total` SHALL ser el importe persistido del pedido. Los ítems SHALL listarse en el orden en que se cargaron y conservar su producto aunque luego se haya editado o dado de baja.

#### Scenario: F05-CA-04 — Pedido anterior a un cambio de precio y a una baja lógica

- **GIVEN** (Dado) un pedido persistido con dos ítems y, después de crearlo, un cambio de precio en el producto del primero y la baja lógica del producto del segundo.
- **WHEN** (Cuando) un anónimo consulta el pedido seleccionando el nombre del producto, la cantidad y el subtotal de cada ítem y el total.
- **THEN** (Entonces) los subtotales y el total coinciden con los importes del momento de la venta, ambos ítems aparecen con su producto identificable y en el orden de carga.

### Requirement: Estados persistidos expuestos como `EstadoPedido`

Los estados guardados por el TP4 SHALL exponerse con el enum del contrato: `abierto` como `PENDIENTE`, `preparando` como `EN_PREPARACION`, `listo` como `LISTO`, `entregado` como `ENTREGADO` y `cancelado` como `CANCELADO`.

#### Scenario: F05-CA-05 — Traducción de los cinco estados

- **GIVEN** (Dado) los cinco valores persistidos del TP4.
- **WHEN** (Cuando) se traducen al estado del API.
- **THEN** (Entonces) cada uno se convierte en el valor del enum indicado en el requisito, sin pérdida ni ambigüedad.

### Requirement: Seguimiento por la frontera HTTP

El seguimiento SHALL funcionar por `POST /graphql` desde el mismo origen sin cookie de sesión, con las protecciones de transporte de F01 y los límites de S27/S28 activos.

#### Scenario: F05-CA-06 — Consulta anónima por HTTP

- **GIVEN** (Dado) la aplicación de la fábrica real, la base de test con un pedido creado y un cliente sin cookie.
- **WHEN** (Cuando) envía la operación nombrada `SeguirPedido` con el ID en variables por `POST /graphql` con JSON.
- **THEN** (Entonces) recibe HTTP 200 con el estado, los ítems y el total del pedido, sin `errors` y sin ningún campo que no haya seleccionado.
