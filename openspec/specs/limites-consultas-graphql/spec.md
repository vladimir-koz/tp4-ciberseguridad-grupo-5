# limites-consultas-graphql Specification

## Purpose
Proteger al servidor de documentos GraphQL estructuralmente abusivos, rechazándolos antes de ejecutar resolvers o consultar la base de datos.

## Requirements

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

### Requirement: Presupuesto de alias de la operación seleccionada

Apollo SHALL admitir hasta cinco alias en la operación seleccionada. Cada campo con alias suma una unidad, incluyendo campos anidados y ramas condicionales. Los fragments nombrados e inline aportan por cada expansión. El conteo excluye las demás operaciones y los fragments que la operación seleccionada no referencia.

#### Scenario: S26-CA-01 — Bordes, fragments y operación seleccionada

- **GIVEN** (Dado) documentos válidos con alias de raíz, anidados y distribuidos entre fragments nombrados e inline, junto con un documento con varias operaciones y un fragmento usado solamente por otra operación.
- **WHEN** (Cuando) se mide la operación nombrada, incluidas variantes con el mismo fragmento bajo dos selecciones, con `__typename` con alias y con directivas condicionales.
- **THEN** (Entonces) cinco alias quedan dentro del límite, seis lo exceden y la cuenta solo comprende la expansión estructural de la operación seleccionada. Una variante de cinco alias ejecuta la operación aunque otra operación del documento exceda el máximo.

### Requirement: Rechazo estructural antes de ejecutar

El exceso de alias SHALL responder HTTP 400 con `TOO_MANY_REQUESTS` y «La consulta supera el límite de alias permitido.», sin `data`, antes de ejecutar resolvers o reservar intentos de inicio de sesión. El error SHALL usar el formateador público vigente.

#### Scenario: S26-CA-03 — Exceso de alias sin efectos

- **GIVEN** (Dado) una instancia con el guard real y un esquema de prueba con un resolver que usa el limitador de intentos, además del endpoint con el SDL de producción.
- **WHEN** (Cuando) cada servidor recibe una operación válida con seis alias y una variante equivalente dentro del límite.
- **THEN** (Entonces) el rechazo HTTP tiene código `TOO_MANY_REQUESTS` y el mensaje definido, sin eco ni detalles internos. En el esquema de prueba hay cero llamadas a resolvers y cero reservas ante el rechazo. La variante admitida ejercita los resolvers observados.

### Requirement: Compatibilidad con controles GraphQL vigentes

S26 SHALL preservar los límites y contratos de transporte, validación, costo, paginación y formateo de S27, S28, S29, S31 y S32.

#### Scenario: S26-CA-07 — Continuidad de controles y operaciones válidas

- **GIVEN** (Dado) una operación legítima y las pruebas vigentes de profundidad, costo, paginación, batching, errores públicos y tamaño de cuerpo.
- **WHEN** (Cuando) se ejecutan contra la aplicación con S26.
- **THEN** (Entonces) la operación legítima conserva su respuesta y cada rechazo existente conserva su estado HTTP, código y mensaje público aplicables. Los rechazos de transporte y de operación siguen sin invocar resolvers y la carga REST conserva su contrato.
