# F04 — Creación de pedidos

## Why

La consigna pide crear pedidos por GraphQL para una mesa existente o para retiro. El servicio REST calcula el precio con el dominio del catálogo, pero escribe cabecera e ítems con consultas independientes y todavía representa la mesa como texto libre.

## What Changes

- Incorporar la mutación pública `crearPedido` con validación Zod de 1 a 20 ítems y cantidades enteras de 1 a 20. Validar mesa habilitada cuando se informa y productos activos.
- Calcular el precio exclusivamente en el servidor y guardar en una transacción la cabecera, los ítems y sus precios unitarios de venta. Exponer `PENDIENTE` desde el estado persistido `abierto`, con total y subtotales `Int!` en pesos.
- Preparar una migración versionada para la tabla de mesas, la FK anulable `mesa_id` y su índice. Antes de aplicar restricciones o habilitar lecturas históricas, relevar importes, fechas, estados y mesas. Conservar los datos originales del TP4 y registrar incompatibilidades.
- Sembrar diez mesas académicas habilitadas, con números visibles del 1 al 10 e IDs enteros estables según el diseño. Asignar mesas históricas por coincidencia textual canónica y conservar textos ambiguos, nulos y pedidos sin evidencia de retiro. Las fixtures incluyen una mesa habilitada con ID distinto del número y otra deshabilitada.
- Verificar la migración exclusivamente en una instancia PostgreSQL descartable con fixtures del TP4 poblado y un rol de preparación separado. Emitir un diagnóstico agregado por categoría de incompatibilidad que preserve la privacidad y permita identificar los bloqueos de migración y lectura.

## Capabilities

### New Capabilities

- `creacion-pedidos` — alta pública de pedidos, validación, importes de venta, persistencia atómica y compatibilidad con datos del TP4.

### Modified Capabilities

Ninguna. Se aplican los contratos de transporte y límites GraphQL vigentes.

## Impact

- SDL y servicio de alta de pedidos, persistencia de mesas y banco de pruebas P04 en la futura fase de implementación. El diseño reutiliza el tipo `Producto` de F02 y el cálculo exacto de precios de F03.
- Alcance limitado al alta y a la migración que esta necesita. Seguimiento, cola y transiciones, autorización de campos, loaders y UI se tratan en F05, F06, S30, F10 y C03 respectivamente.
- Se conservan los tipos, interfaces de servicio y resolvers compartidos con F05/F06. Las lecturas históricas reutilizan el cálculo exacto sobre los importes persistidos y distinguen el retiro confirmado de la mesa histórica sin resolver. Se mantiene `creadoEn: String!` condicionado al relevamiento de fechas en las fixtures. Las incompatibilidades se registran preservando los valores originales.
