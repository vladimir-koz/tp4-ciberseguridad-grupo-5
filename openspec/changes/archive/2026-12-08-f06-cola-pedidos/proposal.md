# F06 — Cola de pedidos y transiciones de estado

## Why

La funcionalidad 6 de la consigna reserva al personal la lista de pedidos y el cambio de estado, y exige que solo se permitan las transiciones válidas. En REST, `GET /api/pedidos` y `PATCH /api/pedidos/:id/estado` no exigen sesión ni rol y aceptan cualquier texto como estado. F06 lleva esas operaciones a GraphQL con autorización en el resolver, una máquina de estados explícita y una escritura atómica. Es la base de la cola de la barra (C07), del panel (C05) y de S30/F10.

## What Changes

- Agregar `pedidos(mesaId, estado, limit, offset)` para ADMIN, BARISTA y MOZO, con filtros combinables, paginación de S28 y orden estable de llegada.
- Agregar `cambiarEstadoPedido(id, estado)` para ADMIN y BARISTA, que solo admite `PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO` y `PENDIENTE → CANCELADO`; cualquier otra transición devuelve `BAD_USER_INPUT`.
- Aplicar el cambio con una actualización condicional atómica, para que dos cambios simultáneos incompatibles no dejen un estado inválido.
- Devolver `UNAUTHENTICATED` sin sesión, `FORBIDDEN` con un rol insuficiente y `NOT_FOUND` para un pedido inexistente cuando el solicitante está autorizado.
- Relevar los estados persistidos y restringir la columna a los cinco valores conocidos, sin inventar valores para filas desconocidas.
- Incorporar el helper de autorización por rol que reutilizan S30, F07 y F09.

## Capabilities

### New Capabilities

- `cola-pedidos`: lista de pedidos para el personal, transiciones de estado permitidas, control de roles y persistencia atómica del estado.

### Modified Capabilities

Ninguna. El seguimiento público (`seguimiento-pedidos`, F05) y los límites de S27/S28 se aplican sin cambios.

## Impact

- SDL: `Query.pedidos` y `Mutation.cambiarEstadoPedido`. Reutiliza `Pedido` y `EstadoPedido` de F04/F05.
- Código: `src/services/pedidos.service.ts` (`listarParaPersonal` con filtros y página, `cambiarEstadoAtomico` condicional), nuevo `src/services/estados-pedido.ts` (transiciones; el mapa de estados es el de F04), nuevo `src/graphql/autorizacion.ts` (`exigirRol`), validadores en `src/graphql/validaciones/pedidos.ts`, `Query.ts` y `Mutation.ts`.
- Datos: migración que releva los estados y agrega una restricción `CHECK`, dentro del mecanismo de migraciones que introduce F04.
- REST: `listar` y `cambiarEstado` quedan sin cambios para las rutas REST hasta C08. La falta de autorización de esas rutas es un hallazgo previo a esta migración, informado aparte.
- Pruebas: unitarios, resolvers con contextos de anónimo, cliente, mozo, barista y admin, e integración con PostgreSQL de test (filtros, concurrencia, migración y frontera HTTP). Migra los casos TP4 de listado, cambio de estado y filtro de mesa con SQL.
- Dependencias: F05 integrado (lectura de `Pedido`) y F08 para la sesión por GraphQL en la prueba HTTP. Sin paquetes nuevos.
