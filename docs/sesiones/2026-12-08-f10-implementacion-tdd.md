# F10 DataLoader y N+1: implementación TDD

- **Integrante:** Conrado Lanusse
- **Agente:** Claude Code (extensión de VS Code), modelo `claude-opus-5-5`
- **Fecha:** 08/12/2026, 18:24 a 18:53 (hora de Argentina; tramo `2026-12-08T21:24:19Z` a `2026-12-08T21:53:47Z`)
- **Tarea:** F10 — DataLoader y N+1
- **PR y commits:** #61, `c169aea` (spec), `6bdfa55` (rojo), `e2a17c4` (spec), `88c1652` (verde), `dc17818` (archivo)
- **Método de exportación:** recorte por horario de la transcripción JSONL local que guarda Claude Code, convertida a Markdown con un script de conversión propio (no versionado). Es un tramo de una sesión larga en la que Conrado trabajó todas sus tareas.
- **Limitaciones del método:** no incluye el razonamiento interno del agente ni el contenido de los archivos leídos o escritos (está en los commits). De cada resultado de comando se conservan las primeras 25 líneas, marcando `[… N líneas omitidas]`. Los horarios de cada turno están en UTC.
- **Omisiones por depuración:** con `[OMITIDO]` se reemplazaron correos, el usuario del sistema en rutas, el identificador de la sesión, contraseñas y secretos asignados en variables y tokens hexadecimales. Se quitaron los recordatorios automáticos del sistema y las notas del IDE sobre archivos abiertos. Los resultados que mostraban el material interno de planificación del grupo, que no se versiona, figuran como omitidos.

---

### Conrado · 2026-12-08 21:24:19 UTC

Mergeado en dev. Continua.

Herramienta: **Bash** — Verify S30 merge, create F10 branch and review current relation resolvers

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && git fetch -q origin --prune; git log --format='%h %an | %s' -6 origin/dev; git switch dev -q && git pull --ff-only -q origin dev && ls openspec/changes && git switch -c feat/dataloader-pedidos && npm ls dataloader 2>&1 | tail -1; cat src/graphql/resolvers/ItemPedido.ts; grep -n "export async function\|referenciaDePedido" src/services/mesas.service.ts src/services/catalogo.service.ts | head
```

Resultado:

```text
28a0690 Conrado Lanusse | Merge pull request #60 from vladimir-koz/feat/autorizacion-campo
a4fc442 Conrado Lanusse | docs: archive S30 autorizacion por campo
a82b734 Conrado Lanusse | feat: S30 autorizacion por campo (verde)
3e1e4ec Conrado Lanusse | test: F04 alinea la proyeccion compartida con S30
ba225e4 Conrado Lanusse | spec: S30 ajusta la proyeccion compartida de F04
4cae51d Conrado Lanusse | test: S30 autorizacion por campo (rojo)
archive
f07-resenas
f10-dataloader-pedidos
Switched to a new branch 'feat/dataloader-pedidos'

import { aCentavos } from '../../catalogo';
import { obtener } from '../../services/catalogo.service';
import { pesosComoInt } from '../../services/importes-pedido';
import type { ItemPedidoResolvers } from '../generated/resolvers-types';

export const ItemPedido: ItemPedidoResolvers = {
  subtotal: (item) => pesosComoInt(BigInt(aCentavos(item.precio_unitario)) * BigInt(item.cantidad)),
  async producto(item) {
    const producto = item.productoVenta ?? await obtener(item.producto_id);
    if (!producto) throw new Error('Falta el producto referenciado por el ítem.');
    return producto;
  },
};
src/services/mesas.service.ts:4:export async function referenciaDePedido(pedidoId: number): Promise<ReferenciaMesaPedido> {
[… 7 líneas omitidas]
```

Herramienta: **Bash** — Check session DB usage and F10 spec references to mesa loading

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && grep -n "query\|db\.\|import" src/middleware/sesion.ts | head; grep -n "mesa\|mesas por\|loaders\b" openspec/changes/f10-dataloader-pedidos/proposal.md openspec/changes/f10-dataloader-pedidos/specs/carga-agrupada-pedidos/spec.md | head; grep -n "mesaPorId\|mesas.obtenerPorIds\|mesa_id === null" openspec/changes/f10-dataloader-pedidos/design.md openspec/changes/f10-dataloader-pedidos/tasks.md
```

Resultado:

```text
19:import crypto from 'crypto';
20:import type { CookieOptions, Request, Response } from 'express';
22:import config from '../config';
23:import type { Sesion, UsuarioSesion } from '../tipos';
openspec/changes/f10-dataloader-pedidos/proposal.md:5:La funcionalidad 10 de la consigna exige que una consulta de 20 pedidos con sus productos y sus mesas no haga una consulta SQL por ítem, que se resuelva con DataLoader y que un test cuente las consultas para demostrarlo. F05, F06 y S30 resuelven las relaciones de `Pedido` y `Mesa` campo por campo, con una lectura por elemento: la cola de la barra y el panel multiplican las consultas con cada pedido. F10 agrupa esas lecturas por petición sin cambiar el contrato público ni la autorización.
openspec/changes/f10-dataloader-pedidos/proposal.md:9:- Agregar `src/graphql/loaders.ts` con loaders por petición para ítems por pedido, productos por ID (incluidos los dados de baja), mesas por ID y pedidos por mesa con sus argumentos de filtro y página.
openspec/changes/f10-dataloader-pedidos/proposal.md:10:- Crear un juego de loaders nuevo en cada petición, dentro del contexto de GraphQL, para que el caché nunca se comparta entre usuarios.
openspec/changes/f10-dataloader-pedidos/proposal.md:11:- Reemplazar las lecturas por elemento de `Pedido.items`, `ItemPedido.producto`, `Pedido.mesa` y `Mesa.pedidos` por los loaders, manteniendo la autorización de S30 antes de invocarlos.
openspec/changes/f10-dataloader-pedidos/proposal.md:19:- `carga-agrupada-pedidos`: lectura agrupada por petición de las relaciones de pedidos, ítems, productos y mesas, con cantidad de consultas SQL independiente de la cantidad de pedidos.
openspec/changes/f10-dataloader-pedidos/proposal.md:27:- Código: nuevo `src/graphql/loaders.ts`; `src/graphql/contexto.ts` agrega `loaders` al contexto; resolvers de `Pedido`, `ItemPedido` y `Mesa`; lecturas por lote en `pedidos.service.ts`, `catalogo.service.ts` y el servicio de mesas de F04.
openspec/changes/f10-dataloader-pedidos/proposal.md:29:- Pruebas: unitarios de las funciones de lote, resolvers con contextos separados y conteo de loaders invocados, e integración HTTP con PostgreSQL de test que cuenta las consultas reales.
openspec/changes/f10-dataloader-pedidos/specs/carga-agrupada-pedidos/spec.md:5:Garantizar que las consultas sobre pedidos y sus relaciones ejecuten una cantidad de consultas SQL que no crece con la cantidad de pedidos, ítems o mesas devueltos.
openspec/changes/f10-dataloader-pedidos/specs/carga-agrupada-pedidos/spec.md:11:Una operación que pide pedidos con sus ítems, los productos de esos ítems y sus mesas SHALL ejecutar la misma cantidad de consultas SQL para 1 y para 20 pedidos, como máximo una por relación más la de la lista: 4 en total.
openspec/changes/f10-dataloader-pedidos/specs/carga-agrupada-pedidos/spec.md:15:- **GIVEN** (Dado) la base de test con 20 pedidos repartidos en 5 mesas, con 3 ítems de productos distintos cada uno, uno de esos productos dado de baja, y una barista con sesión.
openspec/changes/f10-dataloader-pedidos/design.md:39:| `mesaPorId` | `mesaId: number` | `Mesa \| null` | `mesas.obtenerPorIds(ids)` (servicio de F04) |
openspec/changes/f10-dataloader-pedidos/design.md:67:| `Pedido.mesa` | lectura por `mesa_id` | `mesa_id === null ? null : loaders.mesaPorId.load(mesa_id)` |
```

Herramienta: **Bash** — Check how Apollo copies the context value

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && grep -n "cloneObject" node_modules/@apollo/server/src/ApolloServer.ts node_modules/@apollo/server/src/requestPipeline.ts | head; grep -n "export function cloneObject" -A6 -r node_modules/@apollo/server/src/ | head -8; npm view dataloader@2.2.3 version
```

Resultado:

```text
node_modules/@apollo/server/src/ApolloServer.ts:1327:    contextValue: cloneObject(options?.contextValue ?? ({} as TContext)),
node_modules/@apollo/server/src/ApolloServer.ts:1415:function cloneObject<T extends Object>(object: T): T {
2.2.3
```

Herramienta: **Bash** — Read Apollo cloneObject and where it is applied

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && sed -n 1410,1422p node_modules/@apollo/server/src/ApolloServer.ts; sed -n 1318,1330p node_modules/@apollo/server/src/ApolloServer.ts
```

Resultado:

```text
return null;
    }
  }
}

function cloneObject<T extends Object>(object: T): T {
  return Object.assign(Object.create(Object.getPrototypeOf(object)), object);
}
    // We don't want to do a deep clone here, because one of the main advantages of
    // using batched HTTP requests is to share context across operations for a
    // single request.
    //
    // The typecast here is safe, because the only way `contextValue` can be
    // null-ish is if we used the `contextValue?: BaseContext` override, in
    // which case TContext is BaseContext and {} is ok. (This does depend on
    // the fact we've hackily forced the class to be contravariant in
    // TContext.)
    contextValue: cloneObject(options?.contextValue ?? ({} as TContext)),
    metrics: {},
    overallCachePolicy: newCachePolicy(),
    requestIsBatched: sharedResponseHTTPGraphQLHead !== null,
```

Herramienta: **Bash** — Locate the F10 design lines to correct

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && grep -n "crearContexto\|ContextoGraphQL\|Pedido.mesa\|mesas\b" openspec/changes/f10-dataloader-pedidos/design.md | head -20; grep -n "1.3\|2.1\|2.2" openspec/changes/f10-dataloader-pedidos/tasks.md
```

Herramienta: **Bash** — Apply the F10 spec correction for mesa references and context loaders

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const leer = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (f, pares) => { let s = leer(f); for (const [a, b] of pares) { if (!s.includes(a)) throw new Error(`${f}: falta ${a.slice(0, 70)}`); s = s.replace(a, b); } fs.writeFileSync(f, s); };
const D = 'openspec/changes/f10-dataloader-pedidos/';
r(D + 'proposal.md', [
  ["ítems por pedido, productos por ID (incluidos los dados de baja), mesas por ID y pedidos por mesa", "ítems por pedido, productos por ID (incluidos los dados de baja), referencia de mesa por pedido y pedidos por mesa"],
  ["lecturas por lote en `pedidos.service.ts`, `catal […]
```

Resultado:

```text
5:- F05 (spec integrada) resuelve por campo: `Pedido.items` → `pedidos.listarItems(pedidoId)`, `ItemPedido.producto` → `catalogo.obtener(productoId)` (incluye productos dados de baja), `Pedido.mesa` → lectura de mesa por `mesa_id` de F04.
8:- `src/graphql/contexto.ts::crearContexto` arma `{ req, res, usuario }` por petición. Las consultas pasan por `src/db.ts::query`, que delega en `pool.query`.
11:Sin agrupar, la selección de F10-CA-01 con 20 pedidos de 3 ítems hace 1 (lista) + 20 (ítems) + 60 (productos) + 20 (mesas) = 101 consultas; con 1 pedido, 6.
39:| `mesaPorId` | `mesaId: number` | `Mesa \| null` | `mesas.obtenerPorIds(ids)` (servicio de F04) |
59:`ContextoGraphQL` suma `loaders: Loaders` y `crearContexto` llama a `crearLoaders()` en cada petición. El caché de DataLoader vive lo que dura la petición: dos usuarios nunca comparten resultados (F10-CA-03). Los tests que construyen contextos usan `crearContexto` o un helper común que lo invoca, para no armar contextos sin loaders.
67:| `Pedido.mesa` | lectura por `mesa_id` | `mesa_id === null ? null : loaders.mesaPorId.load(mesa_id)` |
76:- F10-CA-01: lista (1) + ítems de todos los pedidos (1) + productos de todos los ítems (1) + mesas (1) = **4**, con 1 o con 20 pedidos.
77:- F10-CA-05: lista (1) + mesas (1) + pedidos por mesa (1) = **3**.
90:| F10-CA-03, F10-CA-04 | `tests/resolvers/f10-loaders.test.ts` | Resolvers | Fábrica real, contextos de `crearContexto` y loaders espiados (`vi.spyOn(loader, 'load')`). |
91:| F10-CA-01, F10-CA-05 | `tests/integration/f10-n-mas-uno.test.ts` | Integración HTTP | PostgreSQL de test con 20 pedidos en 5 mesas; sesión de personal; conteo con `pool.query`. Registrar los conteos de la fase roja (sin loaders) y de la verde. |
101:- [Dependencia de S30, F05, F06 y del servicio de mesas de F04] → El RED empieza con S30 integrado; si cambian nombres, se corrige esta spec antes de los tests.
17:- [ ] 1.1 Confirmar sobre `dev` actualizado que S30, F06, F05 y F04 están integrados; revisar el servicio de mesas de F04 y los resolvers de `Pedido`, `ItemPedido` y `Mesa`. Si algo difiere del diseño, corregir esta spec en un commit propio antes de los tests. Agregar `dataloader@2.2.3` fijado (coordinando el lockfile) y verificar con `npm ls dataloader`.
19:- [ ] 1.3 Escribir `tests/resolvers/f10-loaders.test.ts` con F10-CA-03 y F10-CA-04, usando contextos creados con `crearContexto` y loaders espiados. Adaptar al helper común los contextos armados a mano en pruebas anteriores, sin cambiar sus expectativas. Ejecutar y registrar el fallo real.
24:- [ ] 2.1 Agregar las lecturas por lote parametrizadas (`listarItemsDePedidos`, `obtenerPorIds` de catálogo y de mesas, `listarPorMesas` con función de ventana). Verificar con `npm run check:security` que siguen parametrizadas.
25:- [ ] 2.2 Implementar `src/graphql/loaders.ts` (`crearLoaders` y funciones de lote exportadas) y sumar `loaders` a `ContextoGraphQL` y `crearContexto`, sin `any`. Verificar que pasa `tests/unit/f10-loaders.test.ts`.
```

Resultado:

```text
[stdin]:3
const r = (f, pares) => { let s = leer(f); for (const [a, b] of pares) { if (!s.includes(a)) throw new Error(`${f}: falta ${a.slice(0, 70)}`); s = s.replace(a, b); } fs.writeFileSync(f, s); };
                                                                                             ^

Error: openspec/changes/f10-dataloader-pedidos/design.md: falta | `mesaPorId` | `mesaId: number` | `Mesa | null` | `mesas.obtenerPorId
    at r ([stdin]:3:100)
    at [stdin]:9:1
    at runScriptInThisContext (node:internal/vm:219:10)
    at node:internal/process/execution:451:12
    at [stdin]-wrapper:6:24
    at runScriptInContext (node:internal/process/execution:449:60)
    at evalFunction (node:internal/process/execution:283:30)
    at evalTypeScript (node:internal/process/execution:295:3)
    at node:internal/main/eval_stdin:51:5
    at ReadStream.<anonymous> (node:internal/process/execution:205:5)

Node.js v24.21.0
openspec/changes/f10-dataloader-pedidos/design.md:38:| `productoPorId` | `productoId: number` | `Producto \| null` | `catalogo.obtenerPorIds(ids)`: `WHERE id = ANY($1::int[])`, **sin** filtrar `activo` |
openspec/changes/f10-dataloader-pedidos/design.md:39:| `mesaPorId` | `mesaId: number` | `Mesa \| null` | `mesas.obtenerPorIds(ids)` (servicio de F04) |
openspec/changes/f10-dataloader-pedidos/design.md:67:| `Pedido.mesa` | lectura por `mesa_id` | `mesa_id === null ? null : loaders.mesaPorId.load(mesa_id)` |
openspec/changes/f10-dataloader-pedidos/tasks.md:24:- [ ] 2.1 Agregar las lecturas por lote parametrizadas (`listarItemsDePedidos`, `obtenerPorIds` de catálogo y de mesas, `listarPorMesas` con función de ventana). Verificar con `npm run check:security` que siguen parametrizadas.
Change 'f10-dataloader-pedidos' is valid
warning: LF will be replaced by CRLF in openspec/changes/f10-dataloader-pedidos/proposal.md.
The file will have its original line endings in your working directory
 openspec/changes/f10-dataloader-pedidos/proposal.md | 4 ++--
[… 1 líneas omitidas]
```

### Claude Code · 2026-12-08 21:25:42 UTC

Un escape en la tabla de markdown hizo fallar el reemplazo a mitad de camino: solo se aplicó el de la propuesta. Termino el resto con cadenas literales.

Herramienta: **Bash** — Finish the F10 spec correction with literal strings

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && cat > "C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/f10spec.cjs" <<'EOF'
const fs = require('fs');
const leer = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (f, pares) => { let s = leer(f); for (const [a, b] of pares) { if (!s.includes(a)) throw new Error(`${f}: falta ${a.slice(0, 70)}`); s = s.replace(a, b); } fs.writeFileSync(f, s); };
const D = 'openspec/changes/f10-dataloader-pedidos/';
r(D + 'design.md', [
  [String.raw`, ` + "`Pedido.mesa` → lectura de mesa por `mesa_id` de F04.",
   String.raw`, ` + "`Pedido.mesa` → `mesas.referenciaDePedido(pedido.id)` de F04, que distingue mesa, retiro confirm […]
```

Resultado:

```text
Change 'f10-dataloader-pedidos' is valid
warning: LF will be replaced by CRLF in openspec/changes/f10-dataloader-pedidos/design.md.
The file will have its original line endings in your working directory
warning: LF will be replaced by CRLF in openspec/changes/f10-dataloader-pedidos/proposal.md.
The file will have its original line endings in your working directory
warning: LF will be replaced by CRLF in openspec/changes/f10-dataloader-pedidos/tasks.md.
The file will have its original line endings in your working directory
 openspec/changes/f10-dataloader-pedidos/design.md   | 10 +++++-----
 openspec/changes/f10-dataloader-pedidos/proposal.md |  4 ++--
 openspec/changes/f10-dataloader-pedidos/tasks.md    |  6 +++---
 3 files changed, 10 insertions(+), 10 deletions(-)
```

### Claude Code · 2026-12-08 21:25:57 UTC

Spec corregida y validada. Instalo `dataloader@2.2.3` fijado, como pide la tarea 1.1.

Herramienta: **Bash** — Install dataloader 2.2.3 pinned

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm install dataloader@2.2.3 --save-exact 2>&1 | grep -vi "install-scripts" | tail -3; git diff package.json | grep "^[+-] "; git diff --stat package-lock.json; npm ls dataloader
```

Resultado:

```text
npm audit fix --force

Run `npm audit` for details.
+    "dataloader": "2.2.3",
 package-lock.json | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
cafeteria-origen@1.0.0 C:\tup\tp4-ciberseguridad-grupo-5
+-- @graphql-codegen/cli@5.0.7
| +-- @graphql-tools/url-loader@8.0.33
| | `-- @graphql-tools/wrap@10.1.4
| |   `-- @graphql-tools/delegate@10.2.23
| |     +-- @graphql-tools/batch-execute@9.0.19
| |     | `-- dataloader@2.2.3 deduped
| |     `-- dataloader@2.2.3 deduped
| `-- graphql-config@5.1.8
|   `-- @graphql-tools/url-loader@9.1.14
|     `-- @graphql-tools/wrap@11.2.8
|       `-- @graphql-tools/delegate@12.3.6
|         +-- @graphql-tools/batch-execute@10.3.2
|         | `-- dataloader@2.2.3 deduped
|         `-- dataloader@2.2.3 deduped
`-- dataloader@2.2.3
```

### Claude Code · 2026-12-08 21:28:45 UTC

Ahora escribo los tests de la etapa roja, empezando por el unitario de las funciones de lote (CA-02).

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\tests\unit\f10-loaders.test.ts`

### Claude Code · 2026-12-08 21:29:06 UTC

Ahora el test de resolvers de CA-03 y CA-04. Uso los loaders reales con lecturas simuladas y los espío en el contexto de cada petición.

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\tests\resolvers\f10-loaders.test.ts`

Herramienta: **Bash** — Typecheck and run F10 unit and resolver tests for RED

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run typecheck 2>&1 | grep "error TS" | head; npx vitest run --project unitarios --project resolvers tests/unit/f10 tests/resolvers/f10 2>&1 | grep -E "AssertionError|Error:|Tests " | sort | uniq -c | head
```

Resultado:

```text
tests/unit/f10-loaders.test.ts(49,5): error TS2322: Type 'Mock<() => Promise<({ pedidoId: number; referencia: { tipo: string; }; } | { pedidoId: number; referencia: Referencia; })[]>>' is not assignable to type '(ids: readonly number[]) => Promise<{ pedidoId: number; referencia: Referencia; }[]>'.
      1       Tests  6 failed (6)
      1 AssertionError: F10 debe exportar crearLoaders: expected undefined to be type of 'function'
      4 AssertionError: F10 debe exportar lotesDePedidos: expected undefined to be type of 'function'
      1 AssertionError: crearContexto debe crear loaders: expected undefined to be type of 'object'
      1 ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 6 ⎯⎯⎯⎯⎯⎯⎯
```

Herramienta: **Bash** — Fix the literal type in the unit test fixture

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const f = 'tests/unit/f10-loaders.test.ts';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const a = "    referenciasDePedidos: vi.fn(async () => [{ pedidoId: 1, referencia: { tipo: 'retiro' } }, { pedidoId: 3, referencia: mesa4 }]),";
if (!s.includes(a)) throw new Error('falta');
s = s.replace(a, "    referenciasDePedidos: vi.fn(async () => [{ pedidoId: 1, referencia: { tipo: 'retiro' } as Referencia }, { pedidoId: 3, referencia: mesa4 }]),");
fs.writeFileSync(f, s);
EOF
npm run typecheck 2>&1 | grep "error TS" | head -3
```

Resultado:

```text
(Bash completed with no output)
```

### Claude Code · 2026-12-08 21:30:11 UTC

Typecheck sin errores. Ahora el test de integración que cuenta las consultas SQL reales (CA-01 y CA-05).

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\tests\integration\f10-n-mas-uno.test.ts`

Herramienta: **Bash** — Run the F10 SQL-counting integration test for RED

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run typecheck 2>&1 | grep "error TS" | head -3; npx vitest run --project http tests/integration/f10 2>&1 | grep -E "×|✓|AssertionError|Error:|Tests " | head -8
```

Resultado:

```text
× F10-CA-01 la misma selección de 1 y 20 pedidos ejecuta la misma cantidad de consultas, como máximo 4 22ms
   × F10-CA-05 los pedidos de las mesas de una lista se cargan en una consulta con su página 7ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
Error: Falta Torta selva negra en el catálogo del TP4.
      Tests  2 failed (2)
```

Herramienta: **Bash** — List product names in the TP4 catalog

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node --import tsx -e "import('./src/catalogo.ts').then(m => console.log(m.CATALOGO.map(p => p.nombre).join(' | ')))"
```

Resultado:

```text
Espresso Pocillo Brasil | Espresso Mediano Brasil | Espresso Taza grande Brasil | Espresso Pocillo Colombia | Espresso Mediano Colombia | Espresso Taza grande Colombia | Espresso Pocillo Etiopía | Espresso Mediano Etiopía | Espresso Taza grande Etiopía | Filtrado Pocillo Brasil | Filtrado Mediano Brasil | Filtrado Taza grande Brasil | Filtrado Pocillo Colombia | Filtrado Mediano Colombia | Filtrado Taza grande Colombia | Filtrado Pocillo Etiopía | Filtrado Mediano Etiopía | Filtrado Taza grande Etiopía | Muffin de chocolate | Porción de torta selva negra
```

Herramienta: **Bash** — Use the real product name and rerun the F10 integration test

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && sed -i "s/const nombres = \['Espresso Mediano Colombia', 'Muffin de chocolate', 'Torta selva negra'\];/const nombres = ['Espresso Mediano Colombia', 'Muffin de chocolate', 'Porción de torta selva negra'];/" tests/integration/f10-n-mas-uno.test.ts && grep -n "const nombres" tests/integration/f10-n-mas-uno.test.ts && npx vitest run --project http tests/integration/f10 2>&1 | grep -E "×|✓|AssertionError|Error:|Tests " | head -8
```

Resultado:

```text
52:  const nombres = ['Espresso Mediano Colombia', 'Muffin de chocolate', 'Porción de torta selva negra'];
   × F10-CA-01 la misma selección de 1 y 20 pedidos ejecuta la misma cantidad de consultas, como máximo 4 516ms
   × F10-CA-05 los pedidos de las mesas de una lista se cargan en una consulta con su página 223ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: Consultas SQL: 6 con 1 pedido y 101 con 20: expected 101 to be 6 // Object.is equality
AssertionError: Consultas SQL: 3 con 1 pedido y 41 con 20: expected 41 to be 3 // Object.is equality
      Tests  2 failed (2)
[This command modified 1 file you've previously read: tests\integration\f10-n-mas-uno.test.ts. Call Read before editing.]
```

Herramienta: **Bash** — Run full suites for F10 RED and list changes

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm test 2>&1 | grep -E "^ +Tests |^ FAIL" | sed -E 's/ > .*//' | sort | uniq -c; npm run test:seguridad 2>&1 | grep -E "^ +Tests "; git add -N . && git diff --check >/dev/null 2>&1; echo "diffcheck=$?"; git reset -q; git status --short
```

Resultado:

```text
1       Tests  12 failed | 318 passed (330)
      4  FAIL  |http| tests/integration/f01-ciclo-de-vida.test.ts
      2  FAIL  |http| tests/integration/f10-n-mas-uno.test.ts
      2  FAIL  |resolvers| tests/resolvers/f04-migracion.test.ts
      2  FAIL  |resolvers| tests/resolvers/f10-loaders.test.ts
      1  FAIL  |unitarios| tests/unit/f01-codegen.test.ts
      4  FAIL  |unitarios| tests/unit/f10-loaders.test.ts
      Tests  176 passed (176)
diffcheck=0
 M openspec/changes/f10-dataloader-pedidos/design.md
 M openspec/changes/f10-dataloader-pedidos/proposal.md
 M openspec/changes/f10-dataloader-pedidos/tasks.md
 M package-lock.json
 M package.json
?? tests/integration/f10-n-mas-uno.test.ts
?? tests/resolvers/f10-loaders.test.ts
?? tests/unit/f10-loaders.test.ts
```

### Claude Code · 2026-12-08 21:33:34 UTC

La etapa roja de F10 está lista en la rama `feat/dataloader-pedidos`, creada desde `dev` (`28a0690`, que ya incluye S30). Como en F06 y S30, van dos commits: una corrección de spec y los tests.

## Commit 1: corrección de spec
Al revisar el código integrado encontré dos cosas que el diseño de F10 suponía mal:
1. **La mesa no se puede cargar por `mesa_id`.** F04 resuelve `Pedido.mesa` con `referenciaDePedido(pedido.id)`, que distingue entre mesa, retiro confirmado, texto histórico pendiente y pedido sin dato; un `mesa_id` en `null` no siempre es un retiro. El loader pasa a ser `referenciaMesaPorPedido` y agrupa esa misma consulta por pedido.
2. **Dónde viven los loaders.** Apollo copia el contexto superficialmente en cada operación (lo verifiqué en `cloneObject`), así que los loaders pueden ir como propiedad propia del contexto. Además, `loadersDe(contexto)` los crea si faltan. Con eso, los tests de F05, F06 y S30, que arman contextos a mano, **no se tocan**; el diseño original preveía adaptarlos.

## Commit 2: tests en rojo, más `dataloader@2.2.3` fijado (tarea 1.1)
La dependencia ya estaba en el lockfile como transitiva de Codegen, así que el lockfile cambia solo una línea.

| Archivo | Casos | Rojo |
|---|---|---|
| `tests/unit/f10-loaders.test.ts` | CA-02: claves repetidas, desordenadas e inexistentes en los cuatro lotes; pedidos por mesa con argumentos distintos (una lectura por cada combinación de argumentos) | Falta `lotesDePedidos` |
| `tests/resolvers/f10-loaders.test.ts` | CA-03: loaders distintos por petición y por `crearContexto`; un anónimo no dispara la carga. CA-04: solo se usan los loaders de los campos seleccionados | Falta `crearLoaders`, y el contexto no tiene loaders |
| `tests/integration/f10-n-mas-uno.test.ts` | CA-01 y CA-05, con 20 pedidos reales en 5 mesas, 3 ítems cada uno y un producto dado de baja; cuenta las consultas en `pool.query` | **6 contra 101** y **3 contra 41** consultas |

La consigna pide exactamente esa evidencia: el conteo muestra el N+1 real y es justo lo que el diseño había calculado.

**Resultados:**
- **F10:** 8 tests fallan.
- **`npm test`:** 318 pasan y 12 fallan; 8 son de F10 y 4 son los de Windows de siempre.
- **`npm run test:seguridad`:** 176/176.
- **Typecheck:** OK.

## Para commitear y subir
```powershell
git add openspec/changes/f10-dataloader-pedidos
git commit -m "spec: F10 carga la mesa por pedido y loaders por contexto"

git add package.json package-lock.json tests/unit/f10-loaders.test.ts tests/resolvers/f10-loaders.test.ts tests/integration/f10-n-mas-uno.test.ts
git commit -m "test: F10 dataloader y N+1 (rojo)"

git push -u origin feat/dataloader-pedidos
```

## Etapa verde
Cuando confirmes el push, implemento:
- **las lecturas por lote**, parametrizadas con `= ANY($1)`, incluida la función de ventana para la página de cada mesa;
- **`src/graphql/loaders.ts`**;
- **los loaders en el contexto**;
- **el cambio de los cuatro resolvers**, dejando `soloPersonal` antes de la carga.

El objetivo es pasar de 101 a 4 consultas.

### Conrado · 2026-12-08 21:33:57 UTC

Pusheado

### Claude Code · 2026-12-08 21:34:39 UTC

Tu commit rojo ya está subido. Antes de implementar encontré un detalle que conviene dejar claro en la spec.

Los tests de resolvers de F05, F06 y S30 arman contextos sin loaders y simulan las lecturas por elemento: `listarItems`, `catalogo.obtener`, `referenciaDePedido` y `listarParaPersonal`. Si para esos contextos `loadersDe` creara loaders con las lecturas por lote nuevas, esos tests llamarían a funciones que sus simulaciones no tienen y fallarían. Por eso, para un contexto sin loaders, `loadersDe` los arma sobre **las lecturas por elemento previas a F10**. Los contextos reales (`crearContexto`) siempre usan las lecturas por lote. Lo agrego al diseño, en un commit de spec, y verifico que esté al día.

Herramienta: **Bash** — Verify push and clarify the loadersDe fallback in the F10 design

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && git fetch -q origin; git status -sb | head -1; git log --oneline -2; cat > "C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/f10spec2.cjs" <<'EOF'
const fs = require('fs');
const f = 'openspec/changes/f10-dataloader-pedidos/design.md';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const a = "Los resolvers obtienen los loaders con `loadersDe(contexto)`, que los crea y los guarda en el contexto si faltan: los contextos armados a mano en pruebas anteriores siguen siendo válidos sin modificarlas.";
if (!s.includes(a)) throw new Error('falta');
s = s.replace(a, "Los resolvers obtienen los loaders con `loadersDe(contexto) […]
```

Resultado:

```text
## feat/dataloader-pedidos...origin/feat/dataloader-pedidos
6bdfa55 test: F10 dataloader y N+1 (rojo)
c169aea spec: F10 carga la mesa por pedido y loaders por contexto
Change 'f10-dataloader-pedidos' is valid
```

### Claude Code · 2026-12-08 21:34:48 UTC

Ahora las lecturas por lote en los servicios, empezando por la referencia de mesa: la comparto con `referenciaDePedido` para no duplicar la traducción.

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\src\services\mesas.service.ts`

Herramienta: **Bash** — Check that the shared SELECT constant passes the SQL interpolation rule

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run check:security 2>&1 | grep -E "SQLI-01|Todos los controles"
```

Resultado:

```text
✔ SQLI-01   Ninguna consulta SQL interpola la entrada del usuario
  ✔ Todos los controles críticos están cubiertos (37/37).
```

Herramienta: **Bash** — Write full SQL for mesa references and add batch reads for items, mesas and products

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const f = 'src/services/mesas.service.ts';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (a, b) => { if (!s.includes(a)) throw new Error('falta ' + a.slice(0, 40)); s = s.replace(a, b); };
r("const SELECT_REFERENCIA = `SELECT p.id AS pedido_id, m.id, m.numero, p.mesa IS NOT NULL AS tiene_texto, p.retiro_confirmado\n     FROM pedidos p LEFT JOIN mesas m ON m.id = p.mesa_id`;\n\n", '');
r("await query<FilaReferencia>(`${SELECT_REFERENCIA} WHERE p.id = $1`, [pedidoId]);",
  "await query<FilaReferencia>(\n    `SELECT p.id AS pedido_id, m.id, m.numero, p.mesa IS NOT NULL AS tiene_texto, p.ret […]
```

Resultado:

```text
(Bash completed with no output)
```

### Claude Code · 2026-12-08 21:35:21 UTC

Ahora `src/graphql/loaders.ts`: las funciones de lote, los DataLoader por petición, `lecturasPorElemento` y `loadersDe`.

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\src\graphql\loaders.ts`

### Claude Code · 2026-12-08 21:35:42 UTC

Ahora el contexto y los cuatro resolvers.

Herramienta: **Bash** — Wire loaders into the context and the four relation resolvers

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const leer = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (f, pares) => { let s = leer(f); for (const [a, b] of pares) { if (!s.includes(a)) throw new Error(`${f}: falta ${a.slice(0, 60)}`); s = s.replace(a, b); } fs.writeFileSync(f, s); };

r('src/graphql/contexto.ts', [
  ["import type { UsuarioSesion } from '../tipos';", "import type { UsuarioSesion } from '../tipos';\nimport { crearLoaders, type Loaders } from './loaders';"],
  ["  usuario: UsuarioSesion | null;\n}", "  usuario: UsuarioSesion | null;\n  /** F10: loaders de la petición; nunca se comparten entre peticiones. */\n  loade […]
```

Resultado:

```text
id: (mesa) => String(mesa.id),
  // S30: reservado al personal; el rol se controla antes de cargar (F10: el loader no decide permisos).
  pedidos: soloPersonal((mesa: MesaPersistida, args: MesaPedidosArgs, contexto: ContextoGraphQL) => loadersDe(contexto).pedidosPorMesa.load({
    mesaId: mesa.id,
    ...(args.estado ? { estado: estadoAPersistido(args.estado) } : {}),
    ...leerPaginacion(args),
  })),
};
tests/integration/s25-introspeccion.test.ts(130,26): error TS2322: Type 'Promise<{ req: Request<ParamsDictionary, any, any, ParsedQs, Record<string, any>>; res: Response<any, Record<string, any>>; usuario: null; }>' is not assignable to type 'Promise<ContextoGraphQL>'.
```

Herramienta: **Bash** — See how the S25 test builds a context

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && sed -n 120,136p tests/integration/s25-introspeccion.test.ts
```

Resultado:

```text
});

test('S25-CA-02 la instancia real de Apollo en producción tiene deshabilitada su landing', async () => {
  const respuesta = await servidor.executeHTTPGraphQLRequest({
    httpGraphQLRequest: {
      method: 'GET',
      headers: new HeaderMap([['accept', 'text/html'], ['apollo-require-preflight', 'true']]),
      search: '',
      body: undefined,
    },
    context: async () => ({ req: { headers: {} } as Request, res: {} as Response, usuario: null }),
  });

  if (respuesta.body.kind !== 'complete') throw new Error('Se esperaba una respuesta completa para GET.');
  expect.soft(respuesta.headers.get('content-type') ?? '').not.toMatch(/^text\/html/i);
  expect(/<(?:!doctype\s+)?html\b/i.test(respuesta.body.string)).toBe(false);
});
```

Herramienta: **Bash** — Make context loaders optional, typecheck and run F10 tests

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const f = 'src/graphql/contexto.ts';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const a = "  /** F10: loaders de la petición; nunca se comparten entre peticiones. */\n  loaders: Loaders;\n}";
if (!s.includes(a)) throw new Error('falta');
s = s.replace(a, "  /**\n   * F10: loaders de la petición; nunca se comparten entre peticiones. crearContexto\n   * siempre los crea; los resolvers los leen con loadersDe, que cubre contextos sin ellos.\n   */\n  loaders?: Loaders;\n}");
fs.writeFileSync(f, s);
EOF
npm run typecheck 2>&1 | grep "error TS" | head -5; npx vitest run --project unitarios --project  […]
```

Resultado:

```text
× F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (ítems por pedido) 135ms
     × F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (productos por ID) 3ms
     × F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (referencia de mesa) 2ms
     × F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (pedidos por mesa) 2ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: F10 debe exportar lotesDePedidos: expected undefined to be type of 'function'
AssertionError: F10 debe exportar lotesDePedidos: expected undefined to be type of 'function'
AssertionError: F10 debe exportar lotesDePedidos: expected undefined to be type of 'function'
AssertionError: F10 debe exportar lotesDePedidos: expected undefined to be type of 'function'
 Test Files  1 failed | 2 passed (3)
```

Herramienta: **Bash** — Load services lazily in loaders.ts and rerun F10 tests

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const f = 'src/graphql/loaders.ts';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (a, b) => { if (!s.includes(a)) throw new Error('falta ' + a.slice(0, 60)); s = s.split(a).join(b); };
r(`import DataLoader from 'dataloader';
import * as catalogo from '../services/catalogo.service';
import * as mesas from '../services/mesas.service';
import * as pedidos from '../services/pedidos.service';
import type { PedidoCabecera, PedidoItemPersistido, ProductoConPrecio, ReferenciaMesaPedido } from '../tipos';`,
`import DataLoader from 'dataloader';
import type { FiltrosPorMesa } from '../services/ped […]
```

Resultado:

```text
Test Files  3 passed (3)
      Tests  8 passed (8)
```

### Claude Code · 2026-12-08 21:36:56 UTC

Los 8 tests de F10 pasan. Para tener la evidencia exacta del conteo, mido los números reales con una copia descartable del test.

Herramienta: **Bash** — Measure the real SQL query counts with a throwaway copy of the test

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
let s = fs.readFileSync('tests/integration/f10-n-mas-uno.test.ts', 'utf8').replace(/\r\n/g, '\n');
s = s.split("expect(conteos[20], `Consultas SQL:").join("require('node:fs').appendFileSync('C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt', JSON.stringify(conteos) + '\\n');\n  expect(conteos[20], `Consultas SQL:");
fs.writeFileSync('tests/integration/_diag_conteos.test.ts', s);
EOF
rm -f C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt; npx vitest run --project http tests/integration/_diag_conteos.test.ts 2>&1 | grep -E "Tests "; rm -f tests/ […]
```

Resultado:

```text
Exit code 1
      Tests  no tests
cat: 'C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt': No such file or directory
```

Herramienta: **Bash** — Measure the real SQL query counts using an ESM import

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
let s = fs.readFileSync('tests/integration/f10-n-mas-uno.test.ts', 'utf8').replace(/\r\n/g, '\n');
s = "import { appendFileSync } from 'node:fs';\n" + s.split("expect(conteos[20], `Consultas SQL:").join("appendFileSync('C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt', JSON.stringify(conteos) + '\\n');\n  expect(conteos[20], `Consultas SQL:");
fs.writeFileSync('tests/integration/_diag_conteos.test.ts', s);
EOF
npx vitest run --project http tests/integration/_diag_conteos.test.ts 2>&1 | grep -E "Tests |Error" | head -3; rm -f tests/integration/_diag_conteos.test.ts; cat C:/Use […]
```

Resultado:

```text
Exit code 1
Error: Transform failed with 1 error:
      Tests  no tests
cat: 'C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt': No such file or directory
```

Herramienta: **Bash** — Retry the count measurement and capture any transform error

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
let s = fs.readFileSync('tests/integration/f10-n-mas-uno.test.ts', 'utf8').replace(/\r\n/g, '\n');
const marca = "  expect(conteos[20], `Consultas SQL:";
s = "import { appendFileSync } from 'node:fs';\n" + s.split(marca).join("  appendFileSync('C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt', JSON.stringify(conteos) + String.fromCharCode(10));\n" + marca);
fs.writeFileSync('tests/integration/_diag_conteos.test.ts', s);
EOF
npx vitest run --project http tests/integration/_diag_conteos.test.ts > C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/diag.log 2> […]
```

Resultado:

```text
Tests  2 passed (2)
{"1":4,"20":4}
{"1":3,"20":3}
```

Herramienta: **Bash** — Run full verification for F10 and compare tests with RED

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run codegen >/dev/null 2>&1; git diff --ignore-all-space --stat src/graphql/generated | tail -1; git checkout -- src/graphql/generated 2>/dev/null; npm run typecheck 2>&1 | grep -c "error TS"; npm test 2>&1 | grep -E "^ +Tests |^ FAIL" | sed -E 's/ > .*//' | sort | uniq -c; echo ====; npm run test:seguridad 2>&1 | grep -E "^ +Tests |^ FAIL"; npm run check:security 2>&1 | grep -E "Todos los controles|✘"; git diff --stat 6bdfa55 -- tests | tail -1; echo "(vacío = tests sin cambios respecto del rojo)"
```

Resultado:

```text
warning: LF will be replaced by CRLF in src/graphql/generated/resolvers-types.ts.
The file will have its original line endings in your working directory
0
      1       Tests  7 failed | 323 passed (330)
      4  FAIL  |http| tests/integration/f01-ciclo-de-vida.test.ts
      2  FAIL  |resolvers| tests/resolvers/f04-migracion.test.ts
      3  FAIL  |resolvers| tests/resolvers/s30-autorizacion-campo.test.ts
      1  FAIL  |unitarios| tests/unit/f01-codegen.test.ts
====
 FAIL  |seguridad-graphql| tests/resolvers/s30-autorizacion-campo.test.ts > S30-CA-02 entrega cliente y pedidos de la mesa filtrados y paginados al personal (admin)
 FAIL  |seguridad-graphql| tests/resolvers/s30-autorizacion-campo.test.ts > S30-CA-02 entrega cliente y pedidos de la mesa filtrados y paginados al personal (barista)
 FAIL  |seguridad-graphql| tests/resolvers/s30-autorizacion-campo.test.ts > S30-CA-02 entrega cliente y pedidos de la mesa filtrados y paginados al personal (mozo)
      Tests  3 failed | 173 passed (176)
  ✔ Todos los controles críticos están cubiertos (37/37).
(vacío = tests sin cambios respecto del rojo)
```

Herramienta: **Bash** — Inspect the S30-CA-02 regression under F10

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npx vitest run --project resolvers tests/resolvers/s30-autorizacion-campo.test.ts 2>&1 | grep -E "AssertionError|Expected|Received|^\s+[-+]" | head -30
```

Resultado:

```text
AssertionError: expected { pedido: { cliente: 'Caro', …(1) } } to deeply equal { pedido: { cliente: 'Caro', …(1) } }
- Expected
+ Received
```

Herramienta: **Bash** — Show the full diff of the S30-CA-02 failure

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npx vitest run --project resolvers tests/resolvers/s30-autorizacion-campo.test.ts -t "admin" 2>&1 | sed -n '/AssertionError/,/❯ tests/p' | head -50
```

Resultado:

```text
AssertionError: expected { pedido: { cliente: 'Caro', …(1) } } to deeply equal { pedido: { cliente: 'Caro', …(1) } }

- Expected
+ Received

@@ -1,29 +1,12 @@
  {
    "pedido": {
      "cliente": "Caro",
      "mesa": {
        "ninguno": [],
-       "pagina": [
-         {
-           "id": "8",
-         },
-         {
-           "id": "9",
-         },
-       ],
-       "pendientes": [
-         {
-           "id": "7",
-         },
-         {
-           "id": "9",
[… 14 líneas omitidas]
```

Herramienta: **Bash** — Reproduce the multi-argument batch case for one mesa

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && cat > tests/unit/_diag_lotes.test.ts <<'EOF'
import { writeFileSync } from 'node:fs';
import { test } from 'vitest';
import { lotesDePedidos } from '../../src/graphql/loaders';
test('diag', async () => {
  const filas = [7, 8, 9, 10, 11].map((id, i) => ({ id, mesa_id: 104, estado: ['abierto', 'preparando', 'abierto', 'listo', 'abierto'][i] }));
  const llamadas: unknown[] = [];
  const lotes = lotesDePedidos({
    listarItemsDePedidos: async () => [], obtenerProductosPorIds: async () => [], referenciasDePedidos: async () => [],
    listarPorMesas: async (mesaIds, f) => { llamadas.push([mesaIds, f]); return filas.filter((p) => mesaIds.includes(p.mesa_ […]
```

Resultado:

```text
Tests  1 passed (1)
{"r":[[7,8,9,10,11],[7,9,11],[8,9],[]],"llamadas":[[[104],{"limit":20,"offset":0}],[[104],{"estado":"abierto","limit":20,"offset":0}],[[104],{"limit":2,"offset":1}],[[104],{"estado":"entregado","limit":20,"offset":0}]]}
```

Herramienta: **Bash** — Record listarParaPersonal mock calls in the S30 path

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
let s = fs.readFileSync('tests/resolvers/s30-autorizacion-campo.test.ts', 'utf8').replace(/\r\n/g, '\n');
s = "import { writeFileSync } from 'node:fs';\n" + s;
s = s.replace("    expect(errors).toBeUndefined();\n    expect(data).toEqual({\n      pedido: {\n        cliente: 'Caro',",
  "    writeFileSync('C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/s30.txt', JSON.stringify({ calls: vi.mocked(listarParaPersonal).mock.calls, results: await Promise.all(vi.mocked(listarParaPersonal).mock.results.map((r) => r.value)) }));\n    expect(errors).toBeUndefined();\n    expect(data).toEqual({\n   […]
```

Resultado:

```text
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      Tests  1 failed | 5 skipped (6)
[{"mesaId":104,"limit":20,"offset":0}] -> [ 7, 8, 9, 10, 11 ]
```

### Claude Code · 2026-12-08 21:41:27 UTC

Solo se registra **una** llamada, la de `todos`. Las variantes con otros argumentos nunca llegan a la lectura. Reproduzco el caso con el loader real (DataLoader) y no solo con la función de lote.

Herramienta: **Bash** — Reproduce with the real DataLoader instance

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && cat > tests/unit/_diag_loader.test.ts <<'EOF'
import { writeFileSync } from 'node:fs';
import { test } from 'vitest';
import { crearLoaders } from '../../src/graphql/loaders';
test('diag', async () => {
  const filas = [7, 8, 9, 10, 11].map((id, i) => ({ id, mesa_id: 104, estado: ['abierto', 'preparando', 'abierto', 'listo', 'abierto'][i] }));
  const llamadas: unknown[] = [];
  const loaders = crearLoaders({
    listarItemsDePedidos: async () => [], obtenerProductosPorIds: async () => [], referenciasDePedidos: async () => [],
    listarPorMesas: async (mesaIds, f) => { llamadas.push([mesaIds, f]); return filas.filter((p) => mesaIds.includes(p.mesa_i […]
```

Resultado:

```text
Tests  1 passed (1)
{"r":[[7,8,9,10,11],[7,9,11],[8,9],[]],"llamadas":[[[104],{"limit":20,"offset":0}],[[104],{"estado":"abierto","limit":20,"offset":0}],[[104],{"limit":2,"offset":1}],[[104],{"estado":"entregado","limit":20,"offset":0}]]}
```

Herramienta: **Bash** — Record the keys passed to DataLoader.load in the S30 path

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
let s = fs.readFileSync('tests/resolvers/s30-autorizacion-campo.test.ts', 'utf8').replace(/\r\n/g, '\n');
s = "import { writeFileSync } from 'node:fs';\nimport DataLoader from 'dataloader';\n" + s;
s = s.replace("  async (rol) => {\n    const { data, errors } = resultado(await ejecutar(rol, `query Personal {",
  "  async (rol) => {\n    const cargas = vi.spyOn(DataLoader.prototype, 'load');\n    const { data, errors } = resultado(await ejecutar(rol, `query Personal {");
s = s.replace("    expect(errors).toBeUndefined();\n    expect(data).toEqual({\n      pedido: {\n        cliente: 'Caro',",
  "    writeFileSy […]
```

Resultado:

```text
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      Tests  1 failed | 5 skipped (6)
{"claves":[7,{"mesaId":104,"limit":20,"offset":0},{"mesaId":104,"estado":"abierto","limit":20,"offset":0},{"mesaId":104,"limit":2,"offset":1},{"mesaId":104,"estado":"entregado","limit":20,"offset":0}]}
```

### Claude Code · 2026-12-08 21:42:06 UTC

Las claves que llegan son correctas. Entonces el problema está en `lecturasPorElemento.listarPorMesas`. Lo reproduzco aislado, con la misma simulación que usa S30.

Herramienta: **Bash** — Reproduce the per-element fallback path in isolation

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && cat > tests/unit/_diag_elem.test.ts <<'EOF'
import { writeFileSync } from 'node:fs';
import { test, vi } from 'vitest';
import { crearLoaders, lecturasPorElemento } from '../../src/graphql/loaders';
import { listarParaPersonal } from '../../src/services/pedidos.service';
vi.mock('../../src/services/pedidos.service', () => ({ listarParaPersonal: vi.fn() }));
test('diag', async () => {
  const filas = [7, 8, 9, 10, 11].map((id, i) => ({ id, mesa_id: 104, estado: ['abierto', 'preparando', 'abierto', 'listo', 'abierto'][i] }));
  vi.mocked(listarParaPersonal).mockImplementation(async ({ mesaId, estado, limit, offset }) =>
    filas.filter((p) => p.mesa_i […]
```

Resultado:

```text
Exit code 1
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: TEST_DATABASE_URL debe apuntar a origen_test con origen_test_app, contraseña y puerto en 127.0.0.1.
     20|     throw new Error(error);
      Tests  1 failed (1)
cat: 'C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/elem.txt': No such file or directory
```

Herramienta: **Bash** — Strip service imports, real readers and loadersDe from loaders.ts

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const f = 'src/graphql/loaders.ts';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const cortar = (desde, hasta) => {
  const i = s.indexOf(desde); const j = s.indexOf(hasta, i);
  if (i < 0 || j < 0) throw new Error('no encontrado: ' + desde.slice(0, 40));
  const fragmento = s.slice(i, j); s = s.slice(0, i) + s.slice(j); return fragmento;
};
// 1. Encabezado: sin servicios.
s = s.replace(/\/\/ Los servicios se cargan[\s\S]*?const mesas = \(\) => import\('..\/services\/mesas.service'\);\n/, '');
// 2. Quitar lecturasReales y lecturasPorElemento (pasan a lecturas.ts).
cortar('const lecturasReales:  […]
```

Resultado:

```text
[stdin]:6
  if (i < 0 || j < 0) throw new Error('no encontrado: ' + desde.slice(0, 40));
                      ^

Error: no encontrado: /** Loaders del contexto; si faltan
    at cortar ([stdin]:6:29)
    at [stdin]:15:1
    at runScriptInThisContext (node:internal/vm:219:10)
    at node:internal/process/execution:451:12
    at [stdin]-wrapper:6:24
    at runScriptInContext (node:internal/process/execution:449:60)
    at evalFunction (node:internal/process/execution:283:30)
    at evalTypeScript (node:internal/process/execution:295:3)
    at node:internal/main/eval_stdin:51:5
    at ReadStream.<anonymous> (node:internal/process/execution:205:5)

Node.js v24.21.0

/** Loaders del contexto; si faltan (contexto armado a mano), los crea con lecturas por elemento. */
export function loadersDe(contexto: { loaders?: Loaders }): Loaders {
  contexto.loaders ??= crearLoaders(lecturasPorElemento);
  return contexto.loaders;
}
import DataLoader from 'dataloader';
import type { FiltrosPorMesa } from '../services/pedidos.service';
[… 6 líneas omitidas]
```

### Claude Code · 2026-12-08 21:42:42 UTC

El script se cortó antes de escribir, así que el archivo quedó intacto. Reescribo los dos módulos completos, más claro que editar por partes.

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\src\graphql\loaders.ts`

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\src\graphql\lecturas.ts`

Herramienta: **Bash** — Point resolvers and context to the new lecturas module and typecheck

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && sed -i "s#import { loadersDe } from '../loaders';#import { loadersDe } from '../lecturas';#" src/graphql/resolvers/Pedido.ts src/graphql/resolvers/ItemPedido.ts src/graphql/resolvers/Mesa.ts && sed -i "s#import { crearLoaders, type Loaders } from './loaders';#import { crearLoadersDePeticion } from './lecturas';\nimport type { Loaders } from './loaders';#; s#  loaders: Loaders = crearLoaders();#  loaders: Loaders = crearLoadersDePeticion();#" src/graphql/contexto.ts && grep -n "loaders\|lecturas" src/graphql/contexto.ts src/graphql/resolvers/*.ts | head; npm run typecheck 2>&1 | grep "error TS" | head -5
```

Resultado:

```text
src/graphql/contexto.ts:4:import { crearLoadersDePeticion } from './lecturas';
src/graphql/contexto.ts:5:import type { Loaders } from './loaders';
src/graphql/contexto.ts:10:   * F10: loaders de la petición; nunca se comparten entre peticiones. crearContexto
src/graphql/contexto.ts:11:   * siempre los crea; los resolvers los leen con loadersDe, que cubre contextos sin ellos.
src/graphql/contexto.ts:13:  loaders?: Loaders;
src/graphql/contexto.ts:18:  loaders: Loaders = crearLoadersDePeticion();
src/graphql/resolvers/ItemPedido.ts:4:import { loadersDe } from '../lecturas';
src/graphql/resolvers/ItemPedido.ts:9:    const producto = item.productoVenta ?? await loadersDe(contexto).productoPorId.load(item.producto_id);
src/graphql/resolvers/Mesa.ts:6:import { loadersDe } from '../lecturas';
src/graphql/resolvers/Mesa.ts:12:  pedidos: soloPersonal((mesa: MesaPersistida, args: MesaPedidosArgs, contexto: ContextoGraphQL) => loadersDe(contexto).pedidosPorMesa.load({
```

### Claude Code · 2026-12-08 21:43:13 UTC

Typecheck sin errores. Corro F10, S30 y las suites completas.

Herramienta: **Bash** — Run F10, S30 and the full suites after restructuring

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npx vitest run --project unitarios --project resolvers --project http tests/unit/f10 tests/resolvers/f10 tests/integration/f10 tests/resolvers/s30 2>&1 | grep -E "×|Test Files|Tests " | head -6; npm test 2>&1 | grep -E "^ +Tests |^ FAIL" | sed -E 's/ > .*//' | sort | uniq -c; echo ===; npm run test:seguridad 2>&1 | grep -E "^ +Tests |^ FAIL"; npm run check:security 2>&1 | grep -E "Todos los controles|✘"
```

Resultado:

```text
Test Files  4 passed (4)
      Tests  14 passed (14)
      1       Tests  4 failed | 326 passed (330)
      4  FAIL  |http| tests/integration/f01-ciclo-de-vida.test.ts
      2  FAIL  |resolvers| tests/resolvers/f04-migracion.test.ts
      1  FAIL  |unitarios| tests/unit/f01-codegen.test.ts
===
      Tests  176 passed (176)
  ✔ Todos los controles críticos están cubiertos (37/37).
```

Herramienta: **Bash** — Re-measure SQL counts and find the loaders section in the design

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && rm -f C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt && node - <<'EOF'
const fs = require('fs');
let s = fs.readFileSync('tests/integration/f10-n-mas-uno.test.ts', 'utf8').replace(/\r\n/g, '\n');
const marca = "  expect(conteos[20], `Consultas SQL:";
s = "import { appendFileSync } from 'node:fs';\n" + s.split(marca).join("  appendFileSync('C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/conteos.txt', JSON.stringify(conteos) + String.fromCharCode(10));\n" + marca);
fs.writeFileSync('tests/integration/_diag_conteos.test.ts', s);
EOF
npx vitest run --project http tests/integration/_diag_conteos. […]
```

Resultado:

```text
{"1":4,"20":4}
{"1":3,"20":3}
31:### Loaders (`src/graphql/loaders.ts`)
33:`crearLoaders(lecturas = lecturasReales)` devuelve un objeto nuevo en cada llamada:
```

Herramienta: **Bash** — Document the module split, mark tasks and list changed files

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && cat > "C:/Users/[OMITIDO]/AppData/Local/Temp/claude/s/089765650970/scratchpad/f10spec3.cjs" <<'EOF'
const fs = require('fs');
const f = 'openspec/changes/f10-dataloader-pedidos/design.md';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const a = "### Loaders (`src/graphql/loaders.ts`)\n\n`crearLoaders(lecturas = lecturasReales)` devuelve un objeto nuevo en cada llamada:";
if (!s.includes(a)) throw new Error('falta');
s = s.replace(a, "### Loaders (`src/graphql/loaders.ts` y `src/graphql/lecturas.ts`)\n\n`loaders.ts` no importa servicios: define `LecturasPorLote`, las funciones de lote y `crearLoaders(lecturas)`, así se prueba sin configur […]
```

Resultado:

```text
Change 'f10-dataloader-pedidos' is valid
0
diffcheck=0
 M openspec/changes/f10-dataloader-pedidos/design.md
 M openspec/changes/f10-dataloader-pedidos/tasks.md
 M src/graphql/contexto.ts
 M src/graphql/resolvers/ItemPedido.ts
 M src/graphql/resolvers/Mesa.ts
 M src/graphql/resolvers/Pedido.ts
 M src/services/catalogo.service.ts
 M src/services/mesas.service.ts
 M src/services/pedidos.service.ts
?? src/graphql/lecturas.ts
?? src/graphql/loaders.ts
[This command modified 2 files you've previously read: openspec\changes\f10-dataloader-pedidos\design.md, openspec\changes\f10-dataloader-pedidos\tasks.md. Call Read before editing.]
```

### Claude Code · 2026-12-08 21:46:46 UTC

La etapa verde de F10 está lista en `feat/dataloader-pedidos`. Los tests de F10 pasan y **la consulta de 20 pedidos con detalle pasó de 101 consultas SQL a 4**. Los tests no cambiaron respecto del commit rojo.

## Conteos medidos contra PostgreSQL
| Consulta | Antes de F10 (1 / 20 pedidos) | Con F10 (1 / 20 pedidos) |
|---|---:|---:|
| Pedidos con ítems, productos, variedades y mesas | 6 / **101** | 4 / **4** |
| Pedidos de las mesas de la lista (página por mesa) | 3 / **41** | 3 / **3** |

Estos números sirven para `REST-VS-GRAPHQL.md` y para el video.

## Implementación
- **Servicios: lecturas por lote**, todas parametrizadas con `= ANY($1::integer[])`:
  - `listarItemsDePedidos`.
  - `listarPorMesas`: usa una función de ventana para paginar cada mesa por separado.
  - `catalogo.obtenerPorIds`: incluye productos dados de baja.
  - `mesas.referenciasDePedidos`: comparte la traducción con `referenciaDePedido`.
- **[src/graphql/loaders.ts](src/graphql/loaders.ts):** lógica pura de lotes y `crearLoaders(lecturas)`, sin importar servicios.
- **[src/graphql/lecturas.ts](src/graphql/lecturas.ts):** lecturas reales, `lecturasPorElemento` y `loadersDe`.
- **Contexto:** `crearContexto` crea loaders nuevos en cada petición.
- **Resolvers:** `Pedido.items`, `Pedido.mesa`, `ItemPedido.producto` y `Mesa.pedidos` ahora usan los loaders. En `Mesa.pedidos`, `soloPersonal` sigue ejecutándose antes de la carga.

## Un problema real que apareció en el camino
En la primera versión, `loaders.ts` cargaba los servicios con `import()` dinámico, para poder importarse sin configuración de la base. Los tests de F10 pasaban, pero se rompió **S30-CA-02**: cuando una mesa pedía `pedidos` con argumentos distintos en la misma consulta, esas variantes volvían vacías.

Lo investigué paso a paso. La lógica de lotes y DataLoader daban el resultado correcto por separado; la causa era que **`vi.mock` no intercepta de forma confiable los `import()` dinámicos concurrentes**. La primera variante llegaba a la simulación y las demás cargaban el servicio real, que leía la base de test vacía. En producción no se habría notado, porque ahí no hay simulaciones, pero no era una base confiable.

**Solución:** imports estáticos y dos módulos. `loaders.ts` queda puro y `lecturas.ts` importa los servicios. Es un buen caso para `USO-DE-IA.md`: un error mío que la regresión de S30 detectó antes de integrar.

También descarté un atajo: mi primera versión de `mesas.service.ts` armaba el SQL con una constante interpolada al principio de la plantilla. Eso pasaba `check:security` solo porque esa regla busca `${` después de una palabra SQL. Escribí las consultas completas.

## Ajustes de spec (un commit aparte)
El diseño de F10 ahora documenta tres cosas:
- `loadersDe` usa las lecturas por elemento previas a F10 cuando el contexto no trae loaders. Así los tests de F05, F06 y S30 no se modifican.
- La separación entre `loaders.ts` y `lecturas.ts`, y por qué los imports son estáticos.
- `loaders` es opcional en `ContextoGraphQL`. Si fuera obligatorio, el chequeo de tipos rompería el test de S25 de Vladimir, que arma un contexto sin loaders. El contexto real siempre los crea.

## Resultados
| Comando | Resultado |
|---|---|
| Tests de F10, más las regresiones de F05, F06 y S30 | OK |
| `npm test` | 326/330; los 4 fallos son los de Windows de siempre |
| `npm run test:seguridad` | **176/176** |
| `npm run check:security` | 37/37 |
| Typecheck, `npm run codegen`, `openspec validate --strict` y `git diff --check` | OK |

## Para commitear (3 commits) y subir
```powershell
git add openspec/changes/f10-dataloader-pedidos/design.md
git commit -m "spec: F10 aclara loadersDe y el modulo de lecturas"

git add src/graphql/loaders.ts src/graphql/lecturas.ts src/graphql/contexto.ts src/graphql/resolvers/Pedido.ts src/graphql/resolvers/ItemPedido.ts src/graphql/resolvers/Mesa.ts src/services/pedidos.service.ts src/services/catalogo.service.ts src/services/mesas.service.ts openspec/changes/f10-dataloader-pedidos/tasks.md
git commit -m "feat: F10 dataloader y N+1 (verde)"

openspec archive f10-dataloader-pedidos --yes
git add -A openspec
git commit -m "docs: archive F10 dataloader y N+1"

git push
```

Texto sugerido para el PR hacia `dev`:
> **F10 — DataLoader y N+1.** Spec: PR #38, más las correcciones `c169aea` y la de este PR. RED `6bdfa55`, GREEN y archivado en esta rama.
> **Qué agrega:** cuatro loaders por petición (ítems, productos, referencia de mesa y pedidos por mesa) con lecturas por lote parametrizadas. La página por mesa se arma con una función de ventana. La autorización de S30 sigue ejecutándose antes de cargar.
> **Medición SQL real (1 / 20 pedidos):**
> - Detalle completo: de 6 / 101 a **4 / 4**.
> - Pedidos por mesa: de 3 / 41 a **3 / 3**.
>
> **CA cubiertos:** F10-CA-01 a 05.
> **Resultados:** `test:seguridad` 176/176 y `check:security` 37/37. `npm test` da 326/330; los 4 fallos son de portabilidad a Windows y ya existían. Tests sin cambios respecto del RED.
> **Nota:** `loaders.ts` no importa servicios, y `lecturas.ts` los importa de forma estática, porque con `import()` dinámico `vi.mock` no intercepta bien las cargas concurrentes; lo detectó la regresión de S30-CA-02.

## Lo que sigue
Con F10 cerrás todo tu bloque de dominio y seguridad: S27, S28, F05, F06, S30 y F10. Lo que queda tuyo es frontend y E2E:
- **C07: pantalla de la barra** (`barra.html` y `barra.js`). Depende de C01, que ya está integrado, y de F10.
- **C06: seguimiento en la UI.** Depende de C04 (Luca).
- **E05: E2E de la barista.** Depende de E03 (reset y seed de test, de Vladimir) y de C07.

Lo natural es seguir con C07.
