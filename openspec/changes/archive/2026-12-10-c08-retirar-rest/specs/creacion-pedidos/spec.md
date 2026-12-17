# Delta — creacion-pedidos

## MODIFIED Requirements

### Requirement: Migración compatible con pedidos del TP4

La migración SHALL conservar filas, fechas, estados, textos de mesa, cantidades e importes del TP4. SHALL crear `mesas` y una FK `mesa_id` anulable e indexada, y asignarla únicamente a coincidencias aprobadas. Un texto histórico sin asociación SHALL quedar identificable como pendiente. Los retiros confirmados SHALL distinguirse de los históricos sin información de mesa.

#### Scenario: F04-CA-08 — Migración versionada sobre una base poblada

- **GIVEN** (Dado) una base TP4 con fechas válidas, un pedido histórico de más de 20 ítems, una mesa con coincidencia aprobada, un texto sin coincidencia y un pedido sin dato histórico de mesa.
- **WHEN** (Cuando) se aplica la migración con el rol autorizado, se verifica el catálogo de mesas con el rol operativo y se crea un retiro por GraphQL.
- **THEN** (Entonces) existen la FK anulable y el índice, se exige una fecha válida y solo se vincula la coincidencia aprobada y se conservan las filas previas, incluidos sus IDs, importes, orden y textos. El retiro nuevo se distingue del histórico sin dato y devuelve `mesa: null`. El rol operativo puede leer mesas y carece de permisos de DDL y de escritura sobre el catálogo. Las proyecciones consultables pasan por GraphQL.
