# C06 seguimiento del pedido en el sitio: especificación

- **Integrante:** Conrado Lanusse
- **Agente:** Claude Code (extensión de VS Code), modelo `claude-opus-5-5`
- **Fecha:** 09/12/2026, 21:36 a 21:52 (hora de Argentina; tramo `2026-12-10T00:36:08Z` a `2026-12-10T00:52:35Z`)
- **Tarea:** C06 — Seguimiento del pedido en el sitio
- **PR y commits:** #82, `0611bdb` (spec)
- **Método de exportación:** recorte por horario de la transcripción JSONL local que guarda Claude Code, convertida a Markdown con un script de conversión propio (no versionado). Es un tramo de una sesión larga en la que Conrado trabajó todas sus tareas.
- **Limitaciones del método:** no incluye el razonamiento interno del agente ni el contenido de los archivos leídos o escritos (está en los commits). De cada resultado de comando se conservan las primeras 25 líneas, marcando `[… N líneas omitidas]`. Los horarios de cada turno están en UTC.
- **Omisiones por depuración:** con `[OMITIDO]` se reemplazaron correos, el usuario del sistema en rutas, el identificador de la sesión, contraseñas y secretos asignados en variables y tokens hexadecimales. Se quitaron los recordatorios automáticos del sistema y las notas del IDE sobre archivos abiertos. Los resultados que mostraban el material interno de planificación del grupo, que no se versiona, figuran como omitidos.

---

### Conrado · 2026-12-10 00:36:08 UTC

C03 y C04 ya están integradas en dev. Podés arrancar C06. El comprobante del pedido expone el ID público en #pedido-confirmado-id. La autenticación y las reseñas quedaron separadas en sesion-resenas.js. Actualizá dev antes de empezar.

Herramienta: **Bash** — Update dev and inspect new state

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && git status --short && git switch -q dev && git pull -q --ff-only && git log --oneline -15 && ls openspec/changes openspec/changes/archive | tail -12 && ls src/public src/public/js tests/e2e tests/unit | head -80
```

Resultado:

```text
f662ccc Merge pull request #81 from vladimir-koz/feat/front-admin
156ccf1 docs: archivar C05 panel administrativo GraphQL
daa5f57 feat: GREEN C05 panel administrativo GraphQL
9a8ae01 test: RED C05 panel administrativo GraphQL
267ac15 Merge pull request #80 from vladimir-koz/spec/c05
5f4cf05 spec: C05 panel administrativo GraphQL
4c527fc Merge pull request #79 from vladimir-koz/feat/admin-graphql
19be4c9 docs: archivar F09 administracion y reportes
fa72e83 feat: F09 administracion y reportes GraphQL
c1fcc28 test: RED F09 administracion y reportes
bf49cb2 Merge pull request #77 from vladimir-koz/spec/f09
922ce38 Merge pull request #78 from vladimir-koz/spec/e04
98f233d spec: alinear F09 con la consigna del TP Final
ff4fb25 spec: E04 recorrido integral del cliente
3b9daf9 Merge pull request #76 from vladimir-koz/feat/front-sesion-resenas
2026-12-08-f07-resenas
2026-12-08-f08-autenticacion-graphql
2026-12-08-f10-dataloader-pedidos
2026-12-08-s25-introspeccion-produccion
2026-12-08-s26-alias-rate-limiting
2026-12-08-s30-autorizacion-campo
2026-12-08-s31-errores-seguros
2026-12-09-c02-front-catalogo
2026-12-09-c03-front-crear-pedido
2026-12-09-c04-front-sesion-resenas
[… 50 líneas omitidas]
```

Herramienta: **Bash** — List changes/specs and read index.html

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && ls openspec/changes && ls openspec/specs && wc -l src/public/js/*.js src/public/index.html && cat src/public/index.html
```

Resultado:

```text
archive
e04-e2e-cliente
administracion-reportes
autenticacion-graphql
autorizacion-por-campo
barra-pedidos
carga-agrupada-pedidos
catalogo-carrito-web
catalogo-graphql
cliente-graphql
cola-pedidos
creacion-pedidos
e2e-barra
endpoint-graphql
envio-pedido-web
limite-intentos-login
limites-consultas-graphql
panel-administrativo-web
precio-dominio
preparacion-e2e
resenas-graphql
seguimiento-pedidos
sesion-resenas-web
  720 src/public/js/admin.js
  617 src/public/js/app.js
[… 292 líneas omitidas]
```

Herramienta: **Bash** — Read app.js

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && cat src/public/js/app.js
```

Resultado:

```text
import { consultar } from './graphql.js';
import { iniciarSesionResenas } from './sesion-resenas.js';

/* =============================================================================
   Cafetería Origen — lógica del sitio público
   ============================================================================= */
(function () {
  'use strict';

  var CARRITO_KEY = 'origen.carrito';
  const TAMANIO_PAGINA = 50;
  const MAXIMO_OFFSET = 10000;
  const TIPOS = { espresso: 'EXPRESO', filtrado: 'FILTRADO', pasteleria: 'PASTELERIA' };
  const ETIQUETAS_TIPO = Object.fromEntries(Object.entries(TIPOS).map(([etiqueta, tipo]) => [tipo, etiqueta]));
  const CATALOGO = {
    operationName: 'Catalogo',
    query: `query Catalogo($filtro: FiltroProductos, $limit: Int!, $offset: Int!) {
      productos(filtro: $filtro, limit: $limit, offset: $offset) {
        id tipo nombre tamanio descripcion precio variedad { nombre }
      }
    }`,
  };
  const VARIEDADES = {
    operationName: 'VariedadesMenu',
    query: 'query VariedadesMenu { variedades { nombre } }',
[… 592 líneas omitidas]
```

Herramienta: **Bash** — Read F05 spec and Pedido SDL

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && cat openspec/specs/seguimiento-pedidos/spec.md | head -80 && sed -n '/^type Pedido /,/^}/p;/^type ItemPedido/,/^}/p;/^type Mesa /,/^}/p;/^enum EstadoPedido/,/^}/p' src/graphql/schema.graphql
```

Resultado:

```text
# seguimiento-pedidos Specification

## Purpose
Permitir que cualquier cliente, sin iniciar sesión, consulte el estado y el detalle de un pedido conociendo su ID, sin exponer datos personales.

## Requirements

### Requirement: Seguimiento público por ID

La consulta `pedido(id)` SHALL responder sin sesión y con cualquier rol el pedido persistido con ese ID: `id`, `estado`, `mesa` (`id` y `numero`), `items` (`producto`, `cantidad`, `subtotal`), `total` y `creadoEn` en ISO 8601 UTC. La respuesta SHALL contener solo los campos seleccionados y ningún dato de contacto del cliente.

#### Scenario: F05-CA-01 — Pedido existente consultado por un anónimo

- **GIVEN** (Dado) el pedido de ejemplo de la consigna ya persistido para la mesa 4, con dos espressos medianos de Colombia y un muffin por $17.220, y un cliente sin cookie de sesión.
- **WHEN** (Cuando) consulta `pedido(id)` con su ID seleccionando estado, mesa, ítems, total y fecha.
- **THEN** (Entonces) recibe `estado: PENDIENTE`, `mesa.numero: 4`, dos ítems con cantidades 2 y 1 y subtotales 14.720 y 2.500, `total: 17220` y `creadoEn` en formato ISO 8601 UTC, sin `errors`.

#### Scenario: F05-CA-03 — Pedido para retirar

- **GIVEN** (Dado) un pedido persistido sin mesa (para retirar en la barra).
- **WHEN** (Cuando) un anónimo lo consulta por ID.
- **THEN** (Entonces) recibe `mesa: null` y el resto del detalle (estado, ítems y total) completo, sin `errors`.

### Requirement: Identificadores inválidos o inexistentes

[… 65 líneas omitidas]
```

Herramienta: **Bash** — Read sesion-resenas module and C04 test pattern

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && sed -n 1,120p src/public/js/sesion-resenas.js && sed -n 1,80p tests/unit/c04-sesion-resenas-web.test.ts && ls tests/fixtures tests/integration | grep -i "c0\|dom"
```

Resultado:

```text
import { consultar } from './graphql.js';

const IDENTIDAD = {
  operationName: 'IdentidadSitio',
  query: 'query IdentidadSitio { yo { usuario nombre } }',
};
const INICIO = {
  operationName: 'IniciarSesionSitio',
  query: `mutation IniciarSesionSitio($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { usuario nombre }
  }`,
};
const CIERRE = {
  operationName: 'CerrarSesionSitio',
  query: 'mutation CerrarSesionSitio { logout }',
};
const RESENAS = {
  operationName: 'ResenasSitio',
  query: `query ResenasSitio($limit: Int!, $offset: Int!) {
    resenas(limit: $limit, offset: $offset) { id autor texto puntaje creadaEn }
  }`,
};
const PUBLICACION = {
  operationName: 'PublicarResenaSitio',
  query: `mutation PublicarResenaSitio($texto: String!, $puntaje: Int!) {
[… 183 líneas omitidas]
```

Herramienta: **Bash** — Read E04 spec in progress

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && cat openspec/changes/e04-e2e-cliente/specs/*/spec.md && grep -n -i "seguim\|C06\|pedido-confirmado" openspec/changes/e04-e2e-cliente/*.md | head -20; git log --oneline -3 -- openspec/changes/e04-e2e-cliente; git branch -r | grep -i e04
```

Herramienta: **Bash** — Read DOM menu fixture

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && cat tests/fixtures/dom-menu.ts | head -150 && wc -l tests/fixtures/dom-menu.ts tests/fixtures/dom-minimo.ts
```

Resultado:

```text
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

[… 28 líneas omitidas]
```

Resultado:

```text
import { vi } from 'vitest';
import { DocumentoFalso, ElementoFalso, type Nodo } from './dom-minimo';

// Adapta el DOM de C07 a las APIs que usa la página pública.
class ElementoMenu extends ElementoFalso {
  private contenido: Nodo[] = [];
  readonly reset = vi.fn();

  override get textContent(): string { return super.textContent; }
  override set textContent(valor: string) {
    super.textContent = valor;
    this.contenido = [String(valor)];
  }

  override append(...nodos: Nodo[]): void {
    super.append(...nodos);
    this.contenido.push(...nodos);
  }

  override replaceChildren(...nodos: Nodo[]): void {
    this.contenido = [];
    super.replaceChildren(...nodos);
  }

  get firstChild(): Nodo | undefined { return this.contenido[0]; }
[… 128 líneas omitidas]
```

Herramienta: **Bash** — Read fixture tail and C07 integration test

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && sed -n 150,167p tests/fixtures/dom-menu.ts && sed -n 1,60p tests/integration/c07-barra.test.ts && git log --format='%an %s' -3 -- tests/fixtures/dom-menu.ts
```

Resultado:

```text
// El campo anterior permite ejecutar el formulario REST sobre la base RED.
  montar(resena, 'input', 'resena-autor');
  const textoResena = montar(resena, 'textarea', 'resena-texto');
  const puntajeResena = montar(resena, 'select', 'resena-calificacion');
  puntajeResena.value = '5';
  const publicar = montar(resena, 'button', 'resena-publicar');
  const estadoResena = montar(seccionResenas, 'p', 'resena-feedback');
  const resenas = montar(seccionResenas, 'div', 'lista-resenas');
  const siguienteResena = montar(seccionResenas, 'button', 'resenas-continuar');
  const estadoResenas = montar(seccionResenas, 'p', 'resenas-feedback');

  return {
    documento, cafe, chips, origen, busqueda, resumen, grilla, carrito, total,
    pedido, mesa, cliente, enviar, reintentarMesas, estadoMesas, feedback, comprobante, confirmadoId,
    acceso, usuario, contrasena, entrar, sesion, identidad, salir, reintentarSesion, estadoSesion,
    resena, textoResena, puntajeResena, publicar, estadoResena, resenas, siguienteResena, estadoResenas,
  };
}
import { existsSync, readFileSync } from 'node:fs';
import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';

const host = 'origen.test';
let app: Awaited<ReturnType<typeof crearAplicacion>>;
[… 32 líneas omitidas]
```

Herramienta: **Bash** — Read C07 integration test and change docs

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && sed -n 60,200p tests/integration/c07-barra.test.ts && cat openspec/changes/archive/2026-12-08-c07-barra-pedidos/proposal.md && sed -n 1,30p openspec/changes/archive/2026-12-08-c07-barra-pedidos/specs/*/spec.md && cat openspec/changes/archive/2026-12-08-c07-barra-pedidos/tasks.md
```

Resultado:

```text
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

[… 73 líneas omitidas]
```

Herramienta: **Bash** — Check vitest projects and cookie flags

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && sed -n 1,80p vitest.config.mts && grep -n "secure\|sameSite" src/middleware/sesion.ts | head; grep -n "money\|toLocaleString" src/public/js/*.js | head
```

Resultado:

```text
import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';

// En producción la app corre con `node --import tsx` y tanto el código propio
// como Apollo cargan la versión CommonJS de graphql. Vitest, en cambio,
// resolvería `import 'graphql'` a la versión ESM (index.mjs) y quedarían dos
// clases GraphQLError distintas: Apollo no reconocería los errores propios
// (instanceof) y los trataría como internos. El alias usa la misma instancia
// que en producción.
const resolverComoEnProduccion = {
  alias: [{ find: /^graphql$/, replacement: createRequire(import.meta.url).resolve('graphql') }],
};

const opcionesHttp = {
  setupFiles: ['tests/setup-http.ts'],
  isolate: true,
  fileParallelism: false,
  testTimeout: 15000,
  hookTimeout: 90000,
} as const;

export default defineConfig({
  test: {
    projects: [
      {
[… 68 líneas omitidas]
```

Herramienta: **Bash** — Create spec branch and check metadata and plan

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && git switch -c spec/c06 -q && cat openspec/changes/e04-e2e-cliente/.openspec.yaml && grep -n "C06\|seguimiento" Plan_TPFinal_GraphQL/01-DECISIONES-TECNICAS.md Plan_TPFinal_GraphQL/03-MATRIZ-DE-TESTS.md | head -20
```

Resultado: [omitido: material de planificación interna del grupo]

Herramienta: **Bash** — Create C06 change directory

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && mkdir -p openspec/changes/c06-seguimiento-web/specs/seguimiento-web && printf 'schema: spec-driven\ncreated: 2026-12-09\n' > openspec/changes/c06-seguimiento-web/.openspec.yaml
```

Resultado:

```text
(Bash completed with no output)
```

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\c06-seguimiento-web\proposal.md`

Herramienta: **Bash** — Read graphql.js result handling

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && sed -n 60,172p src/public/js/graphql.js
```

Resultado:

```text
});
}

async function leerSobre(respuesta) {
  const tipo = respuesta.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();
  if (tipo !== 'application/json' && tipo !== 'application/graphql-response+json') {
    return null;
  }

  try {
    return await respuesta.json();
  } catch {
    return null;
  }
}

function normalizarError({ message, path, extensions }) {
  let codigo = extensions?.code;
  let mensaje = mensajesDeProtocolo.get(codigo);
  if (codigosPublicos.has(codigo)) {
    mensaje = message;
  } else if (mensaje === undefined) {
    codigo = 'GRAPHQL_ERROR';
    mensaje = 'No se pudo completar la operación.';
  }
[… 88 líneas omitidas]
```

Herramienta: **Bash** — Read graphql.js public codes

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && sed -n 1,40p src/public/js/graphql.js
```

Resultado:

```text
const codigosPublicos = new Set([
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'TOO_MANY_REQUESTS',
]);

const mensajesDeProtocolo = new Map([
  ['GRAPHQL_PARSE_FAILED', 'El documento GraphQL tiene errores de sintaxis.'],
  ['GRAPHQL_VALIDATION_FAILED', 'El documento GraphQL no es válido para el esquema.'],
  ['BAD_REQUEST', 'La solicitud GraphQL no es válida.'],
  ['OPERATION_RESOLUTION_FAILURE', 'No se pudo seleccionar la operación GraphQL.'],
  ['PERSISTED_QUERY_NOT_FOUND', 'No se encontró la consulta persistida.'],
  ['PERSISTED_QUERY_NOT_SUPPORTED', 'Las consultas persistidas no están habilitadas.'],
  ['INTERNAL_SERVER_ERROR', 'Ocurrió un error interno.'],
]);

const mensajesHttp = new Map([
  [400, 'Solicitud JSON inválida.'],
  [403, 'Origen no permitido.'],
  [405, 'Método no permitido.'],
  [413, 'La solicitud supera el límite de tamaño.'],
  [415, 'Se requiere application/json.'],
]);
[… 15 líneas omitidas]
```

### Claude Code · 2026-12-10 00:37:59 UTC

Now the spec.

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\c06-seguimiento-web\specs\seguimiento-web\spec.md`

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\c06-seguimiento-web\design.md`

Herramienta: **Bash** — Read minimal DOM fixture

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && cat tests/fixtures/dom-minimo.ts
```

Resultado:

```text
/**
 * DOM mínimo para probar módulos de navegador sin jsdom. Cubre lo que usan las
 * pantallas del TP: creación de elementos, texto, hijos, atributos, `hidden`,
 * `dataset`, valores de formularios y eventos que suben por los ancestros.
 * `innerHTML` lanza un error: ninguna pantalla debe usarlo.
 */
export type Nodo = ElementoFalso | string;
type Oyente = (evento: EventoFalso) => unknown;

export interface EventoFalso {
  type: string;
  target: ElementoFalso;
  currentTarget: ElementoFalso | null;
  defaultPrevented: boolean;
  preventDefault(): void;
}

export class ElementoFalso {
  readonly tagName: string;
  parent: ElementoFalso | null = null;
  hidden = false;
  disabled = false;
  value = '';
  type = '';
  className = '';
[… 95 líneas omitidas]
```

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\c06-seguimiento-web\tasks.md`

Herramienta: **Bash** — Validate C06 change and whitespace

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && npx openspec validate c06-seguimiento-web --strict 2>&1 | tail -3 && git add -N openspec/changes/c06-seguimiento-web && git diff --check; git reset -q openspec/changes/c06-seguimiento-web; git status --short
```

Resultado:

```text
- Ensure change has deltas in specs/: use headers ## ADDED/MODIFIED/REMOVED/RENAMED Requirements
  - Each requirement MUST include at least one #### Scenario: block
  - Debug parsed deltas: openspec show c06-seguimiento-web --json --deltas-only
warning: LF will be replaced by CRLF in openspec/changes/c06-seguimiento-web/.openspec.yaml.
The file will have its original line endings in your working directory
warning: LF will be replaced by CRLF in openspec/changes/c06-seguimiento-web/design.md.
The file will have its original line endings in your working directory
warning: LF will be replaced by CRLF in openspec/changes/c06-seguimiento-web/proposal.md.
The file will have its original line endings in your working directory
warning: LF will be replaced by CRLF in openspec/changes/c06-seguimiento-web/specs/seguimiento-web/spec.md.
The file will have its original line endings in your working directory
warning: LF will be replaced by CRLF in openspec/changes/c06-seguimiento-web/tasks.md.
The file will have its original line endings in your working directory
?? openspec/changes/c06-seguimiento-web/
```

Herramienta: **Bash** — Show full validation errors

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && npx openspec validate c06-seguimiento-web --strict 2>&1 | head -12
```

Resultado:

```text
Change 'c06-seguimiento-web' has issues
⚠ [WARNING] seguimiento-web/spec.md: ADDED "Detalle público en una operación": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
Next steps:
  - Ensure change has deltas in specs/: use headers ## ADDED/MODIFIED/REMOVED/RENAMED Requirements
  - Each requirement MUST include at least one #### Scenario: block
  - Debug parsed deltas: openspec show c06-seguimiento-web --json --deltas-only
```

### Claude Code · 2026-12-10 00:39:23 UTC

Just a length warning; I'll trim that requirement.

Herramienta: **Edit** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\c06-seguimiento-web\specs\seguimiento-web\spec.md`

Herramienta: **Bash** — Revalidate C06 change

```text
cd C:/tup/tp4-ciberseguridad-grupo-5 && npx openspec validate c06-seguimiento-web --strict 2>&1 | head -5
```

Resultado:

```text
Change 'c06-seguimiento-web' is valid
```

### Claude Code · 2026-12-10 00:39:42 UTC

Actualicé `dev` (`f662ccc`): C02, C03, C04, C05 y F09 ya están integradas. Dejé escrita la spec de C06 en la rama `spec/c06`, en `openspec/changes/c06-seguimiento-web/`. Pasa `openspec validate --strict`.

## Qué propone C06
Una sección pública **«Seguí tu pedido»** en `index.html`, con un módulo propio `src/public/js/seguimiento.js`. Sigue el mismo patrón que la barra: se puede probar sin navegador y arranca solo en la página.
- **Sin tocar el trabajo de los demás:** `app.js` y `sesion-resenas.js` no cambian. En `index.html` solo se agregan una sección, un botón, un enlace en la navegación y una etiqueta `<script>`. Así no choca con C02–C04 ni con E04, que está en curso.
- **Una sola consulta:** cada búsqueda es una operación `SeguirPedido` con el ID en variables. No pide el `cliente` ni campos reservados al personal.
- **Desde el comprobante:** el botón «Seguir este pedido» toma el número de `#pedido-confirmado-id` y hace la misma consulta.

| CA | Qué verifica | Nivel |
|---|---|---|
| C06-CA-01 | Una operación, detalle completo (pedido de mesa 4, $17.220) | Unitario |
| C06-CA-02 | Pedido para retirar, los 5 estados en castellano, texto inerte (sin XSS) | Unitario |
| C06-CA-03 | Números inválidos (`abc`, `0`, `007`, `2147483648`…) sin enviar nada, con la misma regla que F05 | Unitario |
| C06-CA-04 | `NOT_FOUND`, falla de red y respuesta inválida, sin dejar a la vista el pedido anterior | Unitario |
| C06-CA-05 | Si se pisan dos consultas, solo cuenta la última | Unitario |
| C06-CA-06 | El botón del comprobante lleva al detalle | Unitario |
| C06-CA-07 | La página cumple la CSP; el módulo no usa `fetch` ni `innerHTML`; la API real acepta la operación | HTTP |
| C06-CA-08 | Chromium: el visitante sigue un pedido, la barista lo avanza y el visitante ve «En preparación» | E2E (fixtures de E05) |

**Queda fuera de alcance:** el refresco automático (el visitante vuelve a consultar), los enlaces compartibles `?pedido=` y cualquier cambio de API.

## Commit
```powershell
git add openspec/changes/c06-seguimiento-web
git commit -m "spec: C06 seguimiento del pedido en el sitio"
git push -u origin spec/c06
```
Abrí el PR hacia `dev` para que lo revise otro integrante. Cuando esté mergeado, sigo con el RED.
