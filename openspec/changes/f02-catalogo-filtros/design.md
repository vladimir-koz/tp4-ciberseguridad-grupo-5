# Diseño F02
## SDL
```graphql
enum TipoProducto { EXPRESO FILTRADO PASTELERIA }
type Variedad { nombre: String!, descripcion: String! }
type Producto { id: ID!, tipo: TipoProducto!, nombre: String!, tamanio: String, gramosCafe: Int, variedad: Variedad }
input FiltroProductos { tipo: TipoProducto, origen: String, texto: String, precioMax: Int }
type Query {
  productos(filtro: FiltroProductos, limit: Int, offset: Int): [Producto!]!
  producto(id: ID!): Producto
  variedades: [Variedad!]!
}
```
## Decisiones
- Acceso público. Zod: `origen` y `texto` hasta 100 caracteres, `precioMax` entero >= 0, `id` entero positivo canónico hasta 2147483647.
- `precioMax` y `Producto.precio` (F03) reutilizan el mismo cálculo basado en `calcularPrecio`, sin duplicar la fórmula ni replicarla en SQL.
- Se filtra por `precioMax` antes de paginar. Orden: tipo, variedad, id. Paginación con `leerPaginacion` (S28).
- `Producto.ts` adapta la fila (reutilizable por F05/F10). `catalogo.obtener` sigue incluyendo bajas; la query pública las oculta.
- `variedades` considera solo productos activos. Descripción desde `NOTAS_ORIGEN` (vacía para un origen sin nota).
- `%`, `_` y `\` de `texto` se escapan antes del ILIKE parametrizado.
## Errores
Argumento inválido: `BAD_USER_INPUT`, mensaje fijo en castellano.
## Riesgos
SQL: todos los valores viajan como parámetros. Costo: límites S27/S28 vigentes.