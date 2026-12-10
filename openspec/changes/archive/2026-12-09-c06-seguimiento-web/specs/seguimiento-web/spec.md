# C06 — Seguimiento del pedido en el sitio

## Purpose

Permitir que cualquier visitante del sitio, sin iniciar sesión, consulte el estado y el detalle de su pedido con el número que recibió al confirmarlo, usando el seguimiento público de F05 y el cliente GraphQL común.

## ADDED Requirements

### Requirement: Detalle público en una operación

Al consultar un número válido, la sección SHALL enviar una sola operación `SeguirPedido`, con documento constante y el ID en variables, que pida `pedido(id)` con `id`, `estado`, `creadoEn`, `total`, `mesa { numero }` e `items { cantidad subtotal producto { nombre } }`, sin `cliente` ni campos del personal. SHALL mostrar el número, el estado, la mesa o el retiro, los ítems con cantidad, nombre y subtotal, el total y la fecha, con importes en pesos como el resto del sitio.

#### Scenario: C06-CA-01 — Pedido de mesa consultado por un anónimo

- **GIVEN** (Dado) la página pública sin sesión y un cliente GraphQL simulado que devuelve el pedido 42 `PENDIENTE` de la mesa 4, con dos «Espresso Mediano Colombia» (subtotal 14720) y un «Muffin de chocolate» (2500), total 17220.
- **WHEN** (Cuando) el visitante escribe `42` en el número de pedido y consulta.
- **THEN** (Entonces) se envía una sola solicitud `SeguirPedido` con `{ id: "42" }` en variables y un documento sin `cliente` ni interpolación, y se muestran «Pedido #42», «Pendiente», «Mesa 4», «2 × Espresso Mediano Colombia» con «$ 14.720,00», «1 × Muffin de chocolate» con «$ 2.500,00», el total «$ 17.220,00» y la fecha de creación.

### Requirement: Presentación inerte y pedidos para retirar

Todo dato recibido SHALL insertarse como texto mediante `textContent` o nodos creados, nunca como HTML. Un pedido sin mesa SHALL mostrarse como «Para retirar en la barra». Los cinco estados SHALL mostrarse como «Pendiente», «En preparación», «Listo», «Entregado» y «Cancelado».

#### Scenario: C06-CA-02 — Retiro, estados y texto literal

- **GIVEN** (Dado) respuestas simuladas de un pedido con `mesa: null` en cada uno de los cinco estados y un producto cuyo nombre contiene `<img src=x onerror=alert(1)>`.
- **WHEN** (Cuando) se consulta cada pedido.
- **THEN** (Entonces) se muestra «Para retirar en la barra» y la etiqueta del estado correspondiente, el nombre del producto aparece literal como texto y no se crea ningún elemento a partir de él.

### Requirement: Validación local del número de pedido

Antes de consultar, la sección SHALL quitar los espacios de los extremos y aceptar solo un entero decimal positivo sin signo ni ceros a la izquierda dentro del rango 1 a 2.147.483.647, la misma regla de F05. Un número inválido SHALL mostrar «Ingresá un número de pedido válido.», ocultar cualquier resultado anterior y no enviar ninguna solicitud.

#### Scenario: C06-CA-03 — Números inválidos sin solicitud

- **GIVEN** (Dado) un resultado previo visible y las entradas `""`, `"abc"`, `"0"`, `"-1"`, `"1.5"`, `"007"` y `"2147483648"`.
- **WHEN** (Cuando) se consulta cada una.
- **THEN** (Entonces) se muestra «Ingresá un número de pedido válido.», el resultado previo queda oculto y el cliente GraphQL no recibe ninguna solicitud. Con `" 12 "` se consulta el ID `"12"`.

### Requirement: Errores públicos y respuestas inválidas

Un error devuelto por el cliente común SHALL mostrarse con su mensaje en castellano (por ejemplo, «No se encontró el pedido.» para `NOT_FOUND` o «No se pudo conectar con el servidor.» ante un fallo de red). Una respuesta exitosa cuya forma no coincide con la selección o cuyo ID difiere del consultado SHALL mostrar «La respuesta del servidor no es válida.». En todos los casos el resultado anterior SHALL quedar oculto y el formulario SHALL seguir disponible.

#### Scenario: C06-CA-04 — Pedido inexistente, red caída y respuesta inválida

- **GIVEN** (Dado) un resultado previo visible y un cliente simulado que responde `NOT_FOUND`, luego un fallo de red y luego un pedido con otro ID o con un estado desconocido.
- **WHEN** (Cuando) se consulta un número válido en cada caso.
- **THEN** (Entonces) se muestran, en orden, «No se encontró el pedido.», «No se pudo conectar con el servidor.» y «La respuesta del servidor no es válida.», el resultado anterior queda oculto y una nueva consulta válida vuelve a mostrar el detalle.

### Requirement: Solo cuenta la última consulta

Si se inicia una consulta mientras otra sigue en curso, la respuesta de la anterior SHALL descartarse sin modificar la sección.

#### Scenario: C06-CA-05 — Respuesta tardía descartada

- **GIVEN** (Dado) una consulta del pedido 7 que el cliente simulado resuelve después de la consulta del pedido 8.
- **WHEN** (Cuando) se consultan 7 y 8 seguidos.
- **THEN** (Entonces) la sección muestra solo el pedido 8 y la llegada tardía del 7 no cambia el resultado ni el aviso.

### Requirement: Seguimiento desde el comprobante

El comprobante de un pedido confirmado (C03) SHALL ofrecer el botón «Seguir este pedido», que toma el ID público de `#pedido-confirmado-id`, lo copia en el número de pedido de la sección y realiza la misma consulta. El módulo de seguimiento SHALL funcionar sin modificar `app.js` ni `sesion-resenas.js`.

#### Scenario: C06-CA-06 — Del comprobante al detalle

- **GIVEN** (Dado) la página con el comprobante visible y `#pedido-confirmado-id` con el valor `15`.
- **WHEN** (Cuando) el visitante pulsa «Seguir este pedido».
- **THEN** (Entonces) el número de pedido de la sección pasa a `15`, se envía una única solicitud `SeguirPedido` con `{ id: "15" }` y se muestra el detalle del pedido 15.

### Requirement: Página y módulo compatibles con la CSP

`index.html` SHALL cargar `/js/seguimiento.js` como módulo sin scripts ni manejadores en línea, y el módulo SHALL usar `graphql.js` sin `fetch` propio ni `innerHTML`. La operación `SeguirPedido` SHALL ser aceptada por la API real con los límites de S27 y S28 activos.

#### Scenario: C06-CA-07 — Página servida y operación aceptada por el esquema

- **GIVEN** (Dado) la aplicación de la fábrica real.
- **WHEN** (Cuando) se pide `/` y `/js/seguimiento.js`, y se envía por `POST /graphql` la operación del módulo con un ID bien formado sin pedido.
- **THEN** (Entonces) la página tiene la CSP con `script-src 'self'`, carga el módulo sin código en línea, el módulo no contiene `fetch(`, `innerHTML` ni plantillas interpoladas en documentos GraphQL, y la API responde HTTP 200 con `NOT_FOUND` y `data.pedido: null`, sin errores de validación, profundidad ni costo.

### Requirement: Recorrido en navegador real

El seguimiento SHALL funcionar en Chromium contra la API real y la base E03, sin errores de consola, de página o de CSP y sin respuestas 5xx.

#### Scenario: C06-CA-08 — Seguimiento de un pedido que avanza en la barra

- **GIVEN** (Dado) el entorno E03 preparado, un pedido de la mesa 4 creado por la API con dos «Espresso Mediano Colombia» y un «Muffin de chocolate», y el sitio abierto sin sesión.
- **WHEN** (Cuando) el visitante consulta ese número, la barista lo pasa a `EN_PREPARACION` por la API y el visitante vuelve a consultar.
- **THEN** (Entonces) primero se muestran «Pendiente», «Mesa 4», los dos ítems y el total «$ 17.220,00», y después «En preparación», sin recargar la página y sin errores registrados por el fixture común de E05.
