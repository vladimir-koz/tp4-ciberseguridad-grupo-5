# Diseño F03
## SDL
```graphql
extend type Producto { precio: Int! }
```
(Se agrega el campo dentro de `type Producto`.)
## Decisiones
- `precioEnCentavos(producto)` llama a `calcularPrecio` con importes en centavos: misma fórmula, aritmética entera exacta.
- `Producto.precio` y el filtro `precioMax` usan `precioEnCentavos`. No se duplica la fórmula.
- `precio` devuelve pesos enteros. Sin redondeo: un importe con centavos o mayor a 2147483647 es `INTERNAL_SERVER_ERROR` genérico.
## Pendiente
F03-CA-03 (subtotal histórico) queda pendiente de verificación hasta implementar F04, que incorpora `ItemPedido`. Usará `pedido_items.precio_unitario`.
## Errores
Importe no representable: `INTERNAL_SERVER_ERROR`.
## Riesgos
El cliente nunca envía precios.