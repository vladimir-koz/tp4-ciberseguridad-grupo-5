# Diseño F05

## Context

Estado verificado en `dev` (`959a603`):

- `src/services/pedidos.service.ts::obtenerConItems(id)` hace `SELECT * FROM pedidos` (incluye `cliente`) y trae los ítems con `JOIN productos` solo para el nombre, **sin `ORDER BY`**. La usa `GET /api/pedidos/:id`, que es público y devuelve el contacto del cliente.
- `pedidos` guarda `mesa TEXT`, `cliente TEXT`, `estado TEXT` (por defecto `abierto`), `total NUMERIC(12,2)` y `creado_en TIMESTAMPTZ` anulable. `pedido_items` guarda `precio_unitario NUMERIC(10,2)` como foto del precio de venta.
- `src/services/catalogo.service.ts::obtener(id)` no filtra por `activo`, así que encuentra productos dados de baja.
- El SDL solo tiene `yo`. S27 y S28 limitan profundidad, costo y paginación antes de ejecutar. Los errores de resolver con código público (`BAD_USER_INPUT`, `NOT_FOUND`) conservan su mensaje en `formatError` de F01.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/seguimiento-pedidos/spec.md).

## Goals / Non-Goals

**Goals**

- `Query.pedido` público, con resolvers delgados y la lógica de lectura en servicios.
- Relaciones de `Pedido` resueltas por campo (`items`, `mesa`, `ItemPedido.producto`), para que F10 reemplace esas lecturas por DataLoader sin cambiar el contrato.
- Detalle histórico correcto y mensajes de error sin eco del ID.

**Non-Goals**

- Crear pedidos, la tabla `mesas`, la FK `pedidos.mesa_id` y el backfill de mesas de texto: son de F04.
- `pedidos(...)` del personal, transiciones de estado y tratamiento de estados desconocidos: F06.
- `Pedido.cliente` y `Mesa.pedidos` con autorización por campo: S30.
- Lecturas agrupadas y medición de SQL: F10. Pantalla de seguimiento: C06.

## Decisions

### Reparto con F04

`crearPedido` (F04) devuelve un `Pedido`, así que F04 introduce en el SDL `EstadoPedido`, `Mesa { id numero }`, `ItemPedido` y `Pedido`, junto con sus resolvers de campo. F05 **no redefine esos tipos**: agrega `Query.pedido` y verifica que el contrato de lectura de la spec se cumpla sobre pedidos persistidos. Si al integrar F04 falta alguna pieza que la spec exige (por ejemplo, el orden de los ítems o la traducción de los cinco estados), F05 la completa en su GREEN reutilizando los módulos de F04. Antes del RED se revisa la spec aprobada de F04 y se ajusta esta tabla si hace falta, en un commit de spec propio.

Fragmento de SDL que agrega F05. Los tipos se muestran como referencia del contrato compartido (P05), sin `Pedido.cliente` ni `Mesa.pedidos`:

```graphql
type Query {
  pedido(id: ID!): Pedido
}

# Referencia: definidos por F04.
enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
type Mesa { id: ID!, numero: Int! }
type ItemPedido { producto: Producto!, cantidad: Int!, subtotal: Int! }
type Pedido {
  id: ID!
  mesa: Mesa
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String!
}
```

Operación de referencia para pruebas y para C06:

```graphql
query SeguirPedido($id: ID!) {
  pedido(id: $id) {
    id estado creadoEn total
    mesa { numero }
    items { cantidad subtotal producto { nombre } }
  }
}
```

Costo según S28: 1 + (1 + 1 + 1 + 1 + 2 + (1 + 20 × (1 + 1 + 2))) = 88; profundidad 4.

### Validación del ID

`src/graphql/validaciones/pedidos.ts` exporta `esquemaIdPedido`: `z.string().regex(/^[1-9]\d{0,9}$/)` más un `refine` que exige `Number(id) <= 2_147_483_647`. El resolver aplica el esquema antes de llamar al servicio; un fallo se convierte en `GraphQLError('El identificador de pedido no es válido.', { extensions: { code: 'BAD_USER_INPUT' } })`. GraphQL ya convierte un `ID` literal entero (`pedido(id: 5)`) en `"5"`.

### Resolvers y servicios

| Pieza | Responsabilidad |
|---|---|
| `Query.pedido(_, { id })` | Valida el ID, llama a `pedidos.obtener(id)` y, si devuelve `null`, lanza `NOT_FOUND` con «No se encontró el pedido.». Devuelve la fila; la adaptación al tipo la hacen los resolvers de campo. |
| `pedidos.obtener(id)` | Nuevo. `SELECT` de la cabecera con columnas explícitas, parametrizado. No trae ítems. |
| `Pedido.items` | Llama a `pedidos.listarItems(pedidoId)`: nuevo, `SELECT` de `pedido_items` del pedido con `ORDER BY id`. Solo se ejecuta si el campo se selecciona. |
| `ItemPedido.subtotal` | `Number(precio_unitario) × cantidad`. Nunca recalcula con el precio vigente. |
| `ItemPedido.producto` | `catalogo.obtener(producto_id)`, que incluye productos dados de baja, adaptado con el adaptador de `Producto` de F02. |
| `Pedido.mesa` | Lectura de la mesa por `mesa_id` según F04; `null` si el pedido es para retirar. |
| `Pedido.estado` | Traducción con el mapa de estados compartido (abajo). |
| `Pedido.total`, `Pedido.creadoEn` | `Number(total)` según el contrato de dinero de F04 y `creado_en.toISOString()`. |

Cada lectura relacionada hace hoy una consulta por elemento (N+1 acotado por S28: a lo sumo 20 ítems por pedido en la página por defecto). F10 reemplaza `listarItems`, `catalogo.obtener` y la lectura de mesas por loaders con el mismo contrato.

`obtenerConItems` no se modifica: REST la sigue usando hasta C08.

### Mapa de estados

Módulo compartido con F04 y F06 (`src/graphql/mapeos/pedidos.ts` o el que haya creado F04): `abierto → PENDIENTE`, `preparando → EN_PREPARACION`, `listo → LISTO`, `entregado → ENTREGADO`, `cancelado → CANCELADO`. Un valor fuera del mapa no se inventa: el resolver lanza un error sin código público, que `formatError` convierte en `INTERNAL_SERVER_ERROR` genérico. El tratamiento definitivo de valores desconocidos lo fija F06-CA-06 junto con el relevamiento de F04.

### Errores

| Situación | HTTP | `extensions.code` | Mensaje | `data.pedido` |
|---|---:|---|---|---|
| ID mal formado | 200 | `BAD_USER_INPUT` | «El identificador de pedido no es válido.» | `null` |
| ID válido sin pedido | 200 | `NOT_FOUND` | «No se encontró el pedido.» | `null` |
| Fallo de base o estado desconocido | 200 | `INTERNAL_SERVER_ERROR` | «Ocurrió un error interno.» (F01) | `null` |

Son errores de ejecución: HTTP 200 con `data` y `errors`, a diferencia de los rechazos previos a la ejecución de S27/S28.

### Estrategia de pruebas

| CA | Archivo | Nivel | Notas |
|---|---|---|---|
| F05-CA-02 (validación), F05-CA-05 | `tests/unit/f05-seguimiento.test.ts` | Unitario | `esquemaIdPedido` con `test.each` de bordes y el mapa de estados. |
| F05-CA-01, F05-CA-02, F05-CA-03 | `tests/resolvers/f05-seguimiento.test.ts` | Resolvers | `executeOperation` sobre la fábrica con contexto anónimo como F01-CA-07. Servicios espiados con `vi.spyOn` y filas de fixture; afirma que la lectura no se invoca con IDs mal formados. |
| F05-CA-04, F05-CA-06 | `tests/integration/f05-seguimiento.test.ts` | Integración HTTP | Supertest y PostgreSQL de test. Crea el pedido con el servicio de F04, edita el precio y da de baja un producto con `catalogo.actualizar/eliminar`, y consulta por `POST /graphql`. |

El caso TP4 `pedidos.test.ts` «GET /api/pedidos/:id devuelve el pedido con sus items» se migra a F05-CA-06 conservando ítems y total. Su aserción sobre `cliente` pasa a S30, porque en GraphQL el contacto no es público. El test REST se conserva hasta C08.

## Risks / Trade-offs

- [IDs secuenciales y lectura pública: cualquiera puede recorrer pedidos por ID] → Es lo que pide la consigna. El contrato público no tiene datos personales; S28 limita el costo por operación. En un proyecto real se usaría un código de seguimiento no adivinable; queda para la reflexión de seguridad.
- [Dependencia del contrato de F04 (tipos, `mesas`, dinero, backfill)] → El RED de F05 empieza recién con F04 integrado y su spec revisada. Si F04 cambia nombres o tipos, se actualiza esta spec antes de los tests.
- [`creadoEn: String!` con `creado_en` anulable en SQL] → Depende del relevamiento de F04: si no hay nulos, F04 agrega `NOT NULL`; si los hay, el grupo decide la nulabilidad y se corrige la spec. No se fabrican fechas.
- [Importes `Int` con columnas `NUMERIC`] → Se usa el contrato de dinero que acuerde F04 (01 lo deja pendiente). Los precios del TP4 son enteros.
- [N+1 hasta F10] → Acotado por S28 y medido en F10.

## Migration Plan

Sin migraciones propias. Requiere la migración de F04 aplicada. Revertir F05 quita `Query.pedido`; REST sigue disponible hasta C08.
