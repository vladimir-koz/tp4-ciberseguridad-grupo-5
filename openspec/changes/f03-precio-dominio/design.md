# Diseño F03
## SDL
```graphql
extend type Producto { precio: Int! }
```
(Se agrega el campo dentro de `type Producto`.)
## Decisiones
- `precioEnCentavos(producto)` llama a `calcularPrecio` con importes en centavos: misma fórmula, aritmética entera exacta.
- `precio` devuelve pesos enteros. Sin redondeo: un importe con centavos o mayor a 2147483647 es `INTERNAL_SERVER_ERROR` genérico.
- El subtotal histórico usa `pedido_items.precio_unitario`; se implementa y prueba en F04/F05, que incorporan `ItemPedido`.
## Errores
Importe no representable: `INTERNAL_SERVER_ERROR`.
## Riesgos
El cliente nunca envía precios.
