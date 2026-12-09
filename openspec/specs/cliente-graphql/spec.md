# cliente-graphql Specification

## Purpose

Compartir un cliente GraphQL de navegador entre el sitio, el panel administrativo y la barra, con un contrato de transporte y resultados que permita conservar el estado de cada pantalla ante fallos.

## Requirements

### Requirement: Transporte común de operaciones nombradas

El cliente SHALL exponer `consultar(operacion, variables)`. `operacion` SHALL contener `operationName` y `query`, definidos por el consumidor. El cliente SHALL enviar un POST a `/graphql` con `Content-Type: application/json`, credenciales `same-origin` y un JSON con esos campos y `variables`. El texto de `query` SHALL mantenerse intacto y las variables omitidas SHALL enviarse como `{}`.

#### Scenario: C01-CA-02 — Documento fijo y variables separadas

- **GIVEN** (Dado) una operación nombrada constante y variables con texto del usuario que contiene comillas, llaves y saltos de línea.
- **WHEN** (Cuando) se llama a `consultar` con esas variables y luego se llama sin el segundo argumento.
- **THEN** (Entonces) cada llamada envía un solo POST JSON a `/graphql` con credenciales `same-origin`, conserva `operationName` y `query` exactos y transmite las variables solamente en su campo. En la segunda llamada el cuerpo contiene `variables: {}`.

### Requirement: Resultado uniforme y estado del consumidor

Cada llamada SHALL resolver una promesa con `{ ok, status, data, errores }` para el éxito o los fallos previstos. El estado HTTP real SHALL conservarse cuando haya respuesta. El cliente SHALL entregar los datos parciales válidos junto con los errores GraphQL y dejar la actualización del estado a cada consumidor.

#### Scenario: C01-CA-01 — Fallo GraphQL con HTTP 200 y fallo de red

- **GIVEN** (Dado) una respuesta HTTP 200 con errores GraphQL y `data: null`, un rechazo de red con detalles técnicos y un consumidor con estado previo.
- **WHEN** (Cuando) el consumidor consulta, muestra el mensaje normalizado con `textContent` y reserva la actualización de datos para un resultado admitido.
- **THEN** (Entonces) ambas llamadas resuelven con `ok: false`. La primera conserva HTTP 200, el código GraphQL público y su mensaje. La segunda usa `status: null` y un mensaje de conexión en castellano. El estado previo se conserva y el texto se presenta en forma literal.

#### Scenario: C01-CA-03 — Éxito y datos parciales

- **GIVEN** (Dado) una respuesta HTTP 200 con `data: { yo: null }` y otra HTTP 200 con datos parciales y errores de campo.
- **WHEN** (Cuando) se procesan las dos respuestas.
- **THEN** (Entonces) la primera resuelve con `ok: true`, `status: 200`, su objeto `data` y `errores: []`. La segunda resuelve con `ok: false`, conserva todo el objeto `data` y mantiene el orden, código y ruta de los errores de campo normalizados.

### Requirement: Normalización de errores HTTP y GraphQL

El cliente SHALL conservar el código de un error GraphQL público aunque HTTP sea 200 o 400. Un estado HTTP sin un error GraphQL válido SHALL entregarse como fallo HTTP controlado. El resultado solo SHALL incluir código, mensaje en castellano y ruta de campo cuando corresponda. Los fallos internos o desconocidos SHALL tener un mensaje genérico.

#### Scenario: C01-CA-04 — Rechazos de GraphQL y de la frontera HTTP

- **GIVEN** (Dado) respuestas HTTP 400 con errores GraphQL de validación o costo, un HTTP 413 con el cuerpo de S32 y una respuesta HTTP 503 en HTML.
- **WHEN** (Cuando) `consultar` normaliza las respuestas.
- **THEN** (Entonces) devuelve `ok: false` con el estado HTTP real en cada caso. Los errores GraphQL conservan `GRAPHQL_VALIDATION_FAILED` o `TOO_MANY_REQUESTS`. Los dos errores HTTP restantes usan mensajes controlados en castellano y carecen de HTML o detalles internos.

### Requirement: Respuestas y entradas inválidas controladas

El cliente SHALL resolver con un error de respuesta inválida si un HTTP exitoso contiene un cuerpo ilegible o ajeno al contrato GraphQL. SHALL rechazar localmente los descriptores de operación y variables inválidos con un resultado controlado. Los rechazos locales SHALL omitir el envío de la solicitud.

#### Scenario: C01-CA-05 — Respuesta inválida o error con detalles internos

- **GIVEN** (Dado) respuestas HTTP 200 con tipo de medio ajeno a JSON, JSON mal formado, formato GraphQL inválido y un error GraphQL válido con código interno o desconocido y extensiones privadas.
- **WHEN** (Cuando) se procesan por `consultar`.
- **THEN** (Entonces) los cuerpos inválidos resuelven como fallo de respuesta con `status: 200` y `data: null`. El error GraphQL válido resuelve como fallo GraphQL con un mensaje genérico. Ningún resultado expone el cuerpo crudo, la traza ni extensiones privadas.

#### Scenario: C01-CA-06 — Descriptor inválido o variables no serializables

- **GIVEN** (Dado) un descriptor sin nombre válido, un documento vacío y variables enviadas como arreglo o que no se pueden serializar como JSON.
- **WHEN** (Cuando) se llama a `consultar` con cada entrada inválida.
- **THEN** (Entonces) cada llamada resuelve con `ok: false`, `status: null`, `data: null` y un error de solicitud en castellano. `fetch` queda sin invocar.

### Requirement: Módulo externo compatible con la CSP

El módulo SHALL exportar únicamente `consultar` y `subirImagen` desde `src/public/js/graphql.js`. `subirImagen` transporta la excepción REST de C05 y conserva el contrato de `consultar`. El módulo SHALL importarse desde el mismo origen, sin depender del DOM, de estado global de aplicación ni de dependencias nuevas. Sus mensajes SHALL poder asignarse directamente a `textContent`.

#### Scenario: C01-CA-07 — Importación y carga compatibles con el navegador

- **GIVEN** (Dado) la CSP de F01 y un consumidor cargado como módulo externo del mismo origen.
- **WHEN** (Cuando) el consumidor importa el módulo y usa `consultar` y el panel importa `subirImagen` para la excepción REST.
- **THEN** (Entonces) ambas exportaciones están disponibles sin scripts inline, evaluación dinámica o cambios en la CSP. La importación por sí sola no dispara solicitudes ni cambia el DOM o el almacenamiento de la pantalla.
