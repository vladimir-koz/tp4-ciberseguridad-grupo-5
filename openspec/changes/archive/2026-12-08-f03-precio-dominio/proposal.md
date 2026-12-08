# F03 — Precio del dominio
## Why
La API y el front deben usar el precio de `calcularPrecio` sin recalcularlo, y F04 necesita el importe exacto.
## What Changes
- Campo `Producto.precio: Int!` y función `precioEnCentavos` para F04.
## Capabilities
### New Capabilities
- `precio-dominio`: precio vigente del catálogo.
## Impact
SDL, `Producto.ts`, `src/catalogo.ts` y Codegen. Depende de F02.