# C07 — Barra de pedidos

## Purpose

Dar a la barra una pantalla que muestre los pedidos por atender, permita avanzarlos solo por transiciones válidas y se mantenga actualizada sin intervención, usando la sesión del personal y el cliente GraphQL común.

## ADDED Requirements

### Requirement: Cola en una operación por ciclo

Con una sesión habilitada, la pantalla SHALL pedir los pedidos `PENDIENTE` y `EN_PREPARACION` en una única operación nombrada, al iniciar y luego cada 10 segundos contados desde que termina la consulta anterior. Nunca SHALL haber dos consultas de la cola en curso a la vez.

#### Scenario: C07-CA-01 — Carga inicial, ciclo de 10 segundos y sin superposición

- **GIVEN** (Dado) una sesión de barista, un temporizador controlado y un cliente GraphQL simulado cuya segunda consulta de la cola tarda más de 10 segundos.
- **WHEN** (Cuando) se inicia la pantalla y avanza el tiempo.
- **THEN** (Entonces) la primera consulta es `ColaBarra` con los dos estados en una sola operación, la siguiente ocurre 10 segundos después de recibir la respuesta, mientras la lenta está en curso no se lanza otra, y al cerrar la sesión no se programan más consultas.

### Requirement: Acciones válidas por estado

Cada pedido SHALL mostrar solo las acciones de las transiciones permitidas desde su estado: «Empezar» (`EN_PREPARACION`) y «Cancelar» (`CANCELADO`) para `PENDIENTE`, y «Listo» (`LISTO`) para `EN_PREPARACION`.

#### Scenario: C07-CA-02 — Botones según el estado

- **GIVEN** (Dado) los cinco estados del contrato.
- **WHEN** (Cuando) se calculan las acciones de un pedido en cada estado.
- **THEN** (Entonces) `PENDIENTE` ofrece `EN_PREPARACION` y `CANCELADO`, `EN_PREPARACION` ofrece `LISTO`, y `LISTO`, `ENTREGADO` y `CANCELADO` no ofrecen ninguna.

### Requirement: Presentación inerte de la cola

Cada pedido SHALL mostrar su número, la mesa (o «Para retirar» si no tiene) y sus ítems con cantidad y nombre de producto, en la lista de su estado. Todo dato SHALL insertarse como texto, sin interpretar HTML.

#### Scenario: C07-CA-03 — Pedidos de mesa, para retirar y con texto peligroso

- **GIVEN** (Dado) una respuesta de la cola con un pedido pendiente de la mesa 4, uno en preparación para retirar y un producto cuyo nombre es `<img src=x onerror=alert(1)>`.
- **WHEN** (Cuando) la pantalla la muestra.
- **THEN** (Entonces) cada pedido aparece en la lista de su estado con su número, «Mesa 4» o «Para retirar» y sus ítems, y el nombre peligroso aparece literalmente como texto sin crear ningún elemento `img`.

### Requirement: Cambio de estado desde la barra

Al usar una acción, la pantalla SHALL enviar `CambiarEstadoPedido` con el ID y el estado en variables y refrescar la cola apenas reciba la respuesta. Si el cambio falla, SHALL mostrar el mensaje del cliente común como texto y conservar la última cola mostrada.

#### Scenario: C07-CA-04 — Cambio aceptado y cambio rechazado

- **GIVEN** (Dado) la cola mostrada con un pedido pendiente y un cliente GraphQL simulado.
- **WHEN** (Cuando) la barista usa «Empezar» con una respuesta exitosa y luego otra acción que el servidor rechaza con `BAD_USER_INPUT`.
- **THEN** (Entonces) la primera envía `CambiarEstadoPedido` con `{ id, estado: "EN_PREPARACION" }` en variables y vuelve a pedir la cola enseguida, y la segunda muestra el mensaje del servidor como texto y deja la cola anterior en pantalla.

### Requirement: Sesión del personal en la barra

Sin sesión, la pantalla SHALL mostrar el acceso y no consultar la cola. El acceso SHALL usar `login` con usuario y contraseña en variables. La cola SHALL habilitarse solo para ADMIN y BARISTA; otro rol SHALL ver un aviso sin consultar la cola. Cerrar sesión SHALL usar `logout`, detener el ciclo y volver al acceso. Un `UNAUTHENTICATED` durante el ciclo SHALL detenerlo y volver al acceso.

#### Scenario: C07-CA-05 — Acceso, rol sin permiso, cierre y sesión vencida

- **GIVEN** (Dado) un cliente GraphQL simulado y las identidades anónima, mozo y barista.
- **WHEN** (Cuando) la pantalla inicia como anónimo, la barista ingresa sus credenciales, luego cierra sesión, ingresa un mozo, y en otra sesión de barista el ciclo recibe `UNAUTHENTICATED`.
- **THEN** (Entonces) el anónimo ve el acceso sin consultas de cola; el login envía las credenciales en variables y arranca la cola; el cierre envía `logout` y detiene el ciclo; el mozo ve el aviso sin consultas de cola; y la sesión vencida detiene el ciclo y muestra el acceso.

### Requirement: Página servida con las protecciones del TP4

Express SHALL servir `/barra.html` con la CSP del TP4, sin scripts ni manejadores en línea, cargando `/js/barra.js` como módulo. `barra.js` SHALL usar solo el cliente común (sin `fetch` propio), sin `innerHTML` y con operaciones constantes sin interpolar datos.

#### Scenario: C07-CA-06 — Página y módulo

- **GIVEN** (Dado) la aplicación de la fábrica real y el código fuente de `barra.js`.
- **WHEN** (Cuando) se pide `GET /barra.html` y `GET /js/barra.js`, y se inspecciona el módulo.
- **THEN** (Entonces) la página responde HTML con `Content-Security-Policy`, sin `<script>` con contenido ni atributos `on…`, con un `<script type="module" src="/js/barra.js">`; el módulo se sirve como JavaScript; y su código no contiene `fetch(`, `innerHTML` ni `${` dentro de las operaciones GraphQL.
