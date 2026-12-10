# Delta — sesion-resenas-web

## MODIFIED Requirements

### Requirement: Convivencia con catálogo, pedidos y transporte vigente

El sitio SHALL mantener catálogo, carrito y creación de pedidos mientras migra sesión y reseñas a C01. SHALL conservar la carga de módulos del mismo origen, los controles de F01, F07 y F08.

#### Scenario: C04-CA-07 — Publicación GraphQL y compatibilidad del sitio

- **GIVEN** (Dado) el menú de C02, un pedido de C03 y la sección de reseñas
- **WHEN** (Cuando) se consulta, autentica o publica desde el sitio
- **THEN** (Entonces) las lecturas y mutaciones de sesión y reseñas usan el cliente común, con operaciones nombradas, variables separadas y credenciales same-origin
- **AND** (Y) el pedido conserva su resultado e ID público. El catálogo y el carrito siguen operativos. El sitio no usa los endpoints REST de sesión o reseñas ni pide un token REST para esas operaciones
