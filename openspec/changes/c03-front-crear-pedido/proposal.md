# C03 — Envío de pedidos del sitio público

## Why

C02 ya integró el menú y el carrito por GraphQL. El formulario aún envía el pedido al REST del TP4 y recibe un número de mesa como texto. F04 recibe el ID estable de una mesa habilitada o un retiro y calcula el importe de la venta en el servidor. El sitio necesita leer qué mesas puede ofrecer y mostrar el resultado confirmado por F04.

## What Changes

- Enviar el pedido con la operación nombrada `CrearPedido` a través de C01. Conservar el contacto opcional, el carrito y los controles del catálogo.
- Agregar la lectura pública paginada `Query.mesas` para ofrecer los IDs reales y números visibles de mesas habilitadas. El SDL actual permite identificar la mesa de un pedido después de crearlo. La lectura propuesta resuelve la selección previa y requiere revisión del contrato en el PR de SPEC. Conserva `NuevoPedidoInput`, `Mesa` y la autorización de campos de S30.
- Impedir envíos simultáneos desde el formulario. Conservar el carrito y los datos del formulario ante rechazo o respuesta incierta. Vaciar el carrito al confirmar el alta y mostrar el ID público, la modalidad y el total devueltos por el servidor.

## Capabilities

### New Capabilities

- `envio-pedido-web` — Alta de pedidos para retiro o mesa desde el sitio público, con recuperación ante errores y confirmación de la venta.

### Modified Capabilities

- `creacion-pedidos` — Agrega la lectura acotada de mesas habilitadas que F04 dejó para el consumidor.
- `catalogo-carrito-web` — Actualiza la entrega de IDs y cantidades del carrito al nuevo transporte del formulario. La API REST de pedidos conserva su comportamiento durante la transición.

## Impact

El cambio alcanza el esquema común y sus tipos generados, la lectura de mesas sobre la tabla de F04, el formulario público y sus pruebas. No requiere migraciones ni nuevas dependencias. La especificación de C03 y su PR deben aprobar la nueva lectura antes de comenzar RED. Las rutas REST, las reseñas y la autenticación mantienen su alcance. El ID confirmado queda visible para C06 y la aceptación completa en navegador sigue a cargo de E04.
