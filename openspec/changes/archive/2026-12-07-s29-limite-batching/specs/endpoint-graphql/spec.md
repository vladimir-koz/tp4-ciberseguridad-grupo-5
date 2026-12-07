# S29 — Límite de batching HTTP en GraphQL

## ADDED Requirements

### Requirement: Una operación por solicitud HTTP

Si un `POST /graphql` cumple los requisitos de método, origen, tipo de medio y tamaño vigentes y su cuerpo JSON es un arreglo, el servidor SHALL rechazarlo antes de ejecutar cualquiera de sus elementos. SHALL responder HTTP 400 con `{"error":"Solicitud JSON inválida."}`. Con un objeto JSON válido, el servidor SHALL ejecutar únicamente la operación seleccionada, con `operationName` cuando el documento declare varias, sujeto a los límites de consultas vigentes.

#### Scenario: S29-CA-01 — Rechazo de arreglos JSON en el endpoint

- **GIVEN** (Dado) un cliente del mismo origen y cuerpos JSON dentro del límite vigente que son arreglos de cero, una o dos operaciones. En los arreglos con elementos, cada operación sería válida por separado.
- **WHEN** (Cuando) el cliente envía cada cuerpo por `POST /graphql` con `Content-Type: application/json`.
- **THEN** (Entonces) cada respuesta es HTTP 400 con el objeto `{"error":"Solicitud JSON inválida."}`. La respuesta carece de `data` y `errors`. Ninguna entrada llega a la ejecución GraphQL.

#### Scenario: S29-CA-02 — Selección de una operación en un documento con varias

- **GIVEN** (Dado) un cliente anónimo del mismo origen y un objeto JSON cuyo documento declara dos operaciones nombradas, válidas y dentro de los límites, con claves de respuesta distintas.
- **WHEN** (Cuando) el cliente envía el objeto por `POST /graphql` e indica la segunda operación en `operationName`.
- **THEN** (Entonces) recibe HTTP 200 y `data` contiene únicamente el resultado de la operación seleccionada. La respuesta carece de errores.
