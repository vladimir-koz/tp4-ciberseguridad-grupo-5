# F06 — Cola de pedidos

## Purpose

Permitir que el personal de Cafetería Origen consulte la cola de pedidos y los haga avanzar solo por transiciones de estado válidas, con permisos por rol y escrituras atómicas.

## ADDED Requirements

### Requirement: Lista de pedidos para el personal

`pedidos(mesaId, estado, limit, offset)` SHALL devolver los pedidos que cumplen todos los filtros indicados, ordenados por orden de llegada (ID ascendente), aplicando la página después de filtrar con los rangos de S28. Sin coincidencias SHALL devolver `[]`. Los filtros SHALL viajar como parámetros y nunca ampliar el resultado.

#### Scenario: F06-CA-01 — Filtros combinables, página y orden

- **GIVEN** (Dado) pedidos de prueba en dos mesas y en distintos estados, y una sesión de BARISTA.
- **WHEN** (Cuando) pide `pedidos` sin filtros, con `mesaId`, con `estado`, con ambos, con `limit: 2` y `offset: 2`, con una mesa sin pedidos y con un `mesaId` que contiene texto de inyección SQL enviado como variable.
- **THEN** (Entonces) cada respuesta contiene exactamente los pedidos que cumplen los filtros, en orden de ID ascendente y con la página aplicada después de filtrar; la mesa sin pedidos devuelve `[]` y el texto de inyección se rechaza por tipo sin devolver pedidos.

### Requirement: Roles de la lista de pedidos

`pedidos` SHALL exigir sesión con rol ADMIN, BARISTA o MOZO. Sin sesión SHALL responder `UNAUTHENTICATED` y con rol CLIENTE `FORBIDDEN`, sin consultar la base.

#### Scenario: F06-CA-07 — Matriz de roles de la lista

- **GIVEN** (Dado) contextos de anónimo, cliente, mozo, barista y admin.
- **WHEN** (Cuando) cada uno consulta `pedidos`.
- **THEN** (Entonces) anónimo recibe `UNAUTHENTICATED`, cliente `FORBIDDEN` y ninguno de los dos provoca lecturas; mozo, barista y admin reciben la lista.

### Requirement: Transiciones de estado permitidas

Las únicas transiciones válidas SHALL ser `PENDIENTE → EN_PREPARACION`, `EN_PREPARACION → LISTO`, `LISTO → ENTREGADO` y `PENDIENTE → CANCELADO`. Repetir el estado actual, saltear pasos, retroceder o salir de `ENTREGADO` o `CANCELADO` SHALL rechazarse.

#### Scenario: F06-CA-02 — Las 25 combinaciones de estado actual y siguiente

- **GIVEN** (Dado) los cinco estados del contrato.
- **WHEN** (Cuando) se evalúa cada par de estado actual y estado pedido.
- **THEN** (Entonces) solo las cuatro transiciones del requisito se admiten y las otras 21 se rechazan.

### Requirement: Cambio de estado por ADMIN o BARISTA

`cambiarEstadoPedido(id, estado)` SHALL exigir sesión con rol ADMIN o BARISTA y devolver el pedido con el nuevo estado. Una transición no permitida SHALL responder `BAD_USER_INPUT`, un ID mal formado `BAD_USER_INPUT` y un pedido inexistente `NOT_FOUND`. Sin sesión SHALL responder `UNAUTHENTICATED` y con otro rol `FORBIDDEN`, en ambos casos sin escribir.

#### Scenario: F06-CA-03 — Cambio válido y salto inválido

- **GIVEN** (Dado) contextos de ADMIN y de BARISTA y un pedido en `PENDIENTE`.
- **WHEN** (Cuando) cada uno lo pasa a `EN_PREPARACION` y luego intenta llevar un pedido `PENDIENTE` directamente a `LISTO`.
- **THEN** (Entonces) el cambio válido devuelve el pedido con `estado: EN_PREPARACION` y el salto responde `BAD_USER_INPUT` con un mensaje en castellano.

#### Scenario: F06-CA-04 — Roles sin permiso y pedido inexistente

- **GIVEN** (Dado) contextos de anónimo, cliente y mozo, y un contexto de barista.
- **WHEN** (Cuando) los tres primeros intentan cambiar el estado de un pedido existente y la barista intenta cambiar uno inexistente con un ID válido.
- **THEN** (Entonces) anónimo recibe `UNAUTHENTICATED`, cliente y mozo `FORBIDDEN`, el servicio no se invoca en ninguno de esos casos, y la barista recibe `NOT_FOUND`.

### Requirement: Escritura atómica del estado

El cambio de estado SHALL aplicarse en una única actualización condicionada al estado de origen permitido, de modo que entre cambios simultáneos sobre el mismo pedido solo prospere uno compatible y el estado persistido coincida con el cambio aceptado.

#### Scenario: F06-CA-05 — Cambios simultáneos incompatibles

- **GIVEN** (Dado) un pedido en `PENDIENTE` en la base de test.
- **WHEN** (Cuando) se lanzan a la vez el cambio a `EN_PREPARACION` y el cambio a `CANCELADO`, repitiendo el experimento con pedidos nuevos.
- **THEN** (Entonces) en cada repetición exactamente uno de los cambios se acepta, el otro recibe el rechazo de transición y el estado persistido es el del cambio aceptado.

### Requirement: Estados persistidos conocidos

Los estados persistidos SHALL traducirse en ambos sentidos con el mapa `abierto/PENDIENTE`, `preparando/EN_PREPARACION`, `listo/LISTO`, `entregado/ENTREGADO` y `cancelado/CANCELADO`. Una migración SHALL restringir la columna a esos valores; si encuentra otros, SHALL detenerse sin modificar datos.

#### Scenario: F06-CA-06 — Mapa de estados y relevamiento de la migración

- **GIVEN** (Dado) los cinco valores conocidos, un valor histórico desconocido y dos bases de test: una solo con estados conocidos y otra con una fila en estado desconocido.
- **WHEN** (Cuando) se traducen los valores y se aplica la migración de estados sobre cada base.
- **THEN** (Entonces) los conocidos se traducen en ambos sentidos y el desconocido produce un error sin código público; la primera base queda con la restricción y rechaza un estado nuevo fuera del mapa, y en la segunda la migración se detiene sin cambiar la fila.

### Requirement: Cola y cambio de estado por la frontera HTTP

La lista y el cambio de estado SHALL funcionar por `POST /graphql` con la cookie de sesión del TP4, desde el mismo origen.

#### Scenario: F06-CA-08 — Barista por HTTP

- **GIVEN** (Dado) la aplicación de la fábrica real, la base de test con un pedido en `PENDIENTE` y una barista con sesión iniciada.
- **WHEN** (Cuando) pide la cola con `estado: PENDIENTE` y luego envía `cambiarEstadoPedido` a `EN_PREPARACION` con el ID en variables.
- **THEN** (Entonces) ambas respuestas son HTTP 200 sin `errors`, la cola contiene el pedido y el estado queda persistido como `preparando`.
