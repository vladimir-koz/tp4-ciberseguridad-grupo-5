# Diseño E04 — Recorrido integral del cliente

## Context

`dev` en `3b9daf9` integra C02 (#72), C03 (#74) y C04 (#76). La matriz de la consigna asigna a E04 la aceptación de precio y carrito de C02-CA-01 y del pedido confirmado de C03-CA-01. El recorrido de sesión y reseñas comprueba en Chromium el compromiso de C04-CA-01 y el cierre de C04-CA-03. Las suites existentes conservan la cobertura de fronteras, paginación extensa, errores de transporte y concurrencia.

## Goals / Non-Goals

- Comprobar con el navegador y la API reales el recorrido público normal, un rechazo del pedido y la publicación con una sesión válida.
- Preservar el aislamiento y los recorridos de E05. Mantener fuera del alcance el seguimiento en UI de C06, los cambios productivos, la moderación y cualquier capacidad nueva de preparación de E03.

## Decisions

### Un entorno por corrida

`tests/e2e/cliente.spec.ts` importa `test`, `expect` y el cliente público de `tests/e2e/fixtures.ts`. El proyecto Chromium existente descubre el archivo. `preparacion-global.ts` usa `iniciarEntornoE2E()` con PostgreSQL 16 descartable, loopback y puerto propio. El fixture automático ejecuta `resetear` y `sembrar` antes de cada caso. El token circula solo desde el ejecutor. Las cookies de la página pertenecen a su contexto Playwright. Se mantienen un worker, el cierre del setup global y las verificaciones de identidad de E03. Las pruebas esperan respuestas y estados visibles mediante Playwright, sin retardos fijos ni reemplazos de respuestas.

### Compra en Mesa 4

- Usar controles reales de tipo, origen y búsqueda hasta aislar «Espresso Mediano Colombia». Observar el par petición y respuesta de la operación `Catalogo` para verificar las variables vigentes y tomar el ID y el precio desde GraphQL. Comprobar que el precio es 7360, la tarjeta lo muestra en ARS y el carrito muestra $14.720 al agregar dos unidades. Cambiar los filtros para encontrar «Muffin de chocolate», comprobar que cuesta 2500 y agregar una unidad. Verificar que el cambio de filtros conserva la primera línea y que se muestran $17.220.
- Leer `mesas(limit: 50)` mediante el cliente público del fixture. Encontrar por `numero: 4` y verificar que su ID no es el número visible. Seleccionar la opción «Mesa 4» y confirmar que el valor coincide con el ID obtenido. Enviar por la interfaz, observar `CrearPedido` y contrastar su variable `mesaId` y sus líneas con los IDs y cantidades obtenidos. Las variables se limitan a los datos de entrada de F04.
- Leer el ID público de `#pedido-confirmado-id` y comprobar que coincide con el ID devuelto por la mutación. El comprobante muestra Mesa 4, Pendiente y $17.220. Usar ese mismo ID en `pedido(id)` de F05 con una consulta nombrada y variables separadas. La proyección pública `id`, `mesa { id numero }`, `estado`, `total` e `items { producto { id nombre } cantidad subtotal }` permite verificar los dos renglones en orden y los subtotales 14720 y 2500. Verificar el carrito y su persistencia vacíos después de confirmar, con el comprobante aún visible.
- Comprobar las cadenas de precio mediante el patrón ARS de la aplicación y tolerar diferencias de espacios tipográficos del formateador sin perder la verificación de pesos y cantidades.

### Rechazo representativo sobre F04

Simular un carrito de una visita anterior con una línea de forma válida en `origen.carrito` y un ID positivo dentro del rango PostgreSQL, ausente según `producto(id)` tras el seed. Se prepara solo el almacenamiento del navegador. Usar retiro para aislar el rechazo de producto y completar un contacto de fixture. Enviar por la interfaz, observar la respuesta real HTTP 200 con `BAD_USER_INPUT`, y esperar el aviso de producto no disponible. Comprobar que el comprobante queda oculto, se mantienen las líneas mostradas y almacenadas, el contacto y la modalidad siguen seleccionados y el formulario recupera sus controles. La línea se puede quitar por la UI; ese acto no reenvía el pedido. El caso usa la API sin stubs ni consultas directas a la base.

### Sesión y reseñas

Abrir el sitio como anónimo con la lectura pública disponible. Usar el cliente sembrado de E03 para ingresar por la UI. Verificar la identidad visible y que el formulario carece de campo editable de autor; publicar por la UI texto de apariencia de marcado inerte y puntaje entero. Comprobar el autor persistido con `resenas(limit: 20)` y el texto literal en el DOM, con un selector específico que compruebe ausencia del elemento correspondiente. Cerrar sesión por la UI, verificar que publicar vuelve a estar bloqueado, y que la reseña sigue visible públicamente. Una lectura `yo` con el contexto del navegador después de cerrar debe devolver `null`; la consulta pública usa el cliente independiente del fixture.

## Risks / Trade-offs

- El seed reinicia datos, pero los tests usan nombres de producto e IDs leídos en la propia corrida. El caso de pedido usa solo la proyección anónima de F05 y conserva las restricciones S30.
- El test representa el rechazo de un producto obsoleto con un ID ausente verificado por la API. C03 conserva las pruebas finas de envíos simultáneos, red y recovery frente a resultados inciertos.
- El objetivo del primer pase es observar la base integrada. Si todos los recorridos ya pasan, se registran como regresiones. Un fallo funcional requiere documentar y revisar el contrato propietario antes de cambiar el sitio.
- Las conclusiones corresponden a las plataformas efectivamente ejecutadas. La preparación Windows pendiente de E05 conserva su propio seguimiento.
