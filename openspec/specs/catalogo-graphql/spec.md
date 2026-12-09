# catalogo-graphql Specification

## Purpose
Exponer el catálogo público de Cafetería Origen por GraphQL. Permitir consultar productos activos y sus variedades, combinar filtros de catálogo y recorrer los resultados en páginas de orden estable.

## Requirements

### Requirement: Catálogo público con filtros
El servidor SHALL exponer los productos activos y sus variedades, combinando filtros con consultas parametrizadas.

#### Scenario: F02-CA-01 — Catálogo y variedades
- **GIVEN** (Dado) el catálogo sembrado
- **WHEN** (Cuando) se piden `productos(limit: 50)` y `variedades`
- **THEN** (Entonces) aparecen los 20 productos activos y los tres orígenes con descripción

#### Scenario: F02-CA-02 — Filtros combinados
- **GIVEN** (Dado) filtros de tipo, origen y texto
- **WHEN** (Cuando) se consulta
- **THEN** (Entonces) los tres valores viajan como parámetros SQL

#### Scenario: F02-CA-03 — Detalle por ID
- **GIVEN** (Dado) un ID activo, uno inexistente o dado de baja y uno inválido
- **WHEN** (Cuando) se consulta `producto`
- **THEN** (Entonces) devuelve el producto, `null` y `BAD_USER_INPUT` respectivamente

#### Scenario: F02-CA-04 — Texto atípico
- **GIVEN** (Dado) un texto con comillas o comodines
- **WHEN** (Cuando) se filtra
- **THEN** (Entonces) se trata como dato literal sin ampliar resultados

#### Scenario: F02-CA-05 — Precio máximo antes de paginar
- **GIVEN** (Dado) precios variados
- **WHEN** (Cuando) se combina `precioMax` con `limit` y `offset`
- **THEN** (Entonces) primero filtra por precio de dominio y luego pagina en orden estable

#### Scenario: F02-CA-06 — Paginación fuera de rango
- **GIVEN** (Dado) la lista de productos
- **WHEN** (Cuando) se pide `limit: 51`
- **THEN** (Entonces) responde `BAD_USER_INPUT` sin consultar la base

### Requirement: Descripción persistida del producto

`Producto` SHALL exponer `descripcion: String` con el valor persistido del producto en PostgreSQL. La descripción de la variedad SHALL conservar su significado y su campo vigente.

#### Scenario: C02-CA-02 — Descripción propia con o sin variedad

- **GIVEN** (Dado) un café, un producto de pastelería y un producto cuya descripción es nula
- **WHEN** (Cuando) se selecciona `Producto.descripcion` mediante las lecturas públicas de catálogo
- **THEN** (Entonces) se obtiene el texto propio de cada producto sin transformar, o `null` cuando la columna es nula. La tarjeta muestra la descripción disponible y omite su texto cuando recibe `null`
