# F05 — Seguimiento de pedido

## Why

La funcionalidad 5 de la consigna pide que un cliente siga su pedido sin iniciar sesión: con el ID alcanza para ver el estado, los ítems y el total. Hoy eso solo existe por REST (`GET /api/pedidos/:id`), que además devuelve el contacto del cliente. F04 crea pedidos por GraphQL; F05 agrega la lectura pública con un contrato acotado, errores tipados y datos históricos coherentes, y es la base de la pantalla de seguimiento (C06).

## What Changes

- Agregar la consulta pública `pedido(id: ID!): Pedido`, que funciona sin sesión y devuelve estado, mesa (o `null` si es para retirar), ítems con cantidad y subtotal, total y fecha de creación.
- Rechazar un ID mal formado con `BAD_USER_INPUT` sin consultar la base, y responder `NOT_FOUND` con `pedido: null` para un ID válido que no existe.
- Mostrar el detalle histórico: subtotal con el precio unitario con que se vendió, total persistido, ítems en el orden en que se cargaron y productos visibles aunque después se hayan editado o dado de baja.
- Traducir los estados persistidos del TP4 (`abierto`, `preparando`, `listo`, `entregado`, `cancelado`) a `EstadoPedido`.
- Excluir del seguimiento público el contacto del cliente y la relación `Mesa.pedidos`, que S30 incorpora con autorización por campo.

## Capabilities

### New Capabilities

- `seguimiento-pedidos`: lectura pública de un pedido por su ID, con su detalle histórico y los errores de identificador.

### Modified Capabilities

Ninguna. `endpoint-graphql` y `limites-consultas-graphql` se aplican sin cambios: la consulta pasa por los límites de profundidad, costo y paginación de S27/S28.

## Impact

- SDL: `Query.pedido`. Los tipos `Pedido`, `Mesa`, `ItemPedido` y `EstadoPedido` los introduce F04 para `crearPedido`; F05 los reutiliza sin redefinirlos y solo completa lo que falte del contrato de lectura.
- Código: `src/graphql/resolvers/Query.ts`, resolvers de `Pedido` e `ItemPedido`, validador del ID en `src/graphql/validaciones/`, y en `src/services/pedidos.service.ts` una lectura de cabecera y otra de ítems ordenados. `obtenerConItems` sigue sirviendo a REST hasta C08.
- Datos: sin migraciones propias. Depende de la tabla `mesas`, la FK `pedidos.mesa_id` y el backfill que define F04.
- Pruebas: unitarios, resolvers con `executeOperation` e integración HTTP con PostgreSQL de test. Migra el caso TP4 `pedidos.test.ts` «GET /api/pedidos/:id devuelve el pedido con sus items».
- Dependencias: F04 integrado (tipos, mesas, creación) y F02/F03 (tipo `Producto` y su adaptador). Sin paquetes nuevos.
- Seguridad: el ID es secuencial y la lectura es pública por decisión de la consigna, así que el contrato expone solo datos no personales. S30 agrega el contacto y `Mesa.pedidos` con permisos.
