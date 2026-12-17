# F02 — Catálogo y filtros
## Why
El menú necesita pedir solo los campos que usa. El catálogo hoy solo existe por REST.
## What Changes
- Queries `productos(filtro, limit, offset)`, `producto(id)` y `variedades`.
- Reutiliza `catalogo.service.ts`; los comodines de la búsqueda pasan a tratarse como texto.
## Capabilities
### New Capabilities
- `catalogo-graphql`: lectura pública del catálogo con filtros.
## Impact
SDL, resolvers, Codegen y servicio de catálogo. `Producto.precio` se agrega en F03.