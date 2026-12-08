# Diseño S30

## Context

- F05 (spec en revisión) expone `pedido(id)` público con `Pedido { id mesa estado items total creadoEn }` y resolvers por campo; deja fuera `cliente` y `Mesa.pedidos`.
- F06 (spec en revisión) aporta `exigirRol(contexto, ...roles)` en `src/graphql/autorizacion.ts` (`UNAUTHENTICATED` / `FORBIDDEN`, mensajes del TP4) y `pedidos.service.ts::listarParaPersonal({ mesaId, estado, limit, offset })`, con orden de ID ascendente y página de S28.
- S27 limita la profundidad a 6 y S28 valida `limit`/`offset` de cualquier lista antes de ejecutar; ambos se probaron sobre un esquema controlado porque el SDL real no tenía la relación recursiva.
- `formatError` (F01) conserva el mensaje de los errores de resolver con código público cuando traen `path`.
- `pedidos.cliente` es `TEXT` anulable; F04 lo recibe en `crearPedido`. Las lecturas de cabecera integradas (`obtener` de F05, `listarParaPersonal` y `cambiarEstadoAtomico` de F06 y el `RETURNING` de `crearPedido` de F04) **no** seleccionan `cliente`, y `PedidoCabecera` no lo declara.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/autorizacion-por-campo/spec.md).

## Goals / Non-Goals

**Goals**

- Un único mecanismo para proteger campos, que haga imposible leer datos antes de autorizar.
- Respuestas parciales seguras: el error anula solo el campo protegido.
- Cerrar las regresiones de S27/S28 sobre la relación real.

**Non-Goals**

- Proteger campos de usuarios o reportes: quedan para F09 con el mismo mecanismo.
- Lecturas agrupadas (F10) y pantallas (C05, C07).
- Proteger las rutas REST de pedidos (hallazgo informado en F06).

## Decisions

### SDL

```graphql
type Mesa {
  id: ID!
  numero: Int!
  "Solo ADMIN, BARISTA o MOZO."
  pedidos(estado: EstadoPedido, limit: Int, offset: Int): [Pedido!]
}

type Pedido {
  # … campos de F04/F05
  "Contacto del cliente. Solo ADMIN, BARISTA o MOZO."
  cliente: String
}
```

**Por qué anulables.** Si fueran `[Pedido!]!` o `String!`, el error de autorización se propagaría hasta el primer ancestro anulable (`Query.pedido`) y el seguimiento público perdería todos sus datos por haber pedido un campo prohibido. Con campos anulables, el error queda en el campo y el resto de la selección se conserva (consigna y contrato de 01).

### Envoltorio `soloPersonal`

En `src/graphql/autorizacion.ts`, junto a `exigirRol`:

```ts
export const ROLES_PERSONAL = ['admin', 'barista', 'mozo'] as const;

export function soloPersonal<TPadre, TArgs, TResultado>(
  resolver: (padre: TPadre, args: TArgs, contexto: ContextoGraphQL, info: GraphQLResolveInfo) => TResultado,
) {
  return (padre: TPadre, args: TArgs, contexto: ContextoGraphQL, info: GraphQLResolveInfo): TResultado => {
    exigirRol(contexto, ...ROLES_PERSONAL);
    return resolver(padre, args, contexto, info);
  };
}
```

El control ocurre antes de invocar el resolver interno, que es el único que llama a servicios o loaders. Así F10 puede reemplazar el interior por un loader sin tocar la autorización, y un loader nunca decide permisos.

**Alternativa descartada: directiva `@auth` en el SDL.** Requiere transformar el esquema (`mapSchema` de `@graphql-tools`), una dependencia nueva y un lugar menos visible para revisar; para dos campos, el envoltorio explícito es más simple y fácil de probar.

### Resolvers

| Campo | Resolver |
|---|---|
| `Pedido.cliente` | `soloPersonal((pedido) => pedido.cliente ?? null)`. **Debe existir explícitamente:** sin él, el resolver por defecto de GraphQL devolvería `cliente` de la fila a cualquiera. |
| `Mesa.pedidos` | `soloPersonal((mesa, args) => pedidos.listarParaPersonal({ mesaId: Number(mesa.id), estado: args.estado, ...leerPaginacion(args) }))`. Reutiliza el servicio de F06; `estado` se traduce con el mapa de estados. |

S30 agrega la columna `cliente` a esas cuatro lecturas y declara `cliente?: string | null` (opcional) en `PedidoCabecera`, de modo que las fixtures de pruebas anteriores siguen siendo válidas. Las filas que llegan a `Pedido` incluyen entonces `cliente`, pero solo el resolver protegido la entrega; una fila sin la propiedad se resuelve como `null`. Los servicios no deciden permisos.

### Errores

| Situación | HTTP | `extensions.code` | `path` | Valor del campo |
|---|---:|---|---|---|
| Anónimo pide un campo protegido | 200 | `UNAUTHENTICATED` | Ruta del campo (incluye alias) | `null` |
| Cliente pide un campo protegido | 200 | `FORBIDDEN` | Ruta del campo | `null` |
| `limit`/`offset` fuera de rango en `Mesa.pedidos` | 400 | `BAD_USER_INPUT` (S28, antes de ejecutar) | — | sin `data` |
| Profundidad > 6 | 400 | `GRAPHQL_VALIDATION_FAILED` (S27) | — | sin `data` |

Un pedido de una lista de `Mesa.pedidos` produce un error por cada campo protegido que se intente leer; GraphQL no los deduplica. Los rechazos de S27/S28 ocurren antes de la autorización y no revelan datos.

### Estrategia de pruebas

| CA | Archivo | Nivel | Notas |
|---|---|---|---|
| S30-CA-05 | `tests/unit/s30-autorizacion-campo.test.ts` | Unitario | `soloPersonal` con los cinco perfiles y un resolver espía. |
| S30-CA-01, S30-CA-02, S30-CA-03 | `tests/resolvers/s30-autorizacion-campo.test.ts` | Resolvers | Fábrica real, contextos de los cinco perfiles y servicios espiados (`obtener`, `listarParaPersonal`). CA-03 usa el SDL real con `Mesa.pedidos`. |
| S30-CA-04 | `tests/integration/s30-autorizacion-campo.test.ts` | Integración HTTP | Supertest y PostgreSQL de test; sesión de mozo por `login` de F08 (o REST, registrando cuál). |

Los archivos `s30-*` entran en `npm run test:seguridad` por la selección de S27. Esta spec cubre las regresiones que S27 (tarea de seguimiento) y S28 (S28-CA-05) dejaron para la relación real, y la aserción de contacto que F05 trasladó desde `pedidos.test.ts` («GET /api/pedidos/:id devuelve el pedido con sus items», `cliente === 'Caro'`) al personal autorizado.

## Risks / Trade-offs

- [Olvidar el resolver explícito de `Pedido.cliente` expondría el contacto por el resolver por defecto] → S30-CA-01 y S30-CA-04 lo detectan pidiendo `cliente` como anónimo; la revisión del PR lo verifica.
- [Un campo sensible nuevo agregado sin `soloPersonal`] → Regla para F09 y siguientes: todo campo sensible se declara anulable y se envuelve; se agrega a `AGENTS.md` si el grupo lo aprueba.
- [Muchos errores en una lista grande pedida por un anónimo] → Acotado por la página de S28 (como mucho 50 elementos) y por el costo.
- [Dependencia de F04/F05/F06] → El RED empieza con F06 integrado; si cambian nombres o servicios, se corrige esta spec antes de los tests.

## Migration Plan

Sin migraciones ni datos. Revertir S30 quita `Mesa.pedidos` y `Pedido.cliente` del SDL; el seguimiento de F05 y la cola de F06 siguen funcionando.
