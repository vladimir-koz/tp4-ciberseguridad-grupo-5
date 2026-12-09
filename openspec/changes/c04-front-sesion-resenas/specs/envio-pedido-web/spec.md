# Convivencia de pedidos y reseñas GraphQL

## MODIFIED Requirements

### Requirement: Convivencia del formulario con el sitio

El formulario SHALL funcionar como parte del módulo del sitio bajo la CSP vigente. La migración SHALL conservar el catálogo y el carrito de C02, las operaciones de sesión y reseñas de C04 y los contratos del servidor REST.

#### Scenario: C03-CA-06 — Convivencia y presentación segura

- **GIVEN** (Dado) el sitio público con su catálogo y reseñas actuales
- **WHEN** (Cuando) se usa el formulario de pedido y después se consulta o publica una reseña
- **THEN** (Entonces) la mutación de pedidos viaja por C01 y el formulario sigue cargando en el mismo origen. Los mensajes se presentan como texto. La lectura pública y la publicación de reseñas con sesión vigente usan C01 y los contratos de C04
- **AND** (Y) el endpoint REST de pedidos conserva su contrato para otros consumidores durante la transición
