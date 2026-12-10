# C06 — Seguimiento del pedido en el sitio

## Why

La API ya permite seguir un pedido sin sesión con `pedido(id)` (F05), sin exponer el contacto del cliente (S30). El sitio público confirma el pedido y muestra su ID en el comprobante (C03), pero el visitante no tiene dónde usar ese número: para saber si su café está listo tendría que preguntar en la barra. Falta la interfaz pública de seguimiento por ID que pide la consigna.

## What Changes

- Agregar a `src/public/index.html` una sección «Seguí tu pedido» con un formulario para el número de pedido y un área de resultado, y un botón «Seguir este pedido» dentro del comprobante de C03.
- Agregar el módulo `src/public/js/seguimiento.js`, cargado por la página como módulo propio, sin cambiar `app.js` ni `sesion-resenas.js`.
- Consultar con una única operación nombrada (`SeguirPedido`) con el ID en variables: estado, mesa o retiro, ítems con cantidad y subtotal, total y fecha. No seleccionar datos de contacto.
- Validar el número antes de enviarlo con la misma regla que F05 y mostrar en castellano los errores del servidor (`NOT_FOUND`, `BAD_USER_INPUT`) y de red, sin dejar a la vista un pedido anterior.
- Renderizar todo dato con `textContent` y nodos creados, sin `fetch` fuera de `graphql.js` ni `innerHTML`, y descartar respuestas tardías de consultas reemplazadas.
- Cubrir el recorrido con un caso Playwright que reutiliza la configuración de E05.

## Capabilities

### New Capabilities

- `seguimiento-web`: sección pública del sitio que muestra el estado y el detalle de un pedido a partir de su ID, en una operación y sin sesión.

### Modified Capabilities

Ninguna. Consume `seguimiento-pedidos` (F05), `autorizacion-por-campo` (S30), `cliente-graphql` (C01) y el comprobante de `envio-pedido-web` (C03) sin cambiar sus contratos.

## Impact

- Frontend: `index.html` (sección nueva, botón en el comprobante, enlace de navegación y carga del módulo) y el nuevo `js/seguimiento.js`. Reutiliza `/css/styles.css`; sin cambios de SDL, servicios ni base de datos.
- Seguridad: sin `innerHTML` (XSS-01), sin scripts en línea (CSP), operación constante con variables, sin `Pedido.cliente` en la selección pública. El servidor sigue validando el ID (F05).
- Pruebas: unitarios Vitest del módulo con DOM y `consultar` simulados (`tests/fixtures/dom-minimo.ts`), una prueba HTTP de la página y la operación contra la app real, y un caso E2E en `tests/e2e/seguimiento.spec.ts`.
- Dependencias de tareas: F05, S30, C01, C03 y E05 (configuración Playwright) integrados. C04 está integrado y no se modifica.
