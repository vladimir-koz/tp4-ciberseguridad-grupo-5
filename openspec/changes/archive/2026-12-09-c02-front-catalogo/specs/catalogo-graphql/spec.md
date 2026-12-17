# Descripción pública de producto

## ADDED Requirements

### Requirement: Descripción persistida del producto

`Producto` SHALL exponer `descripcion: String` con el valor persistido del producto en PostgreSQL. La descripción de la variedad SHALL conservar su significado y su campo vigente.

#### Scenario: C02-CA-02 — Descripción propia con o sin variedad

- **GIVEN** (Dado) un café, un producto de pastelería y un producto cuya descripción es nula
- **WHEN** (Cuando) se selecciona `Producto.descripcion` mediante las lecturas públicas de catálogo
- **THEN** (Entonces) se obtiene el texto propio de cada producto sin transformar, o `null` cuando la columna es nula. La tarjeta muestra la descripción disponible y omite su texto cuando recibe `null`
