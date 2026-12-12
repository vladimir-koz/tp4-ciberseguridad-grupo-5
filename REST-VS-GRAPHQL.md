# REST vs GraphQL

Qué ganó y qué perdió el grupo al migrar la Cafetería Origen de REST a GraphQL. Las mediciones son de la pantalla de pedidos del panel de administración.

## Pantalla de pedidos: antes y después

**Antes (REST).** Medición P01 del 04/12/2026 sobre `d23f9533f32d71f5a4843274b97406b7531ff3fb`, con Chrome 157 y eventos Fetch/XHR por CDP, caché desactivada y sesión ADMIN. Vista `/admin.html?vista=pedidos`, un único pedido: mesa 4, dos espresso medianos Colombia y un muffin, $17.220.

- Recarga del panel: 10 peticiones, 14.909 bytes.
- Tabla de pedidos (incluida en la recarga): 1 petición, 938 bytes.
- Cambio de `abierto` a `preparando`: 3 peticiones, 2.770 bytes. Incluyen `GET /api/csrf-token`, `PATCH /api/pedidos/1/estado` y `GET /api/pedidos`.

**Después (GraphQL).** Medición del 11/12/2026 sobre `dev` en `c2e17342bc69d02bd2731eee8e0179a0b0de597c`, con Opera GX `158.0.8127.37`, columna `Size` de DevTools filtrada por Fetch/XHR, `Disable cache` activado y sesión ADMIN. Instancia local aislada con base nueva. Mismo pedido y misma vista, con la transición `PENDIENTE` → `EN_PREPARACION`.

- Recarga del panel: 10 peticiones, 15,4 kB. Todas responden 200 y salen de `graphql.js`.
- Cambio de estado: 5 peticiones, 5,0 kB. Todas responden 200.

**Lectura.** En esta pantalla la migración no redujo las peticiones. La recarga hace lo mismo (10 contra 10), con unos 3 % más de bytes. El cambio de estado hace más: 5 contra 3. La causa está en el panel y no en GraphQL: cada sección pide su propia operación, y después de cambiar un estado el panel vuelve a pedir la tabla de pedidos (`TotalPedidosAdmin` y `PedidosAdmin`) y el resumen (`ResumenAdmin` y los últimos pedidos). Se ahorra el pedido del token CSRF: `/graphql` no usa ese token, porque solo acepta JSON del mismo origen (`csrfPrevention` de Apollo y el control de origen de `src/graphql/http.ts`) y la cookie de sesión es `SameSite=Lax`. Las operaciones de cada petición se dedujeron del código de `src/public/js/admin.js`: la cantidad coincide con la medición, y solo se confirmó en DevTools la primera de la recarga (`PedidosAdmin`).

**Límites de la medición.**
- Una sola corrida por escenario, sin repetir ni promediar.
- P01 midió bytes por CDP y acá se leyó la columna `Size`, con un decimal en kB. Son comparables, pero no idénticos.
- Al medir había dos pedidos equivalentes (#1 en preparación y #2), no uno. La tabla pedía por eso una fila más que en P01.
- La tabla de pedidos, por separado, son dos peticiones en GraphQL (`TotalPedidosAdmin` y `PedidosAdmin`) contra una en REST. No se midió su tamaño individual.

## Qué ganamos

- **Una sola entrada.** Todo pasa por `POST /graphql`. Antes había rutas distintas para productos, pedidos, reportes y administración.
- **Pedir solo lo que se usa.** El menú trae el catálogo con los campos que dibuja. El cliente no recibe el resto.
- **Un esquema tipado.** Codegen genera los tipos, y un cambio en el esquema rompe la compilación en lugar de fallar en producción.
- **Datos relacionados en una consulta.** Un pedido con sus ítems, productos y mesa se pide de una vez. Con DataLoader (F10), leer 20 pedidos con detalle pasó de 101 consultas SQL a 4.

## Qué perdimos o tuvimos que resolver

- **Caché HTTP.** Todas las operaciones son `POST /graphql`, y el navegador o un proxy no guardan respuestas de un POST. `GET /graphql` responde 405 a propósito. Con REST, un `GET` a una URL se podía cachear. Acá habría que cachear por operación en el servidor.
- **Estados HTTP.** El estado ya no cuenta toda la historia. Un login con datos incorrectos responde 200 y el error va dentro de `errors` con un código (`UNAUTHENTICATED`). Los rechazos de las defensas sí usan HTTP: 400 para introspección en producción, alias de más, batching y validación; 413 para un cuerpo de más de 100 KiB; 405 para métodos distintos de POST; 415 para otro tipo de contenido. Observamos esos estados en localhost el 08/12/2026.
- **Subida de archivos.** GraphQL no sube archivos de forma nativa. Mantuvimos `POST /api/admin/imagenes` en REST, con archivos de hasta 512 KB (cuerpo de hasta 1 MB, porque viajan en base64) y token CSRF. Ese token se pide ahora con la mutation `csrfTokenImagenes`.
- **Nuevas superficies de ataque.** Una sola URL admite consultas muy profundas, muy caras, con alias repetidos o enviadas en lote. Hizo falta agregar límites de profundidad (6), costo (5.000), alias (5), batching (desactivado) y tamaño (100 KiB), además de desactivar la introspección y los mensajes de error detallados en producción.
- **Más trabajo en el servidor.** La autorización se decide campo por campo (S30) y no por ruta.