# S30 — Ajuste de la proyección compartida de F04

## MODIFIED Requirements

### Requirement: Proyección compartida de pedidos e ítems

Los campos compartidos SHALL exponer los cinco estados del TP4 con su enum, los ítems en orden de ID y los importes de venta históricos representables en el SDL. La salida pública SHALL omitir el contacto: el campo `Pedido.cliente` que agrega S30 solo se resuelve para ADMIN, BARISTA o MOZO. Los productos de ítems existentes SHALL conservar su referencia aunque se den de baja del catálogo público.

#### Scenario: F04-CA-13 — Resolución compartida sin consultar una raíz de lectura

- **GIVEN** (Dado) cabeceras e ítems representables, los cinco estados conocidos, un producto dado de baja con una referencia histórica, y un histórico con texto de mesa sin normalizar.
- **WHEN** (Cuando) se ejercitan los adaptadores y resolvers de campo de `Pedido` e `ItemPedido` mediante sus interfaces compartidas.
- **THEN** (Entonces) los estados se traducen desde y hacia sus valores persistidos, el detalle disponible conserva el orden de ID y el precio de venta, la referencia al producto sigue resolviendo y el contacto persistido de la cabecera no aparece en la salida de los campos compartidos. Una mesa histórica pendiente produce un error interno controlado si se solicita el campo, sin presentarla como un retiro.
