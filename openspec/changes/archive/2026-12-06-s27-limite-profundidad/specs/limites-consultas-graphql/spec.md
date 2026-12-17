# S27 — Límites de consultas GraphQL

## Purpose

Proteger al servidor de documentos GraphQL estructuralmente abusivos, rechazándolos antes de ejecutar resolvers o consultar la base de datos.

## ADDED Requirements

### Requirement: Profundidad máxima de seis niveles

El servidor SHALL rechazar todo documento GraphQL que contenga una selección de más de 6 niveles de campos y SHALL aceptar, en lo que respecta a profundidad, los documentos de hasta 6 niveles. El campo raíz cuenta como nivel 1 y cada subselección de campo suma un nivel. Los alias no modifican la profundidad.

#### Scenario: S27-CA-01 — Borde de profundidad con selecciones directas

- **GIVEN** (Dado) un esquema con una relación recursiva entre pedido y mesa, y dos operaciones idénticas salvo por un nivel: `pedido { mesa { pedidos { mesa { pedidos { id } } } } }` (6 niveles) y `pedido { mesa { pedidos { mesa { pedidos { mesa { id } } } } } }` (7 niveles).
- **WHEN** (Cuando) el servidor valida cada documento.
- **THEN** (Entonces) el documento de 6 niveles queda sin errores de profundidad y el de 7 niveles se rechaza con un error de profundidad en castellano que no repite el texto de la consulta.

#### Scenario: S27-CA-03 — Ramas, alias, operaciones y `__typename`

- **GIVEN** (Dado) documentos con varias ramas de distinta profundidad, alias sobre la rama más profunda, una rama cuyo único campo en el nivel 7 es `__typename` (`pedido { mesa { pedidos { mesa { pedidos { mesa { __typename } } } } } }`), y un documento con dos operaciones donde solo una supera el límite.
- **WHEN** (Cuando) el servidor valida cada documento.
- **THEN** (Entonces) cuenta la rama más profunda, los alias no evitan el rechazo, `__typename` no suma niveles y el documento con una operación excedida se rechaza completo aunque la operación seleccionada no lo exceda.

### Requirement: Profundidad sobre los campos efectivos de los fragments

El servidor SHALL calcular la profundidad sobre los campos efectivos después de expandir fragments nombrados e inline. Un spread o un fragment inline no suma niveles por sí mismo; sus campos cuentan en el nivel donde se insertan.

#### Scenario: S27-CA-02 — Borde de profundidad mediante fragments anidados

- **GIVEN** (Dado) las mismas selecciones de 6 y 7 niveles de S27-CA-01, repartidas en fragments nombrados anidados y en fragments inline.
- **WHEN** (Cuando) el servidor valida cada documento.
- **THEN** (Entonces) el de 6 niveles efectivos queda sin errores de profundidad y el de 7 niveles efectivos se rechaza igual que sin fragments.

### Requirement: Validación acotada ante fragments problemáticos

La validación de profundidad SHALL terminar sin error interno y en tiempo acotado aun cuando el documento contenga fragments cíclicos o fragments reutilizados muchas veces. Un documento con fragments cíclicos SHALL rechazarse.

#### Scenario: S27-CA-04 — Fragments cíclicos y reutilizados

- **GIVEN** (Dado) un documento con un fragment que se incluye a sí mismo a través de la relación recursiva, y otro documento válido de 6 niveles que reutiliza en cadena el mismo fragment varias veces por nivel.
- **WHEN** (Cuando) el servidor valida cada documento con las reglas estándar de GraphQL y la regla de profundidad.
- **THEN** (Entonces) el documento cíclico se rechaza sin desbordar la pila ni lanzar excepciones, y el documento con fragments reutilizados se valida sin errores y dentro del tiempo límite del test.

### Requirement: Rechazo previo a la ejecución

Un documento rechazado por profundidad SHALL responderse como error de validación GraphQL: HTTP 400, `errors[].extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`, mensaje público en castellano sin eco del documento, sin `data` y sin ejecutar ningún resolver.

#### Scenario: S27-CA-05 — Resolver sin ejecutar en un servidor con la configuración de validación

- **GIVEN** (Dado) un servidor Apollo de prueba con el esquema recursivo controlado, la misma configuración de validación que usa la aplicación y un resolver de `pedido` instrumentado para contar llamadas.
- **WHEN** (Cuando) se ejecuta la operación de 7 niveles y luego la de 6 niveles.
- **THEN** (Entonces) la de 7 niveles responde `GRAPHQL_VALIDATION_FAILED`, sin `data` y con cero llamadas al resolver, y la de 6 niveles se ejecuta y devuelve `data`.

#### Scenario: S27-CA-06 — Límite activo en el endpoint real

- **GIVEN** (Dado) la aplicación construida por la fábrica real con el SDL versionado, en el entorno de test donde la introspección está habilitada, y dos consultas de introspección de 6 y 7 niveles (`__schema { types { fields { type { ofType { … } } } } }`).
- **WHEN** (Cuando) un cliente del mismo origen las envía por `POST /graphql` con JSON.
- **THEN** (Entonces) la de 7 niveles recibe HTTP 400 con `GRAPHQL_VALIDATION_FAILED`, un mensaje en castellano sin eco de la consulta y sin `data`, y la de 6 niveles recibe HTTP 200 con `data`.

### Requirement: Selecciones legítimas dentro del límite

Las selecciones previstas por el contrato compartido para la cola de la barra y para la lectura de 20 pedidos con ítems, productos, variedades y mesas SHALL quedar dentro del límite de profundidad.

#### Scenario: S27-CA-07 — Cola de la barra y consulta de F10

- **GIVEN** (Dado) un esquema controlado que replica los tipos `Pedido`, `Mesa`, `ItemPedido`, `Producto` y `Variedad` del contrato compartido, la selección de la barra (pedidos con estado, mesa e ítems con producto) y la selección de F10 (20 pedidos con total, mesa e ítems con subtotal, producto, precio y variedad).
- **WHEN** (Cuando) el servidor valida ambas selecciones.
- **THEN** (Entonces) ninguna recibe errores de profundidad.
