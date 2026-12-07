# F04 — Creación de pedidos

## Why

La consigna pide crear pedidos por GraphQL para una mesa existente o para retiro. El servicio REST calcula el precio con el dominio del catálogo, pero escribe cabecera e ítems con consultas independientes y todavía representa la mesa como texto libre.

## What Changes

- Incorporar la mutación pública `crearPedido` con validación Zod de 1 a 20 ítems y cantidades enteras de 1 a 20. Validar mesa habilitada cuando se informa y productos activos.
- Calcular el precio exclusivamente en el servidor y guardar en una transacción la cabecera, los ítems y sus precios unitarios de venta. Exponer `PENDIENTE` desde el estado persistido `abierto`, con total y subtotales `Int!` en pesos.
- Preparar una migración versionada para la tabla de mesas, la FK anulable `mesa_id` y su índice. Antes de aplicar restricciones o habilitar lecturas históricas, relevar importes, fechas, estados y mesas. Conservar los datos originales del TP4 y registrar incompatibilidades.

## Capabilities

### New Capabilities

- `creacion-pedidos` — alta pública de pedidos, validación, importes de venta, persistencia atómica y compatibilidad con datos del TP4.

### Modified Capabilities

Ninguna. Se aplican los contratos de transporte y límites GraphQL vigentes.

## Impact

- SDL y servicio de alta de pedidos, persistencia de mesas y banco de pruebas P04 en la futura fase de implementación. El diseño usa el dominio de precios existente y referencia `Producto` según el contrato que se apruebe e integre en F02/F03.
- Alcance limitado al alta y a la migración que esta necesita. Seguimiento, cola y transiciones, autorización de campos, loaders y UI se tratan en F05, F06, S30, F10 y C03 respectivamente.
- Los tipos y los contratos de servicio y resolvers compartidos se alinean con F05/F06 integrados en el `dev` remoto. Se mantiene `creadoEn: String!` condicionado al relevamiento de fechas. La disponibilidad de F02/F03 y el inventario real de mesas se verifican antes del RED. Si el relevamiento encuentra datos incompatibles, se registra el bloqueo sin alterar el histórico.
