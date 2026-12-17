# Compatibilidad del carrito al migrar el envío

## MODIFIED Requirements

### Requirement: Compatibilidad del carrito local

El carrito SHALL conservar su clave y la forma existente de las líneas guardadas, con controles para sumar, restar y quitar. Una adición desde una tarjeta válida SHALL identificar la línea por el ID del producto y usar el nombre y el precio que muestra esa tarjeta.

#### Scenario: C02-CA-06 — Carrito persistido y adición desde una tarjeta actual

- **GIVEN** (Dado) un carrito de una visita anterior y una tarjeta válida con el mismo ID
- **WHEN** (Cuando) se recarga la página, se cambia de filtro o se agrega otra unidad desde la tarjeta
- **THEN** (Entonces) las líneas y cantidades reaparecen al recargar y sobreviven al cambio de filtro. Al agregar desde la tarjeta se conserva una sola línea con su cantidad incrementada y se actualiza el unitario de esa línea al valor mostrado
- **AND** (Y) si el arreglo guardado combina líneas válidas e inválidas, se omiten solo las inválidas y se restauran las válidas con su orden y sus valores originales, incluidos los IDs numéricos del carrito anterior
- **AND** (Y) restar a cero y quitar eliminan la línea. El formulario público envía IDs de producto canónicos y cantidades enteras según F04. El endpoint REST existente conserva su contrato durante la transición
