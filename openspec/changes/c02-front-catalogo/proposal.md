# C02 — Catálogo y carrito del sitio público

## Why

El menú todavía lee el catálogo por REST y mantiene una lista fija de orígenes. C02 migra esas lecturas al contrato público GraphQL y conserva el recorrido de filtros y carrito que verificará E04 en el navegador.

## What Changes

- Consultar `productos` y `variedades` mediante C01, con operaciones nombradas, variables separadas y páginas compatibles con S28.
- Preservar las tarjetas, los controles de tipo, origen y texto, y el carrito persistido. Usar el importe de `Producto.precio` para las tarjetas y las líneas incorporadas desde el menú.
- Publicar `Producto.descripcion: String` como ampliación aditiva propuesta. El REST actual entrega esa descripción y la tarjeta la muestra, también en pastelería.
- Conservar el último menú válido y el carrito ante fallos o respuestas obsoletas. Representar datos y mensajes como texto bajo la CSP vigente.

## Capabilities

### New Capabilities

- `catalogo-carrito-web` — Lectura filtrada del menú público y carrito local con precios provistos por GraphQL.

### Modified Capabilities

- `catalogo-graphql` — Agrega la proyección anulable de la descripción persistida de cada producto.

## Impact

C02 usa C01, F02, F03 y S28. La implementación futura alcanza la entrada modular del sitio y la presentación del catálogo y del carrito, además del SDL y Codegen para la descripción. El envío de pedidos sigue en C03, autenticación y reseñas en C04, y seguimiento en C06. E04 ejecutará la aceptación en navegador con los fixtures compartidos que ya integró E05.
