# Delta — preparacion-e2e

## MODIFIED Requirements

### Requirement: Revocación de sesiones restauradas

Cada reset o siembra confirmados SHALL invalidar las sesiones existentes en la instancia que sirve esa base de pruebas. Las preparaciones rechazadas o revertidas SHALL conservar la sesión vigente.

#### Scenario: E03-CA-06 — Identidad consistente tras la preparación

- **GIVEN** (Dado) sesiones válidas de la instancia, incluidas sesiones con cookies almacenadas en un navegador
- **WHEN** (Cuando) una preparación termina con éxito o se revierte
- **THEN** (Entonces) tras el éxito las cookies viejas dejan de identificar usuarios por GraphQL, y el siguiente login con una cuenta sembrada emite una sesión nueva. Tras un rechazo o rollback la sesión original sigue siendo válida
