# Diseño F04 — Creación de pedidos

## Context

Base local `4bb197f` en `spec/f04`. El `dev` remoto consultado en GitHub ya incluye F05 (merge `06dc81b`) y F06 (merge `0343f69`). Se contrastaron sus especificaciones y diseños con el SDL y el ejemplo de la mesa 4 de la consigna, P05 y F01/S27/S28/S29. F02 y F03 están pendientes de integración.

- `pedidos.service.ts::crear` recibe mesa y cliente como textos obligatorios, admite 50 líneas y cantidades de hasta 100, busca cada producto por ID sin verificar `activo` y escribe cabecera e ítems por separado con `db.query`. El estado persistido es `abierto`.
- `catalogo.service.ts::listar` filtra productos activos. `obtener` conserva acceso por ID a productos dados de baja, útil para referencias históricas. El precio vigente proviene de `src/catalogo.ts::calcularPrecio`. `src/tipos.ts` conserva `Numerico` como `number | string`.
- `docker/initdb/01-esquema.sql` tiene `pedidos.mesa TEXT`, sin tabla de mesas, `estado TEXT`, `creado_en TIMESTAMPTZ` anulable, `total NUMERIC(12,2)` y `pedido_items.precio_unitario NUMERIC(10,2)`. Los ítems ya tienen FK a pedido y producto. Los scripts de `initdb` se ejecutan al inicializar un volumen vacío.

## Goals / Non-Goals

- Crear pedidos anónimos por GraphQL, validar entradas con Zod y preservar el precio de venta y la integridad de la escritura.
- Incorporar el catálogo de mesas y una migración aditiva compatible con volúmenes existentes. Mantener las firmas, respuestas y protecciones del flujo REST durante la convivencia.
- F04 abarca solo el alta. `Query.pedido` pertenece a F05. Cola, transiciones y restricción de estados pertenecen a F06. `Pedido.cliente` y `Mesa.pedidos` pertenecen a S30. Loaders y medición N+1 quedan en F10. La UI y el mecanismo que entrega las mesas al cliente quedan para su cambio correspondiente.

## Decisions

### Compatibilidad con F05 y F06

| Punto | Contrato integrado | Decisión de F04 |
| --- | --- | --- |
| Tipos del pedido y catálogo | F05 reutiliza `Pedido`, `Mesa`, `ItemPedido` y `EstadoPedido`. F06 devuelve el mismo `Pedido`. | Un solo SDL para esos tipos. `ItemPedido.producto` usa el tipo y adaptador de F02/F03 cuando estén integrados. |
| Importes | F05 declara `total: Int!` y `subtotal: Int!`, igual que la consigna. Su diseño ilustra el cálculo con `Number`. | Mantener los tipos. Comprobar con aritmética decimal exacta que la conversión no cambia el valor. El subtotal usa el precio de venta, y el total usa la cabecera guardada. Los datos fraccionarios o fuera de rango que no se puedan representar quedan registrados como incompatibles. |
| Fecha | F05 exige `creadoEn: String!` y propone reforzar la columna si el relevamiento lo permite. F06 selecciona el campo para la cola. | Conservar la firma y condicionar la migración compatible a que las fechas existentes sean reales, finitas y serializables en UTC. Un dato ausente o inválido bloquea el refuerzo y la liberación de F04. |
| Estados | F05 traduce los cinco valores TP4. F06 escribe y filtra por los valores persistidos y agrega su propio `CHECK`. | Persistir `abierto` al crear y devolver `PENDIENTE`. Compartir el mapa reversible. Relevar estados fuera del mapa y conservarlos. El `CHECK` y las transiciones corresponden a F06. |
| Mesas | F05 interpreta `mesa: null` como retiro. F06 filtra estrictamente por `pedidos.mesa_id`. | Vincular solo correspondencias aprobadas. Mantener distinguibles una mesa pendiente, una fila histórica sin evidencia y un retiro confirmado. Una asociación sin resolver impide representar fielmente esa fila con el contrato de F05 y deja al pedido fuera del filtro de esa mesa en F06. |
| Orden e histórico | F05 requiere ítems ordenados por ID y referencias a productos aunque se den de baja. F06 trabaja con la cabecera `id, mesa_id, estado, total, creado_en`. | Preservar claves, precios, cantidades y orden por ID. Los auxiliares compartidos aceptan esa proyección de cabecera. El tope de alta es ajeno a las lecturas de pedidos antiguos con más ítems. |

Referencias de la comparación en GitHub. [F05, PR #32](https://github.com/vladimir-koz/tp4-ciberseguridad-grupo-5/pull/32) · [F06, PR #34](https://github.com/vladimir-koz/tp4-ciberseguridad-grupo-5/pull/34).

| Estado persistido | Estado GraphQL |
| --- | --- |
| `abierto` | `PENDIENTE` |
| `preparando` | `EN_PREPARACION` |
| `listo` | `LISTO` |
| `entregado` | `ENTREGADO` |
| `cancelado` | `CANCELADO` |

### SDL de F04

Fragmento de F04 para incorporar después de integrar F02/F03. `Producto` es una referencia externa. Los importes son enteros en pesos y `creadoEn: String!` queda condicionado a las comprobaciones previas.

```graphql
enum EstadoPedido {
  PENDIENTE
  EN_PREPARACION
  LISTO
  ENTREGADO
  CANCELADO
}

input ItemPedidoInput {
  productoId: ID!
  cantidad: Int!
}

input NuevoPedidoInput {
  mesaId: Int
  cliente: String
  items: [ItemPedidoInput!]!
}

type Mesa {
  id: ID!
  numero: Int!
}

type ItemPedido {
  producto: Producto!
  cantidad: Int!
  subtotal: Int!
}

type Pedido {
  id: ID!
  mesa: Mesa
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String!
}

type Mutation {
  crearPedido(input: NuevoPedidoInput!): Pedido!
}
```

Incorporar el campo al tipo raíz `Mutation` si otra funcionalidad ya lo define. Conservar `POST /graphql`, origen, CSRF, sesión, Helmet y los límites vigentes. El alta es pública según P05. El contacto opcional se admite como entrada conforme a P05, se guarda localmente y queda fuera del tipo público `Pedido`. La validación propuesta conserva el rango de 2 a 40 caracteres para el contacto cuando se informa y exige contenido no blanco. Ausente o nulo se guarda como SQL `NULL`.

### Validación y errores

El resolver aplica Zod al objeto y a cada ítem con campos estrictos. Valida la lista y sus cantidades con enteros de 1 a 20, `productoId` como cadena decimal positiva canónica sin ceros iniciales en el rango 1 a 2.147.483.647 y `mesaId` como `Int` positivo en el mismo rango cuando está presente. Usar las reglas de coerción ya vigentes de GraphQL antes de Zod. La disponibilidad de las referencias se verifica en el servicio. Las validaciones del alta GraphQL usan un contrato propio de entrada y los adaptadores de REST conservan su contrato.

| Situación | HTTP en el recorrido de referencia | Código o respuesta |
| --- | --- | --- |
| Documento válido con lista o cantidad fuera de rango, ID de dominio inválido, referencia no disponible o importe no admitido | 200 en ejecución | `BAD_USER_INPUT` con mensaje público de la categoría sin repetir entradas y `data: null` para la mutación aislada. |
| Campo no declarado o tipo inválido en literal | 400 antes del resolver | `GRAPHQL_VALIDATION_FAILED` según F01. |
| Variables que no cumplen la coerción del SDL | 400 antes del resolver | `BAD_USER_INPUT` con el contrato de F01. |
| Error inesperado de base o dato histórico incompatible al resolver un campo compartido | 200 en ejecución | `INTERNAL_SERVER_ERROR` con «Ocurrió un error interno.» y propagación de nulos según el SDL. En la mutación aislada devuelve `data: null`. |
| Rechazos de transporte, profundidad o costo | Según F01, S27, S28 y S29 | Cuerpo y códigos vigentes, incluido `TOO_MANY_REQUESTS` por costo excedido. |

Los mensajes de dominio distinguen cantidades, referencias e importes con texto fijo en castellano. Una referencia inexistente y una deshabilitada comparten el mensaje de su categoría. El formateador existente oculta trazas y SQL.

### Precio y escritura

- Usar un cliente de `pg` y una vista consistente de la transacción. Consultar la mesa habilitada y los productos activos mediante parámetros, resolver IDs repetidos una sola vez y conservar cada renglón en orden de entrada.
- Reutilizar `calcularPrecio` a través del dominio integrado en F03. Acordar con F03 una forma de obtener el precio exacto conforme al dominio, sin duplicar su fórmula ni justificar una conversión mediante aproximaciones de coma flotante. Validar el precio unitario contra `NUMERIC(10,2)` antes de escribir. Multiplicar por cantidades y sumar con aritmética decimal exacta, por ejemplo usando centavos enteros a partir de un importe exacto. Antes de convertir a número o escribir, comprobar que **cada subtotal** y **el total** son pesos enteros entre 0 y 2.147.483.647 y que el total cabe en `NUMERIC(12,2)`. Un precio unitario con centavos puede conservarse íntegro si el contrato integrado de catálogo lo admite y sus subtotales y el total son exactos en pesos enteros. Si el dominio disponible no permite verificar el importe exacto, resolver esa dependencia con F03 antes de implementar.
- Insertar la cabecera con `abierto`, fecha real e importe calculado, y después los ítems con sus precios unitarios de venta. Confirmar antes de responder. Ante un fallo de escritura, revertir con el mismo cliente y liberarlo en todos los casos. Conservar fecha, precio y cantidades de ventas previas ante cambios de catálogo.
- En el ejemplo de la consigna, `2 × 7360 + 2500 = 17220` pesos. La respuesta incluye `total: 17220` y subtotales numéricos `14720` y `2500`. El fixture obtiene los IDs reales de producto y usa una mesa con `numero = 4`.

### Interfaces y resolvers de campo compartidos

| Pieza | Contrato |
| --- | --- |
| `pedidos.crearPedido(entradaValidada): Promise<PedidoCabecera>` | Alta GraphQL sobre entradas ya validadas. Devuelve la cabecera confirmada con `id`, `mesa_id`, `estado`, `total` y `creado_en`. Puede entregar al adaptador datos relacionados de la misma transacción para la respuesta de alta. El contacto se guarda con la cabecera, queda fuera de la proyección pública y de las interfaces de lectura compartidas. `pedidos.crear` conserva el punto de entrada REST. |
| `pedidos.obtener(id): Promise<PedidoCabecera \| null>` | Interfaz acordada para F05, con columnas explícitas y sin ítems ni contacto. F05 implementa la lectura de cabecera y el comportamiento `NOT_FOUND` de su consulta. |
| `pedidos.listarItems(pedidoId): Promise<PedidoItemPersistido[]>` | Lectura compartida por ID, ordenada por la PK del ítem en forma ascendente. Incluye `producto_id`, `cantidad` y `precio_unitario`. El tipo preserva el `NUMERIC` de PostgreSQL y la referencia a productos de baja lógica. |
| `mesas.referenciaDePedido(pedidoId): Promise<ReferenciaMesaPedido>` | Retorna internamente una mesa por FK, un retiro confirmado o una referencia histórica sin resolver. Distingue texto pendiente de ausencia de dato. La lectura por ID permite reutilizarla desde la proyección de cabecera de F06 sin pedirle otras columnas en su `RETURNING`. El alta consulta la mesa por ID y exige que esté habilitada, mientras la lectura histórica admite mesas deshabilitadas con FK. |
| Mapa de estados compartido | Funciones puras de estado persistido a enum y de enum a valor persistido con la tabla anterior. Un valor desconocido produce error interno. F06 reutiliza el mapa y aporta las transiciones y su persistencia. |
| Resolvers de `Pedido` | `id` como cadena, `estado` a través del mapa, `total` desde la cabecera con conversión exacta a `Int`, `creadoEn` desde una fecha válida a ISO 8601 UTC. `items` y `mesa` resuelven por campo usando las interfaces anteriores o datos ya disponibles de la transacción de alta. `mesa` devuelve `null` para retiro confirmado. Una referencia sin resolver produce `INTERNAL_SERVER_ERROR` si se pide ese campo. |
| Resolvers de `ItemPedido` y `Mesa` | `ItemPedido.subtotal` multiplica el snapshot de venta por cantidad con precisión exacta. `ItemPedido.producto` reutiliza la adaptación de F02/F03 y una lectura interna por ID que incluye bajas lógicas, manteniendo la referencia histórica. `Mesa.id` se entrega como cadena y `numero` como entero. |

F04 define el contrato de cabecera para que F05 y F06 puedan devolver los mismos tipos, y prepara únicamente los adaptadores y auxiliares que usa el alta. F05 implementa su raíz de lectura, F06 sus filtros y sus transiciones, S30 sus campos protegidos y F10 los loaders.

Las lecturas históricas de F05 y F06 deben reutilizar la proyección compartida y su conversión exacta de importes. `ItemPedido.subtotal` se obtiene del `precio_unitario` persistido por la cantidad, con aritmética decimal o entera exacta. `Pedido.total` se obtiene de la cabecera original. El precio vigente del catálogo se conserva como selección independiente de `Producto`. La salida mantiene el orden de ítems por ID y excluye el contacto.

El campo `Pedido.mesa` distingue una FK resuelta, un retiro confirmado y una referencia histórica sin resolver. Para un retiro confirmado, F05 mantiene `mesa: null` sin error. Al pedir el campo de un histórico sin resolver, el resolver compartido devuelve el error interno previsto y aplica la nulabilidad del SDL. F06 conserva el filtro por `mesa_id` y no atribuye ese histórico a una mesa por su texto. Se mantienen el mapa reversible de estados, las transiciones y el orden de cola de F06.

## Migration Plan

### Relevamiento previo y criterios de bloqueo

El destino autorizado para verificar el relevamiento y la migración es una instancia PostgreSQL descartable y aislada, con fixtures representativas del TP4 poblado. Verificar el destino antes de usarlo y ejecutar las consultas de diagnóstico en modo de solo lectura. Ejecutar el DDL de prueba con el rol de preparación de esa instancia y verificar los permisos con el rol operativo restringido. Esta autorización se limita a esa instancia. La evidencia previa de P04 vacío describe solo esa ejecución y la verificación de las fixtures pobladas sigue pendiente.

El diagnóstico informa el total de pedidos e ítems y conteos agregados, incluidos los ceros, para cada categoría de la tabla. Indica cuáles bloquean el refuerzo de fecha y cuáles afectan la compatibilidad de las lecturas. Excluye datos personales, identificadores de pedido, textos de mesa crudos e importes individuales. Los subtotales se clasifican por ítem y las cabeceras por pedido.

| Comprobación | Condición que impide cumplir el contrato |
| --- | --- |
| `pedidos.total` y `pedido_items.precio_unitario × cantidad` | Evaluar en decimal exacto el valor guardado y el subtotal derivado. Detectar valores no finitos, fracción distinta de cero o valores fuera de −2.147.483.648 a 2.147.483.647. Un precio unitario fraccionario por sí solo no hace incompatible un subtotal exacto. Preservar el total original incluso si difiere de la suma histórica. |
| `pedidos.creado_en` | Detectar `NULL`, infinitos o instantes que el adaptador no pueda serializar en ISO 8601 UTC. Una fecha incompatible detiene la migración de F04 antes de alterar el esquema. Con resultado conforme, reforzar `NOT NULL` dentro de la migración. |
| `pedidos.estado` | Contar valores fuera del mapa y conservarlos. F06 mantiene el relevamiento y bloqueo de su propio `CHECK`. |
| Mesa de cada pedido | Distinguir una correspondencia aprobada, un texto pendiente, ausencia de evidencia y retiro confirmado. Una FK nula por ausencia de evidencia o texto no normalizado no cumple la semántica de retiro de F05. |

Las incompatibilidades monetarias, de estado o de mesa se registran como bloqueos para declarar la compatibilidad histórica y habilitar las lecturas afectadas de F05/F06. La migración aditiva puede preservar esas filas con su FK nula cuando corresponda y con los `NUMERIC`, fechas y estados originales. Si se llega a resolver un valor incompatible, usar el error interno genérico y la nulabilidad declarada. Coordinar la convivencia antes de habilitar esas lecturas, porque un escritor REST todavía puede admitir importes o textos que el contrato GraphQL no representa. F04 conserva el comportamiento de esos endpoints.

### Inventario académico y backfill

El inventario académico tiene diez mesas habilitadas. Las asignaciones iniciales son explícitas y el ID permanece estable aunque cambie el número visible.

| Número visible | ID |
| --- | --- |
| 1 | 101 |
| 2 | 102 |
| 3 | 103 |
| 4 | 104 |
| 5 | 105 |
| 6 | 106 |
| 7 | 107 |
| 8 | 108 |
| 9 | 109 |
| 10 | 110 |

El backfill compara el texto original con la representación decimal canónica del número visible y asigna la FK solo ante una coincidencia exacta. El texto `"4"` se asocia al ID `104` y conserva su valor original. `"04"`, `" 4 "` y los textos libres permanecen sin FK y pendientes. Un texto nulo sin evidencia de retiro se conserva como ausencia de dato. Solo se confirma un retiro histórico si existe evidencia comprobable aprobada.

Las fixtures deben incluir la mesa habilitada `104` con número visible `4` y otra mesa deshabilitada con ID fuera del inventario, por ejemplo `199`. El ID `105` es el de la mesa habilitada número 5. En el RED, `105` es un valor sintético que solo se usa cuando falta la tabla `mesas`. Cuando existe la tabla, la prueba obtiene el ID de la fila deshabilitada y el de la mesa 4 por sus datos, de modo que el inventario es compatible con las expectativas vigentes. La fixture de migración usa `"4"`, `"04"` y `NULL` para comprobar la asociación y la preservación del legado.

### Aplicación y permisos

1. Mantener una migración SQL versionada para volúmenes existentes y un esquema inicial equivalente. Usar una ejecución explícita por el propietario o un rol acotado de migración con DDL sobre las tablas y el esquema afectados, permisos para el backfill y autoridad para otorgar los grants requeridos. Repetir dentro de la transacción la comprobación que permite el refuerzo de fecha, sin permitir escrituras concurrentes que la invaliden. Registrar la versión solo después de confirmar la migración.
2. Crear `mesas` con PK entera estable, número visible único y condición de habilitación. Agregar `pedidos.mesa_id` anulable, FK a `mesas.id` e índice. Registrar los retiros nuevos con una marca interna `retiro_confirmado` (por defecto falsa en históricos). Una marca falsa con FK nula indica que el retiro no está confirmado. Mantener las columnas originales y la baja lógica de productos y mesas referenciados.
3. Sembrar el inventario académico y aplicar el backfill por coincidencia textual canónica. La mesa deshabilitada de las fixtures solo se incorpora en el destino descartable de pruebas.
4. Guardar FK y etiqueta visible en las altas GraphQL para mesa, y FK y texto nulos con la marca de retiro en altas para retiro. Mantener el texto del alta REST y completar la FK únicamente para coincidencias inequívocas. Los datos históricos no se reescriben para cumplir el SDL.
5. El rol operativo `origen_app` y su equivalente P04 tienen `SELECT` sobre `mesas` y conservan sus permisos DML previos en pedidos e ítems y el uso de sus secuencias. Carecen de permisos de DDL y de escritura sobre mesas. La prueba de migración usa un rol de preparación separado para una base o esquema de pruebas descartable y verificado. La aplicación, el setup HTTP y los fixtures habituales de P04 conservan el rol restringido. Para revertir una versión de aplicación durante la transición, conservar el esquema aditivo y los pedidos confirmados.

## Risks / Trade-offs

- Los campos `Int!` y `String!` son compatibles en SDL con F05/F06. Su compatibilidad efectiva depende de los datos. El esquema TP4 admite centavos, valores mayores al rango de `Int` y fechas nulas. F04 conserva esos datos e informa los casos que encuentre. Ninguna ruta de adaptación los redondea, trunca ni inventa una fecha.
- Una mesa no normalizada no puede aparecer como mesa en F05 ni coincidir con un filtro por FK en F06. Conservar el texto y el diagnóstico permite acordar su tratamiento con los responsables sin ampliar aquí los contratos públicos.
- La transacción evita escrituras parciales. La repetición de una solicitud sigue siendo un alta distinta. El costo de lectura y la paginación de históricos de F05/F06 conservan sus propios contratos.

## Dependencias y acuerdos operativos

F02 y F03 están integradas. F04 reutiliza `Producto` y `precioEnCentavos` para el precio vigente de venta. El inventario académico, los IDs y las reglas de backfill acordados se documentan arriba. Si el relevamiento con fixtures revela incompatibilidades, registrar su efecto sobre los contratos de F05/F06 y coordinarlo con sus responsables antes de declarar compatibles las lecturas afectadas.
