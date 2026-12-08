# Diseño C07

## Context

- `src/public/js/graphql.js` (C01) exporta solo `consultar(operacion, variables)`: POST JSON a `/graphql` con credenciales del mismo origen, y un resultado `{ ok, status, data, errores: [{ tipo, codigo, mensaje, ruta }] }` con mensajes en castellano listos para `textContent`.
- La API ofrece `pedidos(estado, limit, offset)` y `cambiarEstadoPedido` para el personal (F06, con `exigirRol`), `login`/`logout`/`yo` (F08) y carga agrupada de ítems, productos y mesas (F10). La selección de la barra cuesta 2.642 y tiene profundidad 4 (S28-CA-03, S27-CA-07).
- Express sirve `src/public` con `express.static`; Helmet aplica una CSP con `script-src 'self'` y `script-src-attr 'none'`. El panel carga `/css/styles.css`.
- El checker (XSS-01) busca `innerHTML` en `src/public/js`. El proyecto no tiene `jsdom` ni Playwright instalados.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/barra-pedidos/spec.md).

## Goals / Non-Goals

**Goals**

- Una pantalla simple, accesible y sin dependencias, que funcione con la CSP vigente.
- Lógica de la barra probada en unitarios sin navegador, con dependencias inyectadas.

**Non-Goals**

- `ENTREGADO` (lo hace el mozo o el panel, C05) y la gestión de pedidos `LISTO`, que salen de la cola.
- Notificaciones sonoras, WebSockets o suscripciones.
- El recorrido en navegador real: E05 con Playwright, después de E03.

## Decisions

### Archivos

- `src/public/barra.html`: estructura estática con `<link rel="stylesheet" href="/css/styles.css">` y `<script type="module" src="/js/barra.js"></script>`. Secciones con ID: `acceso` (formulario `form-acceso` con `usuario` y `contrasena`), `sesion` (`nombre-usuario` y botón `salir`), `aviso` (`role="status"`, `aria-live="polite"`), y la cola con las listas `lista-pendientes` y `lista-en-preparacion`. La visibilidad se maneja con el atributo `hidden`.
- `src/public/js/barra.js`: módulo ES que importa `consultar` de `./graphql.js`. Exporta la lógica para las pruebas y solo se conecta al DOM real si encuentra `#barra-app` en `document`; importarlo en Node no tiene efectos.

### Operaciones (constantes, valores en variables)

```graphql
query IdentidadActual { yo { usuario rol nombre } }
mutation Acceso($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { usuario rol nombre }
}
mutation Salida { logout }
query ColaBarra {
  pendientes: pedidos(estado: PENDIENTE) { ...PedidoDeBarra }
  enPreparacion: pedidos(estado: EN_PREPARACION) { ...PedidoDeBarra }
}
fragment PedidoDeBarra on Pedido { id estado creadoEn mesa { numero } items { cantidad producto { nombre } } }
mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}
```

Cada estado trae la página por defecto (20). `ColaBarra` no pide `cliente`: la barra no necesita el contacto.

### API del módulo

| Export | Uso |
|---|---|
| `OPERACIONES` | Objeto congelado con las cinco operaciones `{ operationName, query }`. |
| `accionesPara(estado)` | `PENDIENTE → [{ estado: 'EN_PREPARACION', etiqueta: 'Empezar' }, { estado: 'CANCELADO', etiqueta: 'Cancelar' }]`, `EN_PREPARACION → [{ estado: 'LISTO', etiqueta: 'Listo' }]`, resto `[]`. Refleja F06 para no ofrecer botones que el servidor rechazaría. |
| `renderizarCola(documento, listas, datos)` | Reemplaza el contenido de las dos listas con nodos creados (`createElement`, `textContent`, `append`). Cada pedido: `li.pedido` con `data-id`, título «Pedido #N · Mesa M» o «… · Para retirar», sublista de ítems «2 × Nombre» y un botón por acción (`type="button"`, `data-estado`). |
| `crearBarra(dependencias)` | Controlador. Recibe `{ documento, elementos, consultar, programar, cancelar, intervalo }` (por defecto `setTimeout`, `clearTimeout`, 10 000). Expone `iniciar()`, `refrescar()`, `cambiarEstado(id, estado)`, `ingresar(usuario, contrasena)`, `salir()` y `detener()`. |

### Ciclo sin superposición

`refrescar()` marca `enCurso`, consulta `ColaBarra`, renderiza si `ok` y, al terminar (con éxito o error), programa la próxima con `programar(refrescar, intervalo)`. Se usa `setTimeout` encadenado y no `setInterval`: el plazo se cuenta desde la respuesta, así una consulta lenta nunca se superpone con la siguiente. Si se pide un refresco mientras hay uno en curso (por ejemplo, después de una acción), se marca `pendiente` y se ejecuta apenas termina el actual. `detener()` cancela el temporizador y deja de reprogramar.

### Sesión y errores

- Al iniciar: `IdentidadActual`. Sin `yo` muestra el acceso. Con rol `ADMIN` o `BARISTA` muestra la sesión y arranca el ciclo. Con otro rol muestra «Esta pantalla es para el personal de barra.» sin consultar la cola.
- `ingresar` envía `Acceso` con las credenciales en variables y aplica la misma regla de rol; ante error muestra el mensaje y limpia la contraseña. `salir` envía `Salida`, detiene el ciclo, vacía las listas y muestra el acceso.
- Un error con código `UNAUTHENTICATED` en el ciclo o en una acción detiene el ciclo y muestra el acceso con el mensaje. Cualquier otro error se muestra en `aviso` con `textContent` y la cola anterior queda en pantalla.
- La UI no reemplaza la autorización del servidor: F06 vuelve a controlar el rol y la transición en cada cambio.

### Estrategia de pruebas

| CA | Archivo | Nivel | Notas |
|---|---|---|---|
| C07-CA-01 a 05 | `tests/unit/c07-barra.test.ts` | Unitario | Importa `src/public/js/barra.js` como en C01. `consultar` simulado, `programar`/`cancelar` controlados y un DOM mínimo en `tests/fixtures/dom-minimo.ts` (elementos con `textContent`, hijos, atributos, `hidden`, `dataset` y eventos). |
| C07-CA-06 | `tests/integration/c07-barra.test.ts` | Integración HTTP | `crearAplicacion()` + Supertest para la página y el módulo; lectura del código fuente para `fetch(`, `innerHTML` e interpolación. |

Verificación manual documentada en el PR: abrir `/barra.html` con la app local, ingresar como barista, ver la cola y avanzar un pedido. El recorrido automatizado en navegador es E05.

## Risks / Trade-offs

- [El DOM simulado no es un navegador] → Cubre la lógica y la inserción como texto; el navegador real lo cubren la verificación manual y E05.
- [Polling cada 10 s con varias pantallas abiertas] → Cada ciclo es una consulta de costo 2.642 con 4 consultas SQL (F10); aceptable para una barra. Una mejora futura serían suscripciones.
- [Más de 20 pedidos en un estado] → La barra muestra los 20 más antiguos (orden de llegada de F06), que son los que hay que atender primero; se indica en el README de la barra si hace falta.
- [Botones desactualizados entre ciclos] → El servidor rechaza transiciones inválidas con `BAD_USER_INPUT`; la barra muestra el mensaje y refresca.

## Migration Plan

Archivos estáticos nuevos; no cambia la API ni los datos. Revertir es borrar los dos archivos.
