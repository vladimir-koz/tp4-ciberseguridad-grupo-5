# S28 — Costo y paginación

## ADDED Requirements

### Requirement: Rangos de paginación

Toda lista con argumentos `limit` y `offset`, raíz o anidada, SHALL aceptar `limit` entero de 1 a 50 y `offset` entero de 0 a 10.000. Omitir un argumento o enviarlo como `null` SHALL equivaler a `limit` 20 y `offset` 0. Un valor fuera de rango, literal o por variable, SHALL rechazar la operación con `BAD_USER_INPUT` y HTTP 400 antes de ejecutar resolvers.

#### Scenario: S28-CA-04 — Bordes de los argumentos de paginación

- **GIVEN** (Dado) los pares de entrada `limit` ausente, `null`, 1, 50, 0, 51 y -1, y `offset` ausente, `null`, 0, 10.000, 10.001 y -1.
- **WHEN** (Cuando) se leen con la lectura común de paginación.
- **THEN** (Entonces) ausente o `null` devuelven 20 para `limit` y 0 para `offset`; `limit` 1 y 50 y `offset` 0 y 10.000 se aceptan tal cual; `limit` 0, 51 y -1 y `offset` 10.001 y -1 producen `BAD_USER_INPUT` con un mensaje en castellano sin eco del valor.

#### Scenario: S28-CA-05 — Paginación fuera de rango en una lista anidada

- **GIVEN** (Dado) un servidor de prueba con un esquema controlado de pedidos y mesas, la configuración de seguridad de la aplicación y resolvers instrumentados.
- **WHEN** (Cuando) se ejecuta una operación con `limit: 51` en una lista anidada y otra con `offset` de 10.001 enviado por variable.
- **THEN** (Entonces) ambas responden `BAD_USER_INPUT` con HTTP 400, sin `data` y con cero llamadas a los resolvers, aunque su costo estimado esté dentro del presupuesto.

### Requirement: Costo estimado por operación

Antes de ejecutar, el servidor SHALL estimar el costo de la operación seleccionada: cada campo vale 1 más el costo de su subselección multiplicado por su cardinalidad. La cardinalidad de una lista es su `limit` efectivo, o 20 si no se pagina; la de un campo no lista es 1. `__typename` vale 0, los alias suman por separado y los fragments se expanden.

#### Scenario: S28-CA-01 — Ponderación por cardinalidad con alias, fragments, variables y valores por defecto

- **GIVEN** (Dado) el esquema controlado y operaciones con una lista sin `limit`, con `limit` literal, con `limit` por variable con y sin valor por defecto en la definición de la variable, con dos alias de la misma lista y con la misma selección dentro de un fragment.
- **WHEN** (Cuando) se calcula el costo de cada operación.
- **THEN** (Entonces) cada resultado coincide con el valor calculado a mano según la regla del requisito, el fragment no altera el costo, los alias lo suman y solo cuenta la operación seleccionada por `operationName`.

### Requirement: Rechazo por costo excedido

Una operación cuyo costo estimado supere 5.000 SHALL rechazarse antes de ejecutar con `extensions.code` igual a `TOO_MANY_REQUESTS`, HTTP 400, mensaje público en castellano sin eco del documento ni del costo calculado, sin `data` y sin ejecutar resolvers. Una operación de costo hasta 5.000 SHALL continuar su ejecución normal.

#### Scenario: S28-CA-02 — Costo excedido con profundidad válida

- **GIVEN** (Dado) el servidor de prueba con el esquema controlado, la configuración de seguridad de la aplicación y resolvers instrumentados, y una operación de profundidad 6 o menor que, con alias y `limit: 50` en listas anidadas, supera el presupuesto.
- **WHEN** (Cuando) se ejecuta esa operación y luego la misma operación con `limit` reducido hasta quedar dentro del presupuesto.
- **THEN** (Entonces) la primera responde `TOO_MANY_REQUESTS` sin `data` y con cero llamadas a los resolvers, y la segunda se ejecuta y devuelve `data`.

#### Scenario: S28-CA-06 — Límite de costo activo en el endpoint real

- **GIVEN** (Dado) la aplicación construida por la fábrica real con el SDL versionado, en el entorno de test donde la introspección está habilitada, una consulta de introspección de 6 niveles con costo mayor que 5.000 y la consulta de introspección de 6 niveles de S27-CA-06, cuyo costo es menor.
- **WHEN** (Cuando) un cliente del mismo origen las envía por `POST /graphql` con JSON.
- **THEN** (Entonces) la costosa recibe HTTP 400 con `TOO_MANY_REQUESTS`, un mensaje en castellano sin eco y sin `data`, y la otra recibe HTTP 200 con `data`.

### Requirement: Selecciones legítimas dentro del presupuesto

Las selecciones previstas por el contrato compartido para la cola de la barra (hasta 20 pedidos por estado, dos estados en una operación) y para la lectura de 20 pedidos con ítems, productos, variedades y mesas de F10 SHALL quedar dentro del presupuesto de costo.

#### Scenario: S28-CA-03 — Cola de la barra y consulta de F10

- **GIVEN** (Dado) el esquema controlado que replica los tipos del contrato compartido, la operación de la barra con dos alias de `pedidos` por estado con la página por defecto y la operación de F10 con `limit: 20`.
- **WHEN** (Cuando) se calcula su costo.
- **THEN** (Entonces) ambas quedan por debajo de 5.000 y coinciden con los valores documentados en el diseño.
