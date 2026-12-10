# Sesión: S30 autorización por campo

| Campo | Valor |
|---|---|
| Integrante | Conrado Lanusse |
| Tarea | S30 — Autorización por campo (falla 30) |
| Tipo | Seguridad (spec, RED y GREEN) |
| Fecha | 2026-12-07, 11:42 a 12:15 (spec) y 2026-12-08, 18:09 a 18:24 (RED y GREEN), hora de Argentina |
| Herramienta | Claude Code (extensión de VS Code), modelo `claude-opus-5-5` |
| Resultado | `f203b3d` spec (PR #36); `977d227` y `ba225e4` spec, `4cae51d` test (rojo), `3e1e4ec` test, `a82b734` feat (verde) y `a4fc442` archivo (PR #60) |

Dos tramos de una sesión de Claude Code: `2026-12-07T14:42:10Z` a `2026-12-07T15:15:38Z` y `2026-12-08T21:09:32Z` a `2026-12-08T21:24:19Z`. La depuración se describe en el [índice](README.md).

---

### Conrado · 2026-12-07 14:42:10 UTC

Prepara la spec de s30

Herramienta: **Bash** — Check F06 spec commit and remote state

```text
git fetch origin -q; git status -sb | head -3; git log --oneline -1; git log --oneline -5 origin/dev; git branch -r --sort=-committerdate | head -8
```

Resultado:

```text
## spec/f06...origin/spec/f06
c18a40c spec: F06 cola de pedidos
960196d Merge pull request #33 from vladimir-koz/spec/s29
3297674 spec: S29 limite de batching
5f548f8 Merge pull request #31 from vladimir-koz/docs/archivar-s28
9afc65c docs: archive S28 costo y paginacion
959a603 Merge pull request #30 from vladimir-koz/feat/costo-graphql
  origin/dev
  origin/spec/f06
  origin/spec/f05
  origin/spec/s29
  origin/docs/archivar-s28
  origin/feat/costo-graphql
  origin/feat/profundidad-graphql
  origin/HEAD -> origin/master
```

### Claude Code · 2026-12-07 14:42:39 UTC

Las specs de F05 y F06 ya están subidas. Además, S29 de Vladimir ya está en `dev`. Creo `spec/s30` desde `dev` y redacto.

Herramienta: **Bash** — Create spec/s30 branch and scaffold the S30 change

```text
git switch dev -q && git pull --ff-only -q origin dev && git switch -c spec/s30 && OPENSPEC_TELEMETRY=0 openspec new change "s30-autorizacion-campo" 2>&1 | tail -1; OPENSPEC_TELEMETRY=0 openspec list --specs
```

Resultado:

```text
Switched to a new branch 'spec/s30'
Next: openspec status --change s30-autorizacion-campo
Specs:
  endpoint-graphql              requirements 7
  limites-consultas-graphql     requirements 9
```

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\s30-autorizacion-campo\proposal.md`

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\s30-autorizacion-campo\specs\autorizacion-por-campo\spec.md`

Herramienta: **Bash** — Validate the S30 delta spec

```text
OPENSPEC_TELEMETRY=0 openspec validate s30-autorizacion-campo --strict 2>&1 | tail -6
```

Resultado:

```text
Change 's30-autorizacion-campo' is valid
```

### Claude Code · 2026-12-07 14:43:25 UTC

La spec valida. Ahora el diseño y las tareas.

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\s30-autorizacion-campo\design.md`

Herramienta: **Write** `c:\tup\tp4-ciberseguridad-grupo-5\openspec\changes\s30-autorizacion-campo\tasks.md`

Herramienta: **Bash** — Validate the complete S30 change and check whitespace

```text
export OPENSPEC_TELEMETRY=0 && openspec status --change s30-autorizacion-campo | tail -5; openspec validate s30-autorizacion-campo --strict; git add -N openspec && git diff --check >/dev/null 2>&1; echo "diffcheck=$?"; git reset -q; git status --short
```

Resultado:

```text
- Loading change status...
[x] design
[x] tasks

All planning artifacts complete!
Next: openspec instructions apply --change "s30-autorizacion-campo" --json
Change 's30-autorizacion-campo' is valid
diffcheck=0
?? openspec/changes/s30-autorizacion-campo/
```

### Claude Code · 2026-12-07 14:44:23 UTC

La spec de S30 está escrita y pasa la validación estricta de OpenSpec. Está en la rama `spec/s30` (creada desde `dev`, `960196d`, que ya incluye la spec de S29 de Vladimir), en `openspec/changes/s30-autorizacion-campo/`, sin agregar al stage y sin commitear. La spec de F06 ya estaba subida.

## Qué define
Agrega dos campos al esquema, los dos **anulables** y reservados a ADMIN, BARISTA y MOZO:
- `Mesa.pedidos(estado, limit, offset): [Pedido!]`
- `Pedido.cliente: String`

| CA | Nivel | Qué verifica |
|---|---|---|
| S30-CA-01 | Resolvers | Desde el seguimiento público, anónimo y cliente reciben `null` en `cliente` y `mesa.pedidos` (`UNAUTHENTICATED` o `FORBIDDEN`), sin que se lea nada. Estado, total y número de mesa llegan igual. Se prueba directo, con alias y con fragments. Es el ataque de la consigna (`pedido { mesa { pedidos } }`) |
| S30-CA-02 | Resolvers | El personal ve el contacto y los pedidos de la mesa, con filtro, página y orden de llegada |
| S30-CA-03 | Resolvers | Sobre el esquema real: 7 niveles se rechazan, `limit: 51` se rechaza y 6 niveles se ejecuta. Cierra las pruebas que S27 y S28 dejaron para cuando existiera la relación real |
| S30-CA-04 | HTTP con base | La misma consulta, sin cookie y con sesión de mozo. El anónimo no ve `Caro` ni el ID del otro pedido en ninguna parte de la respuesta; el mozo ve todo. Recibe la aserción de contacto que F05 trasladó del test TP4 |
| S30-CA-05 | Unitario | El helper `soloPersonal` controla el rol antes de ejecutar el resolver interno |

## Decisiones de diseño
- **Los campos son anulables a propósito.** Si fueran obligatorios, el error de autorización anularía todo `pedido(id)` y el seguimiento público perdería sus datos por haber pedido un campo prohibido. Con campos anulables, el error queda solo en ese campo.
- **Un helper `soloPersonal(resolver)`.** Va en `autorizacion.ts` y usa `exigirRol` de F06. Controla el rol antes de llamar al servicio o al loader, así F10 puede cambiar la lectura interna sin tocar la autorización.
- **Sin directiva `@auth`.** La descarté porque requiere una dependencia nueva para transformar el esquema, y para dos campos un envoltorio explícito es más simple de probar y de revisar.
- **Riesgo principal, documentado:** si alguien olvida el resolver explícito de `Pedido.cliente`, el resolver por defecto de GraphQL devolvería el contacto a cualquiera. CA-01 y CA-04 lo detectan. Propongo además agregar a `AGENTS.md` la regla de que todo campo sensible se declara anulable y se envuelve en su resolver.

## Para commitear y subir
```powershell
git add openspec/changes/s30-autorizacion-campo
git commit -m "spec: S30 autorizacion por campo"
git push -u origin spec/s30
```
Abrí el PR hacia **`dev`**, con revisión de Vladimir o Luca.

## Estado de tus tareas
| Tarea | Estado |
|---|---|
| S27, S28 | Terminadas y archivadas |
| F05, F06, S30 | Spec lista, esperando revisión e integración (F05 y F06 tienen PR pendiente) |
| F10 | Le falta la spec. Es la última del bloque de dominio y depende de S30 |
| C06, C07, E05 | Frontend y E2E. Dependen de C01, C04 y F10 |

**El cuello de botella es F04 de Vladimir:** sin F04 no se puede implementar F05, y sin F05 no se puede implementar F06, S30 ni F10. Conviene hablarlo con el grupo.

Mientras tanto puedo:
- preparar la spec de **F10 (DataLoader y N+1)**, que completa tus specs del dominio;
- o redactar las secciones 27 y 28 de `SEGURIDAD-GRAPHQL.md`, que ya tienen implementación y evidencia real.

### Conrado · 2026-12-08 21:09:32 UTC

Mergeado. Avancemos.

Herramienta: **Bash** — Verify F06 merge, update dev and create the S30 branch

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && git fetch -q origin --prune; git log --format='%h %an | %s' -8 origin/dev; git status -sb | head -2; git switch dev -q && git pull --ff-only -q origin dev && ls openspec/changes; git switch -c feat/autorizacion-campo; grep -n "type Mesa\|type Pedido" -A9 src/graphql/schema.graphql | head -24
```

Resultado:

```text
15d3834 Conrado Lanusse | Merge pull request #59 from vladimir-koz/feat/cola-pedidos
9dcca1c Conrado Lanusse | docs: archive F06 cola de pedidos
afdfcde Conrado Lanusse | feat: F06 cola de pedidos (verde)
1cbccb8 Conrado Lanusse | test: F06 alinea la nulabilidad con la spec y la codificacion del arnes
4ad815d Conrado Lanusse | spec: F06 corrige la propagacion de errores de la lista
8de3761 Conrado Lanusse | test: F06 cola de pedidos (rojo)
18a359d Conrado Lanusse | spec: F06 ajusta nombres de servicios y prueba de migracion
a088642 Conrado Lanusse | Merge pull request #58 from vladimir-koz/feat/seguir-pedido
## feat/cola-pedidos...origin/feat/cola-pedidos
archive
f07-resenas
f10-dataloader-pedidos
s30-autorizacion-campo
Switched to a new branch 'feat/autorizacion-campo'
71:type Mesa {
72-  id: ID!
73-  numero: Int!
74-}
75-
76-type ItemPedido {
77-  producto: Producto!
78-  cantidad: Int!
79-  subtotal: Int!
80-}
--
[… 10 líneas omitidas]
```

Herramienta: **Bash** — Find the S30 statements about the cliente column

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && grep -n "cliente" openspec/changes/s30-autorizacion-campo/design.md openspec/changes/s30-autorizacion-campo/tasks.md | head
```

Resultado:

```text
openspec/changes/s30-autorizacion-campo/design.md:5:- F05 (spec en revisión) expone `pedido(id)` público con `Pedido { id mesa estado items total creadoEn }` y resolvers por campo; deja fuera `cliente` y `Mesa.pedidos`.
openspec/changes/s30-autorizacion-campo/design.md:9:- `pedidos.cliente` es `TEXT` anulable; F04 lo recibe en `crearPedido`.
openspec/changes/s30-autorizacion-campo/design.md:41:  "Contacto del cliente. Solo ADMIN, BARISTA o MOZO."
openspec/changes/s30-autorizacion-campo/design.md:42:  cliente: String
openspec/changes/s30-autorizacion-campo/design.md:73:| `Pedido.cliente` | `soloPersonal((pedido) => pedido.cliente ?? null)`. **Debe existir explícitamente:** sin él, el resolver por defecto de GraphQL devolvería `cliente` de la fila a cualquiera. |
openspec/changes/s30-autorizacion-campo/design.md:76:Las filas que llegan a `Pedido` incluyen `cliente` (la lectura de F05 selecciona esa columna), pero solo el resolver protegido la entrega. El mapper de Codegen para `Pedido` se declara con la fila real, de modo que el tipo de `Pedido.cliente` queda definido por el resolver explícito.
openspec/changes/s30-autorizacion-campo/design.md:97:Los archivos `s30-*` entran en `npm run test:seguridad` por la selección de S27. Esta spec cubre las regresiones que S27 (tarea de seguimiento) y S28 (S28-CA-05) dejaron para la relación real, y la aserción de contacto que F05 trasladó desde `pedidos.test.ts` («GET /api/pedidos/:id devuelve el pedido con sus items», `cliente === 'Caro'`) al personal autorizado.
openspec/changes/s30-autorizacion-campo/design.md:101:- [Olvidar el resolver explícito de `Pedido.cliente` expondría el contacto por el resolver por defecto] → S30-CA-01 y S30-CA-04 lo detectan pidiendo `cliente` como anónimo; la revisión del PR lo verifica.
openspec/changes/s30-autorizacion-campo/design.md:108:Sin migraciones ni datos. Revertir S30 quita `Mesa.pedidos` y `Pedido.cliente` del SDL; el seguimiento de F05 y la cola de F06 siguen funcionando.
openspec/changes/s30-autorizacion-campo/tasks.md:9:| S30-CA-01 | `S30-CA-01 anula cliente y Mesa.pedidos para anónimo y cliente, directo, con alias y en fragments, sin leer datos` | Resolvers con `executeOperation` |
```

Herramienta: **Bash** — Correct the S30 design and tasks about the cliente column

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const leer = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (f, pares) => { let s = leer(f); for (const [a, b] of pares) { if (!s.includes(a)) throw new Error(`${f}: falta ${a.slice(0, 60)}`); s = s.replace(a, b); } fs.writeFileSync(f, s); };
r('openspec/changes/s30-autorizacion-campo/design.md', [
  ["- `pedidos.cliente` es `TEXT` anulable; F04 lo recibe en `crearPedido`.",
   "- `pedidos.cliente` es `TEXT` anulable; F04 lo recibe en `crearPedido`. Las lecturas de cabecera integradas (`obtener` de F05, `listarParaPersonal` y `cambiarEstadoAtomico` de F06 y el `RETURNING` de `crearPedido`  […]
```

Resultado:

```text
Change 's30-autorizacion-campo' is valid
warning: LF will be replaced by CRLF in openspec/changes/s30-autorizacion-campo/design.md.
The file will have its original line endings in your working directory
warning: LF will be replaced by CRLF in openspec/changes/s30-autorizacion-campo/tasks.md.
The file will have its original line endings in your working directory
 openspec/changes/s30-autorizacion-campo/design.md | 4 ++--
 openspec/changes/s30-autorizacion-campo/tasks.md  | 2 +-
 2 files changed, 3 insertions(+), 3 deletions(-)
```

### Claude Code · 2026-12-08 21:10:26 UTC

La corrección de spec quedó lista y S30 sigue validando. Escribo los tests de la etapa roja, empezando por el unitario del envoltorio `soloPersonal`.

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\tests\unit\s30-autorizacion-campo.test.ts`

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\tests\resolvers\s30-autorizacion-campo.test.ts`

Herramienta: **Bash** — Typecheck and run S30 unit and resolver tests for RED

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run typecheck 2>&1 | grep "error TS" | head; npx vitest run --project unitarios --project resolvers tests/unit/s30 tests/resolvers/s30 2>&1 | grep -E "AssertionError|Error:|Tests " | sort | uniq -c | head
```

Resultado:

```text
1       Tests  11 failed (11)
      2 AssertionError: S30 debe exportar soloPersonal: expected undefined to be type of 'function'
      1 AssertionError: directa: expected undefined to deeply equal { pedido: { …(4) } }
      1 AssertionError: expected 'GRAPHQL_VALIDATION_FAILED' to be 'BAD_USER_INPUT' // Object.is equality
      1 AssertionError: expected [ { …(4) }, { …(4) }, { …(4) }, …(2) ] to be undefined
      1 ⎯⎯⎯⎯⎯⎯ Failed Tests 11 ⎯⎯⎯⎯⎯⎯⎯
```

### Claude Code · 2026-12-08 21:11:13 UTC

Los 11 fallan por el motivo correcto: no existe `soloPersonal` y los campos todavía no están en el esquema. Ahora la integración HTTP de CA-04.

Herramienta: **Write** `C:\tup\tp4-ciberseguridad-grupo-5\tests\integration\s30-autorizacion-campo.test.ts`

Herramienta: **Bash** — Run S30 integration RED and the full suites

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run typecheck 2>&1 | grep "error TS" | head; npx vitest run --project http tests/integration/s30 2>&1 | grep -E "×|AssertionError|Error:|Tests " | head -6; echo ===; npm test 2>&1 | grep -E "^ +Tests |^ FAIL" | sed -E 's/ > .*//' | sort | uniq -c; npm run test:seguridad 2>&1 | grep -E "^ +Tests "
```

Resultado:

```text
× S30-CA-04 devuelve datos públicos y errores por campo al anónimo y el detalle al mozo por POST /graphql 125ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 400 to be 200 // Object.is equality
      Tests  1 failed (1)
===
      1       Tests  16 failed | 306 passed (322)
      4  FAIL  |http| tests/integration/f01-ciclo-de-vida.test.ts
      1  FAIL  |http| tests/integration/s30-autorizacion-campo.test.ts
      2  FAIL  |resolvers| tests/resolvers/f04-migracion.test.ts
      6  FAIL  |resolvers| tests/resolvers/s30-autorizacion-campo.test.ts
      1  FAIL  |unitarios| tests/unit/f01-codegen.test.ts
      5  FAIL  |unitarios| tests/unit/s30-autorizacion-campo.test.ts
      Tests  12 failed | 164 passed (176)
```

### Claude Code · 2026-12-08 21:14:17 UTC

La etapa roja de S30 está lista en la rama `feat/autorizacion-campo`, creada desde `dev` (`15d3834`, que ya incluye F06). Como con F06, van dos commits: primero una corrección de spec y después los tests.

## Commit 1: corrección de spec
El diseño de S30 suponía que las lecturas de pedidos ya traían la columna `cliente`, y no es así. Ninguna la selecciona:
- `obtener` (F05);
- `listarParaPersonal` y `cambiarEstadoAtomico` (F06);
- el `RETURNING` de `crearPedido` (F04).

Ajusté el diseño y la tarea 2.2: S30 agrega `cliente` a esas cuatro lecturas y lo declara como opcional en el tipo `PedidoCabecera`. Que sea opcional evita modificar los tests de F05 y F06, cuyas fixtures no lo tienen.

## Commit 2: tests en rojo
| Archivo | Casos | Por qué fallan |
|---|---|---|
| `tests/unit/s30-autorizacion-campo.test.ts` | CA-05: `soloPersonal` rechaza a anónimo y cliente sin ejecutar el resolver interno, y deja pasar a mozo, barista y admin | No existe `soloPersonal` |
| `tests/resolvers/s30-autorizacion-campo.test.ts` | CA-01: anónimo y cliente, pidiendo los campos sensibles directamente, con alias y dentro de un fragment; verifica `null`, código y `path` de cada error. CA-02: personal con filtro, página y `[]`. CA-03: 7 niveles, `limit: 51` y 6 niveles sobre la relación real | `cliente` y `Mesa.pedidos` no existen en el esquema |
| `tests/integration/s30-autorizacion-campo.test.ts` | CA-04: el anónimo no ve `Caro` ni el ID del otro pedido; el mozo, con login GraphQL, ve todo | Responde 400 por el mismo motivo |

**Resultados:**
- **S30:** 12 tests fallan, todos por el motivo correcto.
- **`npm test`:** 306 pasan y 16 fallan; 12 son de S30 y 4 son los de Windows de siempre.
- **`npm run test:seguridad`:** 164 pasan y 12 fallan, todos de S30 (los archivos `s30-*` entran en esa suite).
- **Typecheck:** OK.

## Para commitear y subir
```powershell
git add openspec/changes/s30-autorizacion-campo
git commit -m "spec: S30 agrega cliente a las lecturas de pedidos"

git add tests/unit/s30-autorizacion-campo.test.ts tests/resolvers/s30-autorizacion-campo.test.ts tests/integration/s30-autorizacion-campo.test.ts
git commit -m "test: S30 autorizacion por campo (rojo)"

git push -u origin feat/autorizacion-campo
```
Todavía no abras el PR: lo abrimos con el commit verde.

## Etapa verde
Cuando confirmes el push, implemento:
- `soloPersonal`;
- la columna `cliente` en las cuatro lecturas;
- `Mesa.pedidos` y `Pedido.cliente` en el SDL, anulables y envueltos con `soloPersonal`.

Después de S30 queda **F10**, con su test que cuenta las consultas SQL.

### Conrado · 2026-12-08 21:15:18 UTC

Pusheado. Continua

Herramienta: **Bash** — Verify push and locate header reads and the PedidoCabecera type

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && git fetch -q origin; git status -sb | head -2; git log --oneline -3; grep -n "RETURNING id, mesa_id, estado, total, creado_en\|SELECT id, mesa_id, estado, total, creado_en" src/services/pedidos.service.ts; grep -n "PedidoCabecera = " -A3 src/tipos.ts
```

Resultado:

```text
## feat/autorizacion-campo...origin/feat/autorizacion-campo
4cae51d test: S30 autorizacion por campo (rojo)
977d227 spec: S30 agrega cliente a las lecturas de pedidos
15d3834 Merge pull request #59 from vladimir-koz/feat/cola-pedidos
36:    'SELECT id, mesa_id, estado, total, creado_en FROM pedidos WHERE id = $1',
53:    `SELECT id, mesa_id, estado, total, creado_en
76:       RETURNING id, mesa_id, estado, total, creado_en`,
146:       RETURNING id, mesa_id, estado, total, creado_en`,
102:export type PedidoCabecera = Pick<Pedido, 'id' | 'estado' | 'total' | 'creado_en'> & {
103-  mesa_id: number | null;
104-};
105-
```

Herramienta: **Bash** — Add cliente to header reads, the soloPersonal wrapper and the SDL fields

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const leer = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (f, pares) => { let s = leer(f); for (const [a, b, n] of pares) { const veces = s.split(a).length - 1; if (veces !== (n ?? 1)) throw new Error(`${f}: ${veces} apariciones de ${a.slice(0, 50)}`); s = s.split(a).join(b); } fs.writeFileSync(f, s); };

// Tipo: cliente opcional en la cabecera.
r('src/tipos.ts', [[
  "export type PedidoCabecera = Pick<Pedido, 'id' | 'estado' | 'total' | 'creado_en'> & {\n  mesa_id: number | null;\n};",
  "export type PedidoCabecera = Pick<Pedido, 'id' | 'estado' | 'total' | 'creado_en'> & {\n  mesa_id: […]
```

Resultado:

```text
90:  creadoEn: String!
91-  "Contacto del cliente. Solo ADMIN, BARISTA o MOZO."
92-  cliente: String
93-}
[SUCCESS] Generate outputs
```

### Claude Code · 2026-12-08 21:15:50 UTC

Ahora los resolvers de `Mesa.pedidos` y `Pedido.cliente`, envueltos con `soloPersonal`.

Herramienta: **Bash** — Implement Mesa.pedidos and Pedido.cliente resolvers, typecheck and run S30 tests

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && grep -n "export type MesaPedidosArgs" -A5 src/graphql/generated/resolvers-types.ts | head -7 && cat > src/graphql/resolvers/Mesa.ts <<'EOF'
import { listarParaPersonal } from '../../services/pedidos.service';
import type { MesaPersistida } from '../../tipos';
import { soloPersonal } from '../autorizacion';
import { estadoAPersistido } from '../estado-pedido';
import type { MesaPedidosArgs, MesaResolvers } from '../generated/resolvers-types';
import { leerPaginacion } from '../validaciones/paginacion';

export const Mesa: MesaResolvers = {
  id: (mesa) => String(mesa.id),
  // S30: reservado al personal; el rol se controla antes de leer.
  pedidos: so […]
```

Resultado:

```text
57:export type MesaPedidosArgs = {
58-  estado?: InputMaybe<EstadoPedido>;
59-  limit?: InputMaybe<Scalars['Int']['input']>;
60-  offset?: InputMaybe<Scalars['Int']['input']>;
61-};
62-
 Test Files  3 passed (3)
      Tests  12 passed (12)
```

### Claude Code · 2026-12-08 21:16:29 UTC

Los 12 tests de S30 pasan. Corro la verificación completa.

Herramienta: **Bash** — Run full verification for S30 and compare tests with RED

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run codegen >/dev/null 2>&1; git diff --ignore-all-space --stat src/graphql/generated | tail -1; npm run typecheck 2>&1 | grep -c "error TS"; npm test 2>&1 | grep -E "^ +Tests |^ FAIL" | sed -E 's/ > .*//' | sort | uniq -c; echo ====; npm run test:seguridad 2>&1 | grep -E "^ +Tests |^ FAIL"; npm run check:security 2>&1 | grep -E "Todos los controles|✘"; git diff --stat 4cae51d -- tests | tail -1; echo "(vacío = tests sin cambios respecto del rojo)"
```

Resultado:

```text
warning: LF will be replaced by CRLF in src/graphql/generated/resolvers-types.ts.
The file will have its original line endings in your working directory
 1 file changed, 13 insertions(+)
0
      1       Tests  5 failed | 317 passed (322)
      4  FAIL  |http| tests/integration/f01-ciclo-de-vida.test.ts
      2  FAIL  |resolvers| tests/resolvers/f04-migracion.test.ts
      1  FAIL  |resolvers| tests/resolvers/f04-proyeccion.test.ts
      1  FAIL  |unitarios| tests/unit/f01-codegen.test.ts
====
      Tests  176 passed (176)
  ✔ Todos los controles críticos están cubiertos (37/37).
(vacío = tests sin cambios respecto del rojo)
```

### Claude Code · 2026-12-08 21:19:28 UTC

Apareció un fallo nuevo en `f04-proyeccion`, un test de F04. Lo reviso.

Herramienta: **Bash** — Inspect the F04 projection failure and the F04 spec on cliente

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npx vitest run --project resolvers tests/resolvers/f04-proyeccion.test.ts 2>&1 | grep -E "×|AssertionError" | head -4; grep -rn "cliente" openspec/specs/creacion-pedidos/spec.md | head -10
```

Resultado:

```text
× F04-CA-13 y F03-CA-03 proyectan estados y subtotales de venta sin raíces de F05 o F06 163ms
AssertionError: expected { fields: [ { name: 'id' }, …(6) ] } to not match object { fields: ArrayContaining{…} }
15:- **GIVEN** (Dado) un cliente anónimo, la mesa habilitada número 4 y un catálogo de prueba con el expreso mediano Colombia a $7.360 y el muffin a $2.500.
```

Herramienta: **Bash** — Read F04-CA-13 in the archived F04 spec and design

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && grep -n "CA-13" -B2 -A8 openspec/specs/creacion-pedidos/spec.md | head -30; grep -rn "cliente\|contacto" openspec/changes/archive/2026-12-08-f04-crear-pedido/design.md | head -8
```

Resultado:

```text
105-Los campos compartidos SHALL exponer los cinco estados del TP4 con su enum, los ítems en orden de ID y los importes de venta históricos representables en el SDL. La salida pública SHALL omitir el contacto. Los productos de ítems existentes SHALL conservar su referencia aunque se den de baja del catálogo público.
106-
107:#### Scenario: F04-CA-13 — Resolución compartida sin consultar una raíz de lectura
108-
109-- **GIVEN** (Dado) cabeceras e ítems representables, los cinco estados conocidos, un producto dado de baja con una referencia histórica, y un histórico con texto de mesa sin normalizar.
110-- **WHEN** (Cuando) se ejercitan los adaptadores y resolvers de campo de `Pedido` e `ItemPedido` mediante sus interfaces compartidas.
111-- **THEN** (Entonces) los estados se traducen desde y hacia sus valores persistidos, el detalle disponible conserva el orden de ID y el precio de venta, la referencia al producto sigue resolviendo y el contacto no forma parte de la salida. Una mesa histórica pendiente produce un error interno controlado si se solicita el campo, sin presentarla como un retiro.
112-
113-### Requirement: Protección HTTP durante la creación
114-
115-La mutación SHALL usar la frontera HTTP de F01 y S29 y conservar los límites S27 y S28. La creación solo puede empezar una vez que esos controles permiten la solicitud.
7:- `pedidos.service.ts::crear` recibe mesa y cliente como textos obligatorios, admite 50 líneas y cantidades de hasta 100, busca cada producto por ID sin verificar `activo` y escribe cabecera e ítems por separado con `db.query`. El estado persistido es `abierto`.
15:- F04 abarca solo el alta. `Query.pedido` pertenece a F05. Cola, transiciones y restricción de estados pertenecen a F06. `Pedido.cliente` y `Mesa.pedidos` pertenecen a S30. Loaders y medición N+1 quedan en F10. La UI y el mecanismo que entrega las mesas al cliente quedan para su cambio correspondiente.
60:  cliente: String
89:Incorporar el campo al tipo raíz `Mutation` si otra funcionalidad ya lo define. Conservar `POST /graphql`, origen, CSRF, sesión, Helmet y los límites vigentes. El alta es pública según P05. El contacto opcional se admite como entrada conforme a P05, se guarda localmente y queda fuera del tipo público `Pedido`. La validación propuesta conserva el rango de 2 a 40 caracteres para el contacto cuando se informa y exige contenido no blanco. Ausente o nulo se guarda como SQL `NULL`.
107:- Usar un cliente de `pg` y una vista consistente de la transacción. Consultar la mesa habilitada y los productos activos mediante parámetros, resolver IDs repetidos una sola vez y conservar cada renglón en orden de entrada.
109:- Insertar la cabecera con `abierto`, fecha real e importe calculado, y después los ítems con sus precios unitarios de venta. Confirmar antes de responder. Ante un fallo de escritura, revertir con el mismo cliente y liberarlo en todos los casos. Conservar fecha, precio y cantidades de ventas previas ante cambios de catálogo.
116:| `pedidos.crearPedido(entradaValidada): Promise<PedidoCabecera>` | Alta GraphQL sobre entradas ya validadas. Devuelve la cabecera confirmada con `id`, `mesa_id`, `estado`, `total` y `creado_en`. Puede entregar al adaptador datos relacionados de la misma transacción para la respuesta de alta. El contacto se guarda con la cabecera, queda fuera de la proyección pública y de las interfaces de lectura compartidas. `pedidos.crear` conserva el punto de entrada REST. |
117:| `pedidos.obtener(id): Promise<PedidoCabecera \| null>` | Interfaz acordada para F05, con columnas explícitas y sin ítems ni contacto. F05 implementa la lectura de cabecera y el comportamiento `NOT_FOUND` de su consulta. |
```

Herramienta: **Bash** — Show the F04 requirement block that contains CA-13

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && awk '/^### Requirement:/{p=0} /^### Requirement: /{if (index($0,"")>0) blk=$0} {print NR": "$0}' openspec/specs/creacion-pedidos/spec.md | sed -n 100,112p; grep -n "^### Requirement" openspec/specs/creacion-pedidos/spec.md
```

Resultado:

```text
100: - **WHEN** (Cuando) se ejecutan las comprobaciones previas sobre la base de prueba.
101: - **THEN** (Entonces) el relevamiento identifica cada categoría sin divulgar contacto ni texto crudo. Conserva los valores originales y las fechas ausentes, impide aplicar el `NOT NULL` y deja documentado qué datos bloquean la compatibilidad de F05/F06. El subtotal se inspecciona desde el precio unitario original por cantidad y el total desde la cabecera.
102: 
103: ### Requirement: Proyección compartida de pedidos e ítems
104: 
105: Los campos compartidos SHALL exponer los cinco estados del TP4 con su enum, los ítems en orden de ID y los importes de venta históricos representables en el SDL. La salida pública SHALL omitir el contacto. Los productos de ítems existentes SHALL conservar su referencia aunque se den de baja del catálogo público.
106: 
107: #### Scenario: F04-CA-13 — Resolución compartida sin consultar una raíz de lectura
108: 
109: - **GIVEN** (Dado) cabeceras e ítems representables, los cinco estados conocidos, un producto dado de baja con una referencia histórica, y un histórico con texto de mesa sin normalizar.
110: - **WHEN** (Cuando) se ejercitan los adaptadores y resolvers de campo de `Pedido` e `ItemPedido` mediante sus interfaces compartidas.
111: - **THEN** (Entonces) los estados se traducen desde y hacia sus valores persistidos, el detalle disponible conserva el orden de ID y el precio de venta, la referencia al producto sigue resolviendo y el contacto no forma parte de la salida. Una mesa histórica pendiente produce un error interno controlado si se solicita el campo, sin presentarla como un retiro.
112: 
9:### Requirement: Alta pública con estado inicial pendiente
19:### Requirement: Mesa opcional en el alta
29:### Requirement: Validación de ítems y referencias de alta
51:### Requirement: Importes de venta calculados por el servidor
67:### Requirement: Persistencia atómica de la venta
83:### Requirement: Migración compatible con pedidos del TP4
93:### Requirement: Comprobaciones previas de compatibilidad histórica
103:### Requirement: Proyección compartida de pedidos e ítems
113:### Requirement: Protección HTTP durante la creación
```

Herramienta: **Bash** — Add a MODIFIED delta for F04 projection to S30 and view the F04 test

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && mkdir -p openspec/changes/s30-autorizacion-campo/specs/creacion-pedidos && cat > openspec/changes/s30-autorizacion-campo/specs/creacion-pedidos/spec.md <<'EOF'
# S30 — Ajuste de la proyección compartida de F04

## MODIFIED Requirements

### Requirement: Proyección compartida de pedidos e ítems

Los campos compartidos SHALL exponer los cinco estados del TP4 con su enum, los ítems en orden de ID y los importes de venta históricos representables en el SDL. La salida pública SHALL omitir el contacto: el campo `Pedido.cliente` que agrega S30 solo se resuelve para ADMIN, BARISTA o MOZO. Los productos de ítems existentes SHALL conservar su referencia aunque […]
```

Resultado:

```text
Change 's30-autorizacion-campo' is valid
test('F04-CA-13 y F03-CA-03 proyectan estados y subtotales de venta sin raíces de F05 o F06', async () => {
  const sdl = await readFile('src/graphql/schema.graphql', 'utf8');
  // La raíz de este servidor de pruebas solo aporta una cabecera del contrato de F06.
  const cabecera = { id: 7, mesa_id: null, total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };
  const { Pedido } = await vi.importActual<{ Pedido: Record<string, never> }>('../../src/graphql/resolvers/Pedido');
  const { ItemPedido } = await vi.importActual<{ ItemPedido: Record<string, never> }>('../../src/graphql/resolvers/ItemPedido');
  const servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs: `${sdl}\nextend type Query { cabecerasFixture: [Pedido!]! }`,
    resolvers: { Query: { cabecerasFixture: () => estados.map(estado => ({ ...cabecera, estado })) }, Pedido, ItemPedido, Producto },
    formatError,
  });
  try {
    const { body } = await servidor.executeOperation({ query: 'query Proyeccion { cabecerasFixture { id estado total creadoEn items { cantidad subtotal producto { id nombre precio } } } __type(name: "Pedido") { fields { name } } }' });
    expect(body.kind).toBe('single');
    if (body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
    expect(body.singleResult.errors).toBeUndefined();
    expect(body.singleResult.data).toMatchObject({
      cabecerasFixture: estadosApi.map(estado => ({ id: '7', estado, total: 17220, creadoEn: '2026-12-08T12:00:00.000Z',
        items: [{ cantidad: 2, subtotal: 14720, producto: { id: '3', nombre: 'Producto editado y de baja', precio: 9999 } },
          { cantidad: 1, subtotal: 2500, producto: { id: '3', nombre: 'Producto editado y de baja', precio: 9999 } }] })),
    });
    expect(body.singleResult.data?.__type).not.toMatchObject({ fields: expect.arrayContaining([{ name: 'cliente' }]) });
  } finally {
    await servidor.stop();
[… 1 líneas omitidas]
```

Herramienta: **Bash** — Align the F04 projection test with the modified spec and rerun suites

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && node - <<'EOF'
const fs = require('fs');
const f = 'tests/resolvers/f04-proyeccion.test.ts';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (a, b) => { if (!s.includes(a)) throw new Error('falta ' + a.slice(0, 50)); s = s.replace(a, b); };
r("  const cabecera = { id: 7, mesa_id: null, total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };",
  "  // S30: la cabecera trae el contacto persistido; los campos compartidos no lo entregan.\n  const cabecera = { id: 7, mesa_id: null, cliente: 'Contacto privado', total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };");
r(" producto { id nombre precio } } } __type(na […]
```

Resultado:

```text
warning: LF will be replaced by CRLF in tests/resolvers/f04-proyeccion.test.ts.
The file will have its original line endings in your working directory
-  const cabecera = { id: 7, mesa_id: null, total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };
+  // S30: la cabecera trae el contacto persistido; los campos compartidos no lo entregan.
+  const cabecera = { id: 7, mesa_id: null, cliente: 'Contacto privado', total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };
-    const { body } = await servidor.executeOperation({ query: 'query Proyeccion { cabecerasFixture { id estado total creadoEn items { cantidad subtotal producto { id nombre precio } } } __type(name: "Pedido") { fields { name } } }' });
+    const { body } = await servidor.executeOperation({ query: 'query Proyeccion { cabecerasFixture { id estado total creadoEn items { cantidad subtotal producto { id nombre precio } } } }' });
-    expect(body.singleResult.data?.__type).not.toMatchObject({ fields: expect.arrayContaining([{ name: 'cliente' }]) });
+    expect(JSON.stringify(body)).not.toContain('Contacto privado');
0
      1       Tests  4 failed | 318 passed (322)
      4  FAIL  |http| tests/integration/f01-ciclo-de-vida.test.ts
      2  FAIL  |resolvers| tests/resolvers/f04-migracion.test.ts
      1  FAIL  |unitarios| tests/unit/f01-codegen.test.ts
      Tests  176 passed (176)
```

Herramienta: **Bash** — Run checker, mark S30 tasks, validate and list changes

```text
cd "C:/tup/tp4-ciberseguridad-grupo-5" && npm run check:security 2>&1 | grep -E "Todos los controles|✘"; sed -i -E 's/^- \[ \] ([123]\.[0-9]) /- [x] \1 /' openspec/changes/s30-autorizacion-campo/tasks.md && grep -c "^- \[ \]" openspec/changes/s30-autorizacion-campo/tasks.md; OPENSPEC_TELEMETRY=0 openspec validate s30-autorizacion-campo --strict; git add -N . && git diff --check >/dev/null 2>&1; echo "diffcheck=$?"; git reset -q; git status --short
```

Resultado:

```text
✔ Todos los controles críticos están cubiertos (37/37).
0
Change 's30-autorizacion-campo' is valid
diffcheck=0
 M openspec/changes/s30-autorizacion-campo/proposal.md
 M openspec/changes/s30-autorizacion-campo/tasks.md
 M src/graphql/autorizacion.ts
 M src/graphql/generated/resolvers-types.ts
 M src/graphql/resolvers/Mesa.ts
 M src/graphql/resolvers/Pedido.ts
 M src/graphql/schema.graphql
 M src/services/pedidos.service.ts
 M src/tipos.ts
 M tests/resolvers/f04-proyeccion.test.ts
?? openspec/changes/s30-autorizacion-campo/specs/creacion-pedidos/
```

### Claude Code · 2026-12-08 21:23:04 UTC

La etapa verde de S30 está lista en `feat/autorizacion-campo`: pasan sus 12 tests, `test:seguridad` da 176/176 y `check:security` 37/37. Para lograrlo tuve que tocar un test de Vladimir (F04), así que **conviene que él revise el PR**.

## Implementación
- **[autorizacion.ts](src/graphql/autorizacion.ts):** `soloPersonal(resolver)` y `ROLES_PERSONAL`. Controla el rol antes de ejecutar el resolver interno.
- **SDL** (y tipos regenerados): `Mesa.pedidos(estado, limit, offset): [Pedido!]` y `Pedido.cliente: String`, los dos anulables.
- **[Mesa.ts](src/graphql/resolvers/Mesa.ts):** `pedidos` envuelto con `soloPersonal`. Reutiliza `listarParaPersonal` de F06 y la paginación de S28.
- **[Pedido.ts](src/graphql/resolvers/Pedido.ts):** `cliente` explícito con `soloPersonal`. Sin él, el resolver por defecto de GraphQL entregaría el contacto a cualquiera.
- **Servicio y tipos:** la columna `cliente` se agrega a las cuatro lecturas de cabecera, y `PedidoCabecera` la declara como opcional.

## El conflicto con F04
F04-CA-13 comprobaba con introspección que `Pedido` **no tuviera** un campo `cliente`. S30, aprobada después, lo agrega; el diseño de F04 ya decía que ese campo «pertenece a S30». Lo que F04 quería asegurar (que la salida pública no muestre el contacto) se sigue cumpliendo. Lo que ya no vale es exigir que el campo no exista. Lo resolví en este orden:

1. **Spec.** Agregué al cambio de S30 una modificación (`MODIFIED`) del requisito «Proyección compartida» de `creacion-pedidos`. Aclara que la salida pública omite el contacto porque `Pedido.cliente` solo se resuelve para el personal. La propuesta de S30 ahora lista `creacion-pedidos` entre las capacidades que modifica.
2. **Test de F04.** Hice un cambio mínimo: la cabecera del fixture trae un contacto persistido y el test comprueba que no aparezca en la salida. Ya no inspecciona el SDL. Son 3 líneas.
3. **Los tests de S30 no cambiaron** respecto del commit rojo.

## Resultados
| Comando | Resultado |
|---|---|
| `npm test` | 318/322; los 4 fallos son los de Windows de siempre |
| `npm run test:seguridad` | **176/176** |
| `npm run check:security` | 37/37 |
| Typecheck, `npm run codegen`, `openspec validate --strict` y `git diff --check` | OK |

## Para commitear (4 commits) y subir
```powershell
git add openspec/changes/s30-autorizacion-campo/proposal.md openspec/changes/s30-autorizacion-campo/specs/creacion-pedidos
git commit -m "spec: S30 ajusta la proyeccion compartida de F04"

git add tests/resolvers/f04-proyeccion.test.ts
git commit -m "test: F04 alinea la proyeccion compartida con S30"

git add src/graphql/autorizacion.ts src/graphql/schema.graphql src/graphql/generated/resolvers-types.ts src/graphql/resolvers/Mesa.ts src/graphql/resolvers/Pedido.ts src/services/pedidos.service.ts src/tipos.ts openspec/changes/s30-autorizacion-campo/tasks.md
git commit -m "feat: S30 autorizacion por campo (verde)"

openspec archive s30-autorizacion-campo --yes
git add -A openspec
git commit -m "docs: archive S30 autorizacion por campo"

git push
```

## PR hacia `dev`
Pedile la revisión a **Vladimir**, porque toca su test. Texto sugerido:

> **S30 — Autorización por campo.** Spec: PR #36, más las correcciones `977d227` y la de este PR. RED `4cae51d`, GREEN y archivado en esta rama.
> **Qué agrega:**
> - `Mesa.pedidos` y `Pedido.cliente`, anulables y reservados a ADMIN, BARISTA y MOZO.
> - El control de rol va dentro de cada resolver de campo (`soloPersonal`), antes de leer la base. Un anónimo o un cliente recibe `null` con error en el campo, y los datos públicos se conservan.
> - Cierra las regresiones pendientes de S27 y S28 sobre la relación real.
>
> **Cambio en F04 (@Vladimir):** F04-CA-13 exigía que `Pedido` no tuviera `cliente`. S30 modifica ese requisito de `creacion-pedidos` (delta `MODIFIED`): la salida pública sigue omitiendo el contacto, pero el campo existe para el personal. El test ahora verifica que el contacto persistido no aparezca en la salida (3 líneas).
> **Resultados:**
> - `test:seguridad` 176/176 y `check:security` 37/37.
> - `npm test` da 318/322; los 4 fallos son los de portabilidad a Windows que ya existían.
> - Tests de S30 sin cambios respecto del RED.

## Lo que sigue
**F10 (DataLoader y N+1).** Es la última tarea del bloque de dominio; después vienen la pantalla de la barra (C07) y su E2E (E05).
