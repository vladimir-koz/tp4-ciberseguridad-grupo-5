# E04 — Recorrido integral del cliente

## Purpose

Verificar en Chromium que el público puede usar el catálogo y el carrito para crear un pedido, conservarlo si el servidor lo rechaza y publicar reseñas con su sesión real.

## ADDED Requirements

### Requirement: Pedido confirmado desde el catálogo público

El recorrido SHALL usar los filtros, el carrito y el formulario del sitio real. SHALL contrastar precios y confirmación con GraphQL y verificar el pedido persistido mediante seguimiento público.

#### Scenario: E04-CA-01 — Pedido de referencia para Mesa 4

- **GIVEN** (Dado) el entorno E03 preparado y los productos de referencia disponibles por GraphQL.
- **WHEN** (Cuando) se filtra el catálogo, se agregan dos Espresso Mediano Colombia y un Muffin de chocolate, se elige Mesa 4 por su ID obtenido de `mesas` y se envía desde el sitio.
- **THEN** (Entonces) el café muestra $7.360 y las dos unidades suman $14.720. El total es $17.220. La confirmación muestra el ID devuelto, Mesa 4 y el estado pendiente. El carrito y su almacenamiento quedan vacíos después de confirmar.
- **AND** (Y) `pedido(id)` devuelve ese ID, el ID y número de la mesa, `PENDIENTE`, los dos ítems en orden con las cantidades y subtotales esperados y el total 17220.

### Requirement: Pedido rechazado con carrito recuperable

Ante un rechazo real y controlado de F04, el sitio SHALL mostrar el mensaje público, preservar la entrada y permitir que el visitante corrija el carrito.

#### Scenario: E04-CA-02 — Producto guardado que ya no está disponible

- **GIVEN** (Dado) un carrito local con una línea de forma válida cuyo ID de producto está ausente de la API, verificado tras sembrar E03.
- **WHEN** (Cuando) se carga el sitio, se elige retiro y se intenta enviar el pedido.
- **THEN** (Entonces) GraphQL devuelve HTTP 200 con `BAD_USER_INPUT`. Se muestra el mensaje público y no hay comprobante. Se conservan las líneas visibles y persistidas, la modalidad y el contacto. El envío vuelve a estar habilitado y la línea puede quitarse por la interfaz sin reenviar.

### Requirement: Reseñas públicas y autor de sesión

El recorrido del sitio SHALL usar la sesión real para publicar y SHALL comprobar que el autor y el texto representados coinciden con la reseña persistida.

#### Scenario: E04-CA-03 — Publicación y cierre de sesión

- **GIVEN** (Dado) el sitio disponible en modo anónimo y la cuenta cliente sembrada por E03.
- **WHEN** (Cuando) el cliente inicia sesión, publica una reseña desde el formulario y cierra sesión.
- **THEN** (Entonces) la publicación usa la identidad confirmada y no hay entrada editable de autor. La API devuelve la reseña con el usuario, el puntaje y el texto original, y el navegador lo muestra como texto literal. Tras cerrar, la API observa anonimato en la misma sesión de navegador, la publicación queda bloqueada y la lectura pública sigue mostrando la reseña.

### Requirement: Aislamiento y diagnóstico del recorrido

Cada caso SHALL arrancar con reset y seed de E03 ejecutados por el fixture compartido, y SHALL usar el proyecto Chromium existente y el registro compartido de errores de navegador.

#### Scenario: E04-CA-04 — Corrida aislada sin fallos de navegador o servidor

- **GIVEN** (Dado) el setup global de Playwright con su entorno descartable y las comprobaciones automáticas de errores.
- **WHEN** (Cuando) se ejecutan los tres casos del sitio y la suite compartida vuelve a ejecutar los recorridos de barra.
- **THEN** (Entonces) los casos se preparan de forma independiente, sin errores inesperados de consola o página, violaciones de CSP ni respuestas GraphQL 5xx. Los recorridos E05 conservan su cobertura y el entorno descartable se cierra al finalizar.
