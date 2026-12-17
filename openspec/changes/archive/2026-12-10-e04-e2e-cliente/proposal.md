# E04 — Recorrido integral del cliente

## Why

C02, C03 y C04 ya están integradas. Falta demostrar con Chromium y la API real que el cliente puede filtrar, armar el carrito y confirmar el pedido, que un rechazo conserva el carrito y que una reseña usa la identidad confirmada por la sesión.

## What Changes

- Verificar que el precio enviado por el catálogo coincide con la tarjeta y el carrito, y que el pedido de $17.220 para Mesa 4 coincide con la confirmación de la API, incluidos sus ítems y estado.
- Ejercitar un rechazo real de F04 y verificar el mensaje público, la conservación del carrito local y la posibilidad de corregir el pedido.
- Verificar en el sitio público inicio de sesión, envío de reseña con autor confirmado y texto literal, y cierre de sesión.
- Ejecutar los recorridos con la preparación de E03, la configuración común Chromium y los fixtures de E05. Verificar errores inesperados de consola, página, CSP y respuestas GraphQL 5xx.

## Capabilities

### New Capabilities

- `e2e-cliente` — aceptación automatizada del sitio público sobre GraphQL y PostgreSQL descartable.

### Modified Capabilities

Ninguna.

## Impact

La implementación incorpora `tests/e2e/cliente.spec.ts`. Comparte `playwright.config.ts`, el setup global, el fixture de aislamiento y el cliente de API pública. Reutiliza los contratos consolidados de C02 a C04, la lectura pública de F05 y las fixtures de E03. Conserva las pruebas E05 y el comando `npm run test:e2e`. El SDL, el código del sitio, las dependencias y las bases compartidas quedan fuera del cambio.
