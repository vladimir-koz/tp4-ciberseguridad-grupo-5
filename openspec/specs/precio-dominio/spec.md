# precio-dominio Specification

## Purpose

Exponer el precio vigente de los productos de Cafetería Origen en pesos enteros mediante GraphQL, con el mismo cálculo exacto de dominio que se usa para filtrar el catálogo por precio máximo.

## Requirements

### Requirement: Precio calculado por el dominio
El servidor SHALL exponer en `Producto.precio` el resultado de `calcularPrecio` en pesos enteros, sin redondear.

#### Scenario: F03-CA-01 — Importes del TP4
- **GIVEN** (Dado) el catálogo
- **WHEN** (Cuando) se calcula el precio exacto
- **THEN** (Entonces) el espresso mediano Colombia vale 736000 centavos y cada producto coincide con `calcularPrecio`

#### Scenario: F03-CA-02 — Selección de solo el precio
- **GIVEN** (Dado) un producto
- **WHEN** (Cuando) se pide `precio` sin `gramosCafe`
- **THEN** (Entonces) devuelve solo `precio: 7360`

#### Scenario: F03-CA-04 — Importe no representable
- **GIVEN** (Dado) un producto cuyo precio tiene centavos
- **WHEN** (Cuando) se pide `precio`
- **THEN** (Entonces) responde `INTERNAL_SERVER_ERROR` sin redondear


#### Scenario: F03-CA-05 — Mismo cálculo al filtrar y al devolver
- **GIVEN** (Dado) un producto de 100 gramos a $0,07 por gramo y precio base cero
- **WHEN** (Cuando) se consulta con `precioMax: 7` y se pide `precio`
- **THEN** (Entonces) el producto aparece y su precio es `7`

## Verificación pendiente

F03-CA-03, sobre el subtotal histórico calculado con `pedido_items.precio_unitario`, queda pendiente de verificación en F04.
