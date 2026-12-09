# C04 — Sesión y reseñas del sitio público

## Why

El sitio público completó la migración del catálogo y del pedido en C02 y C03. La sección de reseñas todavía lee y publica por REST y solicita el autor en un campo editable. F07 ya permite leer públicamente y publicar con el usuario de una sesión vigente. F08 ofrece el inicio y cierre de sesión y la identidad real que necesita esta sección.

## What Changes

- Consultar la identidad, iniciar y cerrar sesión con las operaciones de F08 por C01. Usar la cookie existente y reflejar el resultado confirmado por el servidor.
- Migrar a las operaciones de F07 la lectura paginada de reseñas y la publicación autenticada. El formulario pedirá texto y puntaje. F07 determina el autor de la sesión. Los nulos históricos se conservarán en la representación.
- Mantener el borrador local de la página y las reseñas vigentes ante fallos. Tratar una sesión vencida como ausente y permitir iniciar sesión otra vez sin reenviar la publicación.
- Conservar la interfaz de catálogo y pedidos, la presentación como texto, la CSP y los contratos REST de servidor durante la transición. El retiro de endpoints pertenece a C08.

## Capabilities

### New Capabilities

- `sesion-resenas-web` — Identidad de sesión, lectura pública paginada y publicación de reseñas en el sitio.

### Modified Capabilities

- `envio-pedido-web` — Actualiza la convivencia de C03-CA-06 con las reseñas GraphQL del sitio.

## Impact

Se modificará la sección de reseñas del sitio público y sus pruebas de interfaz. Se reutilizarán C01, F07, F08 y S28 con su SDL y sus límites vigentes. La migración no requiere dependencias, cambios de esquema ni nuevas rutas. C06 conserva su propia lectura pública de seguimiento y el ID visible confirmado por C03. E04 conserva la aceptación integral en navegador.
