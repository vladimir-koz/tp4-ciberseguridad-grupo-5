# Diseño F10

## Context

- F05 (spec integrada) resuelve por campo: `Pedido.items` → `pedidos.listarItems(pedidoId)`, `ItemPedido.producto` → `catalogo.obtener(productoId)` (incluye productos dados de baja), `Pedido.mesa` → `mesas.referenciaDePedido(pedido.id)` de F04, que distingue mesa, retiro confirmado, texto histórico pendiente y pedido sin dato. Un `mesa_id` nulo no implica retiro.
- F06 (spec integrada) lista pedidos con `pedidos.listarParaPersonal({ mesaId, estado, limit, offset })`, orden de ID ascendente y página de S28.
- S30 (spec en revisión) agrega `Mesa.pedidos` y `Pedido.cliente` envueltos con `soloPersonal`, que controla el rol antes del resolver interno.
- `src/graphql/contexto.ts::crearContexto` arma `{ req, res, usuario }` por petición. Las consultas pasan por `src/db.ts::query`, que delega en `pool.query`.
- `Producto.variedad` sale de `NOTAS_ORIGEN` y `Producto.precio` de `calcularPrecio`: ninguno consulta la base.

Sin agrupar, la selección de F10-CA-01 con 20 pedidos de 3 ítems hace 1 (lista) + 20 (ítems) + 60 (productos) + 20 (mesas) = 101 consultas; con 1 pedido, 6.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/carga-agrupada-pedidos/spec.md).

## Goals / Non-Goals

**Goals**

- Cantidad de consultas constante respecto de la cantidad de pedidos, con un test que la mide.
- Loaders por petición, sin autoridad propia, que solo se invocan si el campo se selecciona.
- Lecturas por lote parametrizadas y con resultados alineados a las claves.

**Non-Goals**

- Cachear entre peticiones o usar caché HTTP.
- Agrupar `Query.pedido`, `Query.pedidos` o las mutaciones: son una consulta por operación.
- Cambiar el contrato, la nulabilidad o los permisos de F05, F06 y S30.

## Decisions

### Loaders (`src/graphql/loaders.ts` y `src/graphql/lecturas.ts`)

`loaders.ts` no importa servicios: define `LecturasPorLote`, las funciones de lote y `crearLoaders(lecturas)`, así se prueba sin configuración de PostgreSQL. `lecturas.ts` importa los servicios de forma estática y exporta `lecturasPorLote` (la aplicación), `lecturasPorElemento` y `loadersDe`. Los imports son estáticos a propósito: con `import()` dinámico, `vi.mock` no intercepta de forma confiable las cargas concurrentes y las pruebas de resolvers mezclaban el módulo simulado con el real.

`crearLoaders(lecturas)` devuelve un objeto nuevo en cada llamada:

| Loader | Clave | Valor | Lectura por lote |
|---|---|---|---|
| `itemsPorPedido` | `pedidoId: number` | `FilaItem[]` (vacío si no hay) | `pedidos.listarItemsDePedidos(ids)`: `WHERE pedido_id = ANY($1::int[]) ORDER BY pedido_id, id` |
| `productoPorId` | `productoId: number` | `Producto \| null` | `catalogo.obtenerPorIds(ids)`: `WHERE id = ANY($1::int[])`, **sin** filtrar `activo` |
| `referenciaMesaPorPedido` | `pedidoId: number` | `ReferenciaMesaPedido \| null` | `mesas.referenciasDePedidos(ids)`: la misma consulta de `referenciaDePedido` con `WHERE p.id = ANY($1::int[])` |
| `pedidosPorMesa` | `{ mesaId, estado, limit, offset }` | `FilaPedido[]` | `pedidos.listarPorMesas(mesaIds, { estado, limit, offset })`, una consulta por combinación de argumentos |

Cada función de lote arma un `Map` con lo leído y devuelve `claves.map(…)`, así respeta el orden y completa faltantes con `[]` o `null`. Las funciones de lote se exportan para probarlas con una lectura simulada (F10-CA-02). `pedidosPorMesa` usa `cacheKeyFn: JSON.stringify` y agrupa las claves por `(estado, limit, offset)` dentro del lote.

Página por mesa en una sola consulta, con función de ventana:

```sql
SELECT id, mesa_id, cliente, estado, total, creado_en
  FROM (SELECT p.*, ROW_NUMBER() OVER (PARTITION BY mesa_id ORDER BY id) AS n
          FROM pedidos p
         WHERE mesa_id = ANY($1::int[]) AND ($2::text IS NULL OR estado = $2)) t
 WHERE n > $3 AND n <= $3 + $4
 ORDER BY mesa_id, id
```

Da el mismo resultado que `listarParaPersonal` de F06 aplicado a cada mesa por separado (mismo filtro, orden y página).

### Contexto por petición

`ContextoGraphQL` suma `loaders: Loaders` y `crearContexto` los crea en cada petición como propiedad propia. Apollo copia el contexto de forma superficial por operación (`cloneObject`), así que la copia comparte las mismas instancias. El caché de DataLoader vive lo que dura la petición: dos usuarios nunca comparten resultados (F10-CA-03). Los resolvers obtienen los loaders con `loadersDe(contexto)`. Si el contexto no los trae (contextos armados a mano en pruebas anteriores), `loadersDe` los crea con `lecturasPorElemento`, un adaptador que resuelve cada lote con las lecturas por elemento previas a F10 (`listarItems`, `catalogo.obtener`, `referenciaDePedido`, `listarParaPersonal`). Así esas pruebas conservan sus dobles y sus expectativas sin modificarse. Las peticiones reales siempre pasan por `crearContexto`, que usa las lecturas por lote.

### Resolvers

| Campo | Antes (F05/S30) | Con F10 |
|---|---|---|
| `Pedido.items` | `listarItems(pedido.id)` | `loaders.itemsPorPedido.load(pedido.id)` |
| `ItemPedido.producto` | `catalogo.obtener(item.producto_id)` | `loaders.productoPorId.load(item.producto_id)`; si es `null`, error interno (la FK garantiza que existe) |
| `Pedido.mesa` | `referenciaDePedido(pedido.id)` | `referenciaVenta ?? loaders.referenciaMesaPorPedido.load(pedido.id)`, con la misma traducción a mesa, retiro (`null`) o error interno |
| `Mesa.pedidos` | `soloPersonal(… listarParaPersonal(…))` | `soloPersonal(… loaders.pedidosPorMesa.load({ mesaId, estado, ...leerPaginacion(args) }))` |

La autorización de S30 queda **fuera** del loader: `soloPersonal` corre antes de `load`, así que un anónimo nunca dispara la lectura.

### Cantidad de consultas esperada

DataLoader agrupa las cargas pedidas en el mismo ciclo del event loop, y GraphQL resuelve los campos de un mismo nivel en el mismo ciclo:

- F10-CA-01: lista (1) + ítems de todos los pedidos (1) + productos de todos los ítems (1) + mesas (1) = **4**, con 1 o con 20 pedidos.
- F10-CA-05: lista (1) + mesas (1) + pedidos por mesa (1) = **3**.

**Conteo en los tests:** `vi.spyOn(pool, 'query')` durante la petición, con la llamada real (la consulta se ejecuta contra PostgreSQL de test). Se cuenta en `pool.query` y no en `db.query` para no perder consultas que un servicio haga directamente sobre el pool.

### Dependencia

`dataloader@2.2.3` fijado, el candidato de P05. Trae sus tipos. Se agrega en el GREEN coordinando el lockfile con Vladimir.

### Estrategia de pruebas

| CA | Archivo | Nivel | Notas |
|---|---|---|---|
| F10-CA-02 | `tests/unit/f10-loaders.test.ts` | Unitario | Funciones de lote con lecturas simuladas (`vi.fn`). |
| F10-CA-03, F10-CA-04 | `tests/resolvers/f10-loaders.test.ts` | Resolvers | Servidor con el SDL y los resolvers reales, contextos con `loaders` propios y loaders espiados (`vi.spyOn(loader, 'load')`). |
| F10-CA-01, F10-CA-05 | `tests/integration/f10-n-mas-uno.test.ts` | Integración HTTP | PostgreSQL de test con 20 pedidos en 5 mesas; sesión de personal; conteo con `pool.query`. Registrar los conteos de la fase roja (sin loaders) y de la verde. |

Las demás pruebas de F05, F06 y S30 quedan como regresión: el contrato no cambia, solo cómo se lee.

## Risks / Trade-offs

- [Caché dentro de la petición después de una escritura] → Las mutaciones no leen a través de loaders; si una mutación futura lo necesita, limpia la clave (`clear`) después de escribir.
- [Lotes grandes] → Acotados por S28: con `limit` ≤ 50 y costo ≤ 5.000, la cantidad de claves por lote es chica; `ANY($1::int[])` evita armar listas de parámetros.
- [Un producto inexistente para un ítem] → No debería ocurrir por la FK; si ocurre, error interno genérico en vez de inventar un producto.
- [Contextos armados a mano en tests anteriores] → Se adaptan al helper común en el RED de F10, sin cambiar sus expectativas.
- [Dependencia de S30, F05, F06 y del servicio de mesas de F04] → El RED empieza con S30 integrado; si cambian nombres, se corrige esta spec antes de los tests.

## Migration Plan

Sin migraciones. Revertir F10 vuelve a las lecturas por elemento sin cambiar respuestas.
