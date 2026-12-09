# Lectura pública de mesas habilitadas

## ADDED Requirements

### Requirement: Inventario de mesas para el alta

El servidor SHALL exponer `mesas(limit: Int, offset: Int): [Mesa!]!` como lectura pública de mesas habilitadas, ordenada por número visible y paginada según S28. Los campos públicos SHALL conservar el ID estable y el número vigente. Las reglas de autorización de `Mesa.pedidos` SHALL aplicarse desde esta raíz.

#### Scenario: C03-CA-02 — Páginas de mesas habilitadas y autorización por campo

- **GIVEN** (Dado) un catálogo con mesas habilitadas, una mesa deshabilitada y números que no coinciden con los IDs
- **WHEN** (Cuando) se consultan páginas públicas de mesas o se solicita el campo `Mesa.pedidos` en una de ellas sin sesión
- **THEN** (Entonces) las páginas devuelven solo mesas habilitadas, con ID estable y número visible, en orden ascendente de número. Límites u offsets fuera del rango S28 se rechazan con `BAD_USER_INPUT` antes de consultar datos
- **AND** (Y) `Mesa.pedidos` sigue protegido por S30. Una petición pública conserva la proyección permitida y recibe el error de autorización del campo sensible
