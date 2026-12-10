# Diseño C06

## Context

- F05 expone `pedido(id): Pedido` sin sesión. Un ID mal formado devuelve `BAD_USER_INPUT` y uno inexistente `NOT_FOUND` («No se encontró el pedido.»), ambos con `data.pedido: null`. S30 deja `Pedido.cliente` y `Mesa.pedidos` solo para el personal.
- C03 muestra el comprobante `#pedido-confirmado` con el ID público en `#pedido-confirmado-id`. C04 separó sesión y reseñas en `sesion-resenas.js`, que `app.js` importa e inicia.
- `graphql.js` (C01) centraliza el transporte y devuelve `{ ok, data, errores: [{ codigo, mensaje }] }` con mensajes en castellano; `NOT_FOUND` y `BAD_USER_INPUT` conservan el mensaje del servidor.
- La hoja de ruta ubica C06 en `index.html` y `app.js` *o en un módulo de seguimiento*. E05 dejó Playwright, el setup E03 y el fixture de errores del navegador en `tests/e2e/`.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/seguimiento-web/spec.md).

## Goals / Non-Goals

**Goals**

- Seguir un pedido por ID desde el sitio, sin sesión, con una operación por consulta.
- Un módulo propio, probado sin navegador, que no toque el código de C02, C03 ni C04.

**Non-Goals**

- Refresco automático del seguimiento: el visitante vuelve a consultar con el mismo formulario. Evita sumar carga periódica de visitantes anónimos.
- Enlaces compartibles (`?pedido=`), historial de pedidos por cuenta o notificaciones.
- Cambios de SDL, resolvers o servicios.

## Decisions

### Módulo `src/public/js/seguimiento.js`

Mismo patrón que `barra.js` (C07): dependencias inyectables para probar sin navegador y arranque automático en la página real.

- `OPERACION_SEGUIMIENTO`: objeto congelado con `operationName: 'SeguirPedido'` y el documento constante:

  ```graphql
  query SeguirPedido($id: ID!) {
    pedido(id: $id) {
      id estado creadoEn total
      mesa { numero }
      items { cantidad subtotal producto { nombre } }
    }
  }
  ```

  Profundidad 4 y costo bajo, muy por debajo de S27 (6) y S28 (5000).
- `leerNumeroDePedido(texto)`: recorta los espacios y devuelve el ID como texto si cumple `/^[1-9]\d{0,9}$/` y `≤ 2147483647`, o `null`.
- `renderizarPedido(documento, contenedor, pedido)`: reemplaza el contenido con nodos creados: título «Pedido #id», estado, «Mesa N» o «Para retirar en la barra», la lista de ítems (`cantidad × nombre` y subtotal), el total y un `<time datetime>` con la fecha.
- `crearSeguimiento({ documento, elementos, consultar })`: devuelve `{ seguir(texto) }`. Valida el número, oculta el resultado anterior, muestra «Consultando…», llama a `consultar(OPERACION_SEGUIMIENTO, { id })` y, si la respuesta sigue siendo la última pedida (contador de generación), muestra el detalle o el error.
- `iniciarSeguimiento()`: si existe `#seguimiento`, toma los elementos reales, escucha el `submit` del formulario y el clic de `#pedido-seguir`. Ese botón lee `#pedido-confirmado-id`, copia el valor en `#seguimiento-id`, desplaza la vista a la sección y llama a `seguir`. El módulo se ejecuta al cargar si encuentra `#seguimiento`.

Las etiquetas de estado salen de un `Map` congelado con los cinco valores del enum. Los importes usan `toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })`, como `app.js`; la fecha, `Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' })`.

### Validación de la respuesta

Antes de renderizar, `esPedidoPublico` comprueba la forma: `id` igual al consultado, `estado` del enum, `total` entero, `creadoEn` con fecha válida, `mesa` nula o con `numero` entero, e `items` arreglo de `{ cantidad, subtotal, producto: { nombre } }` con enteros y texto. Si algo no coincide se muestra «La respuesta del servidor no es válida.», como los demás módulos del sitio.

### Cambios en `index.html`

- Sección `<section id="seguimiento">` después de la del pedido: título «Seguí tu pedido», formulario `#form-seguimiento` con `<input id="seguimiento-id" inputmode="numeric" maxlength="10" autocomplete="off">` y botón «Consultar», aviso `#seguimiento-aviso` (`role="status"`) y contenedor `#seguimiento-resultado` oculto al inicio.
- Botón `#pedido-seguir` («Seguir este pedido», `type="button"`) dentro de `#pedido-confirmado`, que ya está oculto hasta la confirmación.
- Enlace «Seguimiento» en la navegación y `<script type="module" src="/js/seguimiento.js"></script>` junto al de `app.js`.

`app.js` y `sesion-resenas.js` no cambian, así que C06 no se superpone con E04 ni con los unitarios de C02 a C04.

### Estrategia de pruebas

| CA | Archivo | Nivel |
|---|---|---|
| C06-CA-01 a C06-CA-06 | `tests/unit/c06-seguimiento-web.test.ts` | Unitario con `tests/fixtures/dom-minimo.ts` y `consultar` simulado |
| C06-CA-07 | `tests/integration/c06-seguimiento.test.ts` | HTTP con Supertest y la fábrica real |
| C06-CA-08 | `tests/e2e/seguimiento.spec.ts` | E2E con Playwright y los fixtures de E05 |

El caso E2E crea el pedido con `crearPedido` por el cliente `api` y, para avanzarlo, inicia sesión como `e2e_barista` en un `APIRequestContext` propio y envía `cambiarEstadoPedido`. El fixture `errores` de E05 cubre consola, CSP y 5xx.

## Risks / Trade-offs

- [`dom-minimo.ts` no tiene `scrollIntoView`] → El desplazamiento se hace solo si el método existe; los unitarios no dependen de él.
- [El espacio del formato de moneda es un espacio duro de `Intl`] → Los unitarios comparan con el mismo formateador y el E2E con texto que tolera ese espacio.
- [Edición concurrente de `index.html` con E04] → C06 solo agrega una sección, un botón y una etiqueta `<script>`, sin mover los ids que usa E04.

## Migration Plan

Solo frontend y pruebas; sin migraciones ni cambios de API.
