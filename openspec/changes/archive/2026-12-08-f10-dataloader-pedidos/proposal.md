# F10 — DataLoader y N+1 en pedidos

## Why

La funcionalidad 10 de la consigna exige que una consulta de 20 pedidos con sus productos y sus mesas no haga una consulta SQL por ítem, que se resuelva con DataLoader y que un test cuente las consultas para demostrarlo. F05, F06 y S30 resuelven las relaciones de `Pedido` y `Mesa` campo por campo, con una lectura por elemento: la cola de la barra y el panel multiplican las consultas con cada pedido. F10 agrupa esas lecturas por petición sin cambiar el contrato público ni la autorización.

## What Changes

- Agregar `src/graphql/loaders.ts` con loaders por petición para ítems por pedido, productos por ID (incluidos los dados de baja), referencia de mesa por pedido y pedidos por mesa con sus argumentos de filtro y página.
- Crear un juego de loaders nuevo en cada petición, dentro del contexto de GraphQL, para que el caché nunca se comparta entre usuarios.
- Reemplazar las lecturas por elemento de `Pedido.items`, `ItemPedido.producto`, `Pedido.mesa` y `Mesa.pedidos` por los loaders, manteniendo la autorización de S30 antes de invocarlos.
- Agregar a los servicios lecturas por lote parametrizadas (`= ANY($1)`) que conservan el orden de las claves y devuelven vacío o `null` para las claves sin datos.
- Demostrar con un test que la misma selección de 1 y de 20 pedidos ejecuta la misma cantidad de consultas SQL, dentro de un presupuesto fijo.

## Capabilities

### New Capabilities

- `carga-agrupada-pedidos`: lectura agrupada por petición de las relaciones de pedidos, ítems, productos y mesas, con cantidad de consultas SQL independiente de la cantidad de pedidos.

### Modified Capabilities

Ninguna. `seguimiento-pedidos`, `cola-pedidos` y `autorizacion-por-campo` conservan sus requisitos; F10 cambia cómo se leen los datos, no qué se devuelve ni a quién.

## Impact

- Código: nuevo `src/graphql/loaders.ts`; `src/graphql/contexto.ts` agrega `loaders` al contexto; resolvers de `Pedido`, `ItemPedido` y `Mesa`; lecturas por lote en `pedidos.service.ts`, `catalogo.service.ts` y `mesas.service.ts` (referencias de mesa de F04).
- Dependencias: `dataloader@2.2.3` fijado (candidato P05), coordinando el lockfile con Vladimir.
- Pruebas: unitarios de las funciones de lote, resolvers con contextos separados y conteo de loaders invocados, e integración HTTP con PostgreSQL de test que cuenta las consultas reales.
- Dependencias de tareas: S30 integrado (y por él F04, F05 y F06). C07 y E05 se apoyan en la cola ya agrupada.
- Evidencia: el conteo de consultas alimenta la comparación REST vs. GraphQL de D03.
