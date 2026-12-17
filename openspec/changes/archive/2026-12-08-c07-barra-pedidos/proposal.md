# C07 — Pantalla de la barra

## Why

La consigna pide una pantalla nueva, `barra.html`, que muestre los pedidos `PENDIENTE` y `EN_PREPARACION` con sus ítems y su mesa en una sola consulta, con botones para avanzar cada pedido y actualización cada 10 segundos. La API ya ofrece la cola (F06), el cambio de estado (F06), la sesión (F08), la carga agrupada (F10) y el cliente común `graphql.js` (C01). Falta la interfaz que la barista usa durante el servicio y que recorre el E2E de E05.

## What Changes

- Agregar `src/public/barra.html` y `src/public/js/barra.js`, servidos por Express, con la CSP del TP4: sin scripts ni estilos en línea y con el módulo cargado desde `'self'`.
- Pedir las dos colas en una única operación nombrada (`ColaBarra`) por ciclo, cada 10 segundos, sin superponer consultas.
- Mostrar en cada pedido su número, la mesa o «Para retirar», los ítems con cantidad y nombre, y solo los botones de las transiciones válidas para su estado.
- Enviar `CambiarEstadoPedido` con el ID y el estado en variables y refrescar la cola apenas responde.
- Incluir acceso y cierre de sesión con `login`, `yo` y `logout` (F08), y habilitar la cola solo para ADMIN y BARISTA.
- Renderizar todo dato con `textContent` y nodos creados, mostrar los errores sin perder la última cola y no usar `fetch` fuera de `graphql.js`.

## Capabilities

### New Capabilities

- `barra-pedidos`: pantalla de la barra que muestra la cola activa, permite avanzar pedidos por transiciones válidas y se actualiza periódicamente con la sesión del personal.

### Modified Capabilities

Ninguna. Consume los contratos de `cola-pedidos`, `autenticacion-graphql`, `carga-agrupada-pedidos` y `cliente-graphql` sin cambiarlos.

## Impact

- Frontend: nuevos `barra.html` y `barra.js`; reutiliza `/css/styles.css` y `graphql.js` (C01). Sin cambios de SDL, servicios ni base de datos.
- Seguridad: sin `innerHTML` (XSS-01 del checker), sin scripts en línea (CSP), operaciones constantes con variables (consigna) y acciones solo para roles con permiso; el servidor sigue autorizando cada cambio (F06).
- Pruebas: unitarios Vitest del módulo con `consultar`, temporizador y un DOM mínimo simulados (no hay `jsdom` en el proyecto), más una prueba HTTP de la página servida. El recorrido en navegador real queda para E05 (Playwright).
- Dependencias de tareas: C01, F06, F08 y F10 integrados. E05 depende de este cambio y de E03.
