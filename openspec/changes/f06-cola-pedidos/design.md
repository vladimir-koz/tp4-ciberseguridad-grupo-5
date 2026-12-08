# Diseño F06

## Context

Estado verificado en `dev` (`5f548f8`):

- `pedidos.service.ts::listar(mesa?)` filtra solo por mesa de texto, ordena `id DESC` y no pagina. `cambiarEstado(id, estado)` hace `UPDATE … SET estado = $1 WHERE id = $2` sin validar el valor ni el estado de origen.
- `src/routes/pedidos.routes.ts`: `GET /api/pedidos` y `PATCH /api/pedidos/:id/estado` **no exigen sesión ni rol** (solo pasan por `verificarCsrf`). El panel (`admin.js`) usa los valores `abierto/preparando/listo/entregado`.
- `pedidos.estado` es `TEXT NOT NULL DEFAULT 'abierto'`, sin restricción de valores.
- `src/middleware/auth.ts::requiereRol` resuelve roles para Express; GraphQL no tiene todavía un helper equivalente. El contexto de F01 expone `usuario: UsuarioSesion | null`.
- S28 provee `leerPaginacion` y rechaza antes de ejecutar los rangos inválidos. F05 lee `Pedido` con resolvers de campo.
- F04 dejó el mapa de estados en `src/graphql/estado-pedido.ts` (`estadoDesdePersistido`, `estadoAPersistido`; un valor desconocido lanza un error sin código público). Su migración `001-f04-mesas.sql` solo **informa** estados desconocidos; no restringe la columna.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/cola-pedidos/spec.md).

## Goals / Non-Goals

**Goals**

- Autorización en cada resolver con un helper único y probado.
- Máquina de estados pura, separada de la persistencia, y escritura atómica sin lecturas previas que puedan quedar desactualizadas.
- Lista paginada con orden estable y filtros parametrizados.

**Non-Goals**

- `Pedido.cliente` y `Mesa.pedidos` (S30), lecturas agrupadas (F10), pantalla de la barra (C07) y panel (C05).
- Proteger las rutas REST existentes: es un hallazgo previo, se informa al grupo (ver Riesgos).

## Decisions

### SDL

```graphql
type Query {
  pedidos(mesaId: Int, estado: EstadoPedido, limit: Int, offset: Int): [Pedido!]!
}

type Mutation {
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!
}
```

`Pedido` y `EstadoPedido` vienen de F04/F05. Operaciones de referencia:

```graphql
query ColaBarra {
  pendientes: pedidos(estado: PENDIENTE) { id estado creadoEn mesa { numero } items { cantidad producto { nombre } } }
  enPreparacion: pedidos(estado: EN_PREPARACION) { id estado creadoEn mesa { numero } items { cantidad producto { nombre } } }
}

mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}
```

`ColaBarra` cuesta 2.642 y tiene profundidad 4 (S28-CA-03).

### Autorización: `src/graphql/autorizacion.ts`

`exigirRol(contexto, ...roles: Rol[]): UsuarioSesion`. Sin usuario lanza `UNAUTHENTICATED` («Necesitás iniciar sesión.»); con un rol fuera de la lista lanza `FORBIDDEN` («No tenés permisos para esta operación.»). Devuelve el usuario para que el resolver lo use. Los mensajes son los del TP4. Se ejecuta **antes** de validar argumentos o consultar la base, para no revelar si un pedido existe a quien no tiene permiso. Lo reutilizan S30 (por campo), F07 y F09; si F07 o F09 lo crean antes, F06 usa el existente.

### Máquina de estados: `src/services/estados-pedido.ts`

Módulo puro, sin dependencias de GraphQL, en el vocabulario persistido. La traducción al enum se reutiliza de `src/graphql/estado-pedido.ts` (F04), sin duplicarla:

- `ESTADOS_PERSISTIDOS = ['abierto', 'preparando', 'listo', 'entregado', 'cancelado']`.
- `origenPermitido(destino)`: cada destino válido tiene **un único** origen: `preparando ← abierto`, `listo ← preparando`, `entregado ← listo`, `cancelado ← abierto`. `abierto` no tiene origen.
- `esTransicionValida(actual, destino)` = `origenPermitido(destino) === actual`.
- `ErrorTransicionPedido`, que el resolver traduce a `BAD_USER_INPUT`.

### Escritura atómica

Como cada destino tiene un solo origen, `cambiarEstadoAtomico(id, destino)` resuelve el cambio con una sentencia sin lectura previa:

```sql
UPDATE pedidos SET estado = $destino
 WHERE id = $id AND estado = $origen
RETURNING id, mesa_id, estado, total, creado_en
```

- Si devuelve una fila, el cambio se aceptó.
- Si no devuelve filas (o el destino es `PENDIENTE`, que no tiene origen), se lee `SELECT estado FROM pedidos WHERE id = $id`: sin fila, `NOT_FOUND`; con fila, `ErrorTransicionPedido` → `BAD_USER_INPUT` («La transición de estado no es válida.»).

PostgreSQL bloquea la fila durante el `UPDATE`; el segundo cambio simultáneo reevalúa la condición `estado = $origen` sobre la versión ya confirmada y no la cumple. No hace falta `SELECT … FOR UPDATE` ni transacción explícita.

**Alternativa descartada:** leer el estado, validar y escribir en dos sentencias. Entre la lectura y la escritura otro cambio puede pasar y la validación quedaría vieja (condición de carrera).

### Lista

`listarParaPersonal({ mesaId, estado, limit, offset })` arma `WHERE` con parámetros (`mesa_id = $n`, `estado = $n` con el valor persistido), `ORDER BY id ASC` y `LIMIT/OFFSET` con los valores de `leerPaginacion`. `mesaId` es `Int` de GraphQL; un valor no entero o un texto llega rechazado por la coerción de GraphQL (`BAD_USER_INPUT`), y un entero fuera de rango (≤ 0) se valida con Zod en el resolver. Una mesa sin pedidos devuelve `[]`.

**Orden ascendente (de llegada).** La cola se atiende por orden de llegada y, con página de 20, un orden descendente ocultaría los pendientes más viejos. El panel (C05), que muestra «últimos pedidos», puede necesitar el orden inverso: a acordar con Vladimir, por ejemplo con un argumento opcional de orden en un cambio posterior.

**Compatibilidad REST.** Las funciones nuevas se llaman `listarParaPersonal` y `cambiarEstadoAtomico(id, destino)`. `listar(mesa?)` y `cambiarEstado(id, estado)` quedan sin cambios para las rutas REST hasta C08.

### Migración de estados

En el mecanismo de migraciones versionadas de F04:

1. Relevamiento: `SELECT DISTINCT estado FROM pedidos WHERE estado NOT IN (…cinco valores…)`. Si hay filas, la migración lanza un error que nombra la cantidad de filas (no sus datos) y no modifica nada.
2. Si no hay valores desconocidos: `ALTER TABLE pedidos ADD CONSTRAINT pedidos_estado_valido CHECK (estado IN (…))`.

Todo en una transacción. No se inventan estados para filas desconocidas: si aparecen, el grupo decide cómo normalizarlas.

### Errores

| Situación | `extensions.code` | Mensaje |
|---|---|---|
| Sin sesión | `UNAUTHENTICATED` | «Necesitás iniciar sesión.» |
| Rol insuficiente | `FORBIDDEN` | «No tenés permisos para esta operación.» |
| ID de pedido mal formado | `BAD_USER_INPUT` | «El identificador de pedido no es válido.» (F05) |
| `mesaId` ≤ 0 | `BAD_USER_INPUT` | «El identificador de mesa no es válido.» |
| Transición no permitida | `BAD_USER_INPUT` | «La transición de estado no es válida.» |
| Pedido inexistente (autorizado) | `NOT_FOUND` | «No se encontró el pedido.» (F05) |
| Estado persistido desconocido o fallo de base | `INTERNAL_SERVER_ERROR` | Mensaje genérico de F01 |

`cambiarEstadoPedido` devuelve `Pedido!` y `pedidos` devuelve `[Pedido!]!` (SDL de la consigna): en ambos, un error se propaga a la raíz y deja `data: null`.

### Estrategia de pruebas

| CA | Archivo | Nivel | Notas |
|---|---|---|---|
| F06-CA-02, F06-CA-06 (mapa) | `tests/unit/f06-estados.test.ts` | Unitario | `test.each` con las 25 combinaciones y el mapa en ambos sentidos. |
| F06-CA-03, F06-CA-04, F06-CA-07 | `tests/resolvers/f06-cola.test.ts` | Resolvers | Fábrica con contextos de anónimo, cliente, mozo, barista y admin; servicios espiados. |
| `exigirRol` | `tests/unit/f06-autorizacion.test.ts` | Unitario | Helper de roles, como pide la consigna. Se nombra con F06-CA-04 y F06-CA-07. |
| F06-CA-01, F06-CA-05, F06-CA-08 | `tests/integration/f06-cola.test.ts` | Integración | PostgreSQL de test: filtros y orden, concurrencia con `Promise.all` en 10 repeticiones y recorrido HTTP con sesión. |
| F06-CA-06 (migración) | `tests/integration/f06-migracion-estados.test.ts` | Integración | Clúster PostgreSQL descartable (`initdb`/`pg_ctl` de `pg_config --bindir`) con DDL propio: el rol de test no puede alterar tablas. Escucha solo en `127.0.0.1` con puerto efímero y contraseña SCRAM aleatoria, para que funcione en Linux y en Windows (a diferencia del socket Unix de F04-CA-08). |

Casos TP4 migrados: `pedidos.test.ts` «GET /api/pedidos lista los pedidos» → F06-CA-01 con personal autorizado; «el estado de un pedido se puede actualizar» → F06-CA-08; `seguridad.test.ts` «el filtro por mesa NO se puede ampliar con SQL» → F06-CA-01 (texto de inyección como variable). Los tests REST se conservan hasta C08.

## Risks / Trade-offs

- [**Hallazgo previo:** las rutas REST de pedidos no exigen sesión ni rol] → Cualquiera puede listar pedidos con datos de clientes y cambiar estados mientras REST siga activo. F06 no cambia REST (rompería los tests TP4 de esas rutas); se informa al grupo para decidir entre protegerlas ya con `requiereRol` o adelantar su retiro en C08. Debería registrarse en `USO-DE-IA.md` o en la reflexión de seguridad como falla detectada en la revisión.
- [La restricción `CHECK` cambia REST: un `PATCH` con un estado inventado pasa a fallar en la base] → Responde error genérico de REST (500) en lugar de guardar basura. Se acepta; la protección completa llega con la decisión anterior.
- [Orden ascendente vs. «últimos pedidos» del panel] → A acordar con C05.
- [Dependencias de F04 (migraciones, `mesa_id`) y F05 (lectura de `Pedido`)] → El RED empieza con ambos integrados; si cambian contratos, se corrige esta spec antes de los tests.
- [La prueba HTTP necesita sesión] → Con F08 integrado usa `login` por GraphQL; antes puede usar el login REST como F01-CA-01. Se registra cuál se usó.

## Migration Plan

Aplicar la migración de estados después de la de F04. Rollback: `ALTER TABLE pedidos DROP CONSTRAINT pedidos_estado_valido` y revertir la imagen; no hay datos transformados.
