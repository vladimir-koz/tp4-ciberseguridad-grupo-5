# Diseño F09 — Administración y reportes

## Context

La consigna original, pp. 3–4 y 6, define las firmas y exige ADMIN para `usuarios`, `cambiarRol`, `reportePorOrigen` y `probarConexion`. El SDL integrado en `3b9daf9` define `Rol`, `Usuario { id, usuario, rol, nombre }` y `Query.yo`. P05, en `Plan_TPFinal_GraphQL/01-DECISIONES-TECNICAS.md`, identifica las equivalencias REST, el intervalo UTC del reporte nuevo y los acuerdos de datos pendientes. C01 ya admite los códigos públicos de F01 en el cliente común. S28 ya fija los límites de página y costo.

## Goals / Non-Goals

- Cubrir los recorridos de datos del panel con contratos GraphQL revisables, preservando los controles de seguridad y la precisión histórica.
- Mantener el dominio de catálogo, pedidos, reseñas y sesión en sus funcionalidades propietarias. F09 define sus operaciones administrativas y las verificaciones cruzadas necesarias para integrarlas.
- La UI, la migración de `/subir-archivo` a `/imagenes`, el retiro de REST y cualquier migración de datos quedan fuera de F09. La comprobación de conectividad del panel se conserva. El diagnóstico general del servidor se retira en C08 según la consigna.

## Decisions

### Inventario de equivalencias administrativas

| Operación actual | Uso y destino |
| --- | --- |
| `GET /api/admin/usuarios` | `usuarios` con la firma de la consigna y `usuariosPaginados` para recorrer el listado completo desde el panel, ambos con proyección explícita. REST también entrega `creado_en`. El panel de usuarios utiliza los campos ya disponibles en `Usuario`. La fecha queda en la proyección REST vigente. |
| `PUT /api/admin/usuarios/:id` | `actualizarUsuario` edita nombre y username. `cambiarRol` modifica solo el rol de otra cuenta y añade la revocación de P05. REST admite ambos cambios juntos. GraphQL los ofrece como acciones separadas, con resultado por acción y sin prometer una transacción conjunta. El panel actual envía el rol por separado. |
| `GET /api/productos`, `GET /api/productos/:id` | El panel reutiliza el catálogo público activo para listar. F02 mantiene `productos` y `producto`. `productosAdmin` de F09 aporta los campos de edición y permite consultar bajas con un filtro explícito. |
| `GET /api/productos/variedades` | F02 aporta `variedades`. El formulario usa Brasil, Colombia y Etiopía. La variedad se asigna al producto y `variedadesAdmin` obtiene el inventario de `NOTAS_ORIGEN`, independiente de la disponibilidad pública. El TP4 carece de tabla y CRUD independiente de variedades. |
| `POST /api/admin/productos` | `crearProducto`, con lista cerrada de campos y precio de F03. |
| `PUT /api/admin/productos/:id` | `actualizarProducto` conserva la edición del formulario, los coeficientes de precio y la posibilidad de cambiar `activo`. |
| `DELETE /api/admin/productos/:id` | `desactivarProducto` realiza baja lógica y conserva la referencia de pedidos. |
| `POST /api/admin/cambiar-contrasena` | Cambio administrativo de contraseña propia. F09 conserva la acción del panel usando bcrypt y el contrato de identidad de F08. |
| `POST /api/admin/probar-conexion` | `probarConexion(host)` devuelve un booleano según la consigna. El panel obtiene una señal de conectividad. Comando y salida quedan internos. |
| `GET /api/reportes/facturacion` | `facturacion`, total de cabeceras y cantidad de pedidos. |
| `GET /api/reportes/cantidad-vendida` | `cantidadVendidaPorTipo`, lista agrupada equivalente al mapa REST `cantidadVendida`. |
| `GET /api/reportes/mas-vendido` | `masVendido`, producto líder por unidades. |
| `GET /api/reportes/ticket-promedio` | `ticketPromedio`, promedio de totales de cabecera. |
| `GET /api/reportes/ventas-por-variedad?variedad=` | `ventasPorVariedad` conserva los renglones agrupados por nombre dentro de la variedad. `reportePorOrigen` agrega por origen con fechas y reglas propias. |
| `DELETE /api/comentarios/:id` | F07 es propietario de la eliminación ADMIN, además de listar y crear reseñas. F09 verifica su equivalencia. `DELETE` REST está protegido por CSRF pero carece de guarda de rol en la base revisada. F09 incorpora los guardas de sesión y ADMIN sin cambiar la forma de la respuesta autorizada. C08 retira la ruta. |
| `GET /api/csrf-token` | Se conserva para el cliente REST vigente. F09 emite `csrfTokenImagenes` ADMIN con la misma firma y semilla. |
| `POST /api/admin/subir-archivo` y `/uploads` | La excepción futura es `POST /api/admin/imagenes` según P05 y la consigna. C05 migra la ruta y el consumo. Se conservan el JSON con `nombre` y `contenidoBase64`, la validación de PNG/JPEG/WebP, el límite de 512 KiB decodificados y la entrega restringida desde `/uploads`. |
| `POST /api/auth/login`, `GET /api/auth/yo`, `POST /api/auth/logout` | Inicio, restauración y cierre de sesión del panel corresponden a F08. F09 comparte esas sesiones y no abre un camino de autenticación. |
| `GET /api/pedidos`, `GET /api/pedidos/:id`, `PATCH /api/pedidos/:id/estado` | Últimos pedidos, tabla, detalle y transiciones del panel se apoyan en F05/F06. Las relaciones y los contactos mantienen los permisos de S30. |
| `GET /api/_diagnostico` | Diagnóstico general con ADMIN y `no-store` en REST. C08 retira la ruta y el botón. El SDL no agrega una consulta equivalente. |
| `GET /api/salud` | Se conserva como healthcheck REST, sin datos de diagnóstico. |

F09 protege las cinco lecturas REST de reportes y el borrado REST de reseñas con los guardas existentes `requiereSesion` y `requiereRol('admin')`. Para una petición con transporte válido el anónimo recibe HTTP 401, el autenticado sin rol recibe HTTP 403 y ADMIN conserva las respuestas vigentes. El middleware CSRF sigue verificando las escrituras REST antes de llegar a esos guardas. El panel actual llama a estas rutas con sesión ADMIN. C08 conserva el retiro de las rutas y el cierre de la publicación REST con autor configurable; F09 no modifica ese contrato de publicación.

### SDL propuesto

El delta conserva las cuatro firmas de la consigna y el tipo `ReporteOrigen` de la p. 3. Usa `Rol`, `Usuario`, `Variedad` y `TipoProducto` del SDL efectivo. `Usuario` se mantiene con `id`, `usuario`, `rol` y `nombre`. La eliminación de reseñas usa `eliminarResena(id: ID!): Boolean!` de F07. Las proyecciones administrativas de producto son directas y solo salen de raíces ADMIN.

```graphql
extend type Query {
  usuarios: [Usuario!]!
  usuariosPaginados(limit: Int, offset: Int): [Usuario!]!
  productosAdmin(activo: Boolean = true, limit: Int, offset: Int): [ProductoAdministrado!]!
  variedadesAdmin: [Variedad!]!
  facturacion: Facturacion!
  cantidadVendidaPorTipo(limit: Int, offset: Int): [CantidadVendidaPorTipo!]!
  masVendido: ProductoMasVendido
  ticketPromedio: TicketPromedio!
  ventasPorVariedad(variedad: String!, limit: Int, offset: Int): [VentaPorVariedad!]!
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!
}

extend type Mutation {
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!
  actualizarUsuario(usuarioId: ID!, input: ActualizarUsuarioInput!): Usuario!
  crearProducto(input: ProductoAdministradoInput!): ProductoAdministrado!
  actualizarProducto(productoId: ID!, input: ActualizarProductoInput!, activo: Boolean): ProductoAdministrado!
  desactivarProducto(productoId: ID!): ProductoAdministrado!
  cambiarContrasenaPropia(nueva: String!): Boolean!
  probarConexion(host: String!): Boolean!
  csrfTokenImagenes: String!
}

input ActualizarUsuarioInput {
  usuario: String
  nombre: String
}

input ProductoAdministradoInput {
  nombre: String!
  tipo: TipoProducto!
  variedad: String
  tamanio: String
  gramosCafe: Int
  precioBase: String! = "0"
  precioPorGramo: String! = "0"
  descripcion: String
}

input ActualizarProductoInput {
  nombre: String
  tipo: TipoProducto
  variedad: String
  tamanio: String
  gramosCafe: Int
  precioBase: String
  precioPorGramo: String
  descripcion: String
}

type ProductoAdministrado {
  id: ID!
  nombre: String!
  tipo: String!
  variedad: String
  tamanio: String
  gramosCafe: Int
  descripcion: String
  activo: Boolean!
  precioBase: String!
  precioPorGramo: String!
  precio: Int
}

type Facturacion { facturado: String!, pedidos: String! }
type CantidadVendidaPorTipo { tipo: String!, unidades: String! }
type ProductoMasVendido { id: ID!, nombre: String!, tipo: String!, unidades: String! }
type TicketPromedio { promedio: String! }
type VentaPorVariedad { variedad: String!, nombre: String!, unidades: String!, total: String! }
type ReporteOrigen {
  origen: String!
  unidades: Int!
  facturado: Int!
}
```

### Autorización, perfiles y sesión

- Aplicar `exigirRol(contexto, 'admin')` de F06/S30 al comienzo de cada resolver de F09. Leer `contexto.usuario` en el momento de autorizar. Las proyecciones `Usuario` siguen siendo las de F08. Los DTO de F09 se alcanzan desde raíces administrativas. Los campos compartidos de pedidos conservan sus guardas y sus errores de campo S30.
- Listar con columnas explícitas y orden de ID ascendente. La consulta `usuarios` sin argumentos devuelve los primeros 20 registros usando el mismo servicio que `usuariosPaginados`. El panel usa la query paginada cuando recorre el listado; así se mantiene la firma de la p. 4 y se acota la cardinalidad que S28 estima para `usuarios`. Validar los IDs como enteros decimales canónicos del 1 al 2.147.483.647. `actualizarUsuario` exige al menos un campo, acepta omisión y rechaza `null` explícito. Validar `usuario` con `[A-Za-z0-9._-]{3,30}` y `nombre` recortado de 2 a 60 caracteres. Traducir la colisión de username a `BAD_USER_INPUT`. Usar una lista cerrada de columnas. Tras confirmar la edición, actualizar nombre y username de las sesiones vigentes de esa cuenta en memoria, preservando el SID y los vencimientos en una edición exclusiva de perfil. El siguiente campo de la petición observa el perfil actualizado.
- `cambiarRol` rechaza el ID propio antes de leer o escribir. Para otra cuenta, lee el rol y aplica el cambio en una transacción con bloqueo de la fila. Revoca las sesiones del destinatario con `revocarSesionesDeUsuario` tras el commit y antes de devolver éxito. Un intento fallido, un rollback o un cambio sin efecto conservan las sesiones. El `PUT` REST mantiene la edición combinada en una escritura atómica y usa la misma revocación al cambiar efectivamente el rol. REST conserva la posibilidad de enviar el rol propio vigente junto con una edición de perfil, y mantiene el rechazo cuando cambia el rol propio.
- Coordinar la emisión de sesión y los cambios de cuenta en una sección serial por ID en el proceso que posee el almacén F08, con retiro de la coordinación al cerrar el último turno activo. Ambos login reutilizan la reserva S26 y bcrypt fuera de esa sección. Antes de emitir, releen ID, username, hash y rol vigentes bajo la misma coordinación. Si el username o el hash difieren de la cuenta autenticada, devuelven el error indistinguible de credenciales de F08. Si solo cambió el rol, emiten con el rol vigente. Si la sesión se emitió antes del cambio, la revocación posterior la alcanza. Las mutaciones de cuenta mantienen la coordinación hasta completar el ajuste o revocación de sesiones; los fallos liberan el turno. La garantía sigue siendo por proceso, como el almacén de F08.
- `cambiarContrasenaPropia` toma el ID de la sesión ADMIN, admite una cadena con contenido de 1 a 72 bytes UTF-8 y rechaza U+0000 y sustitutos sin pareja. Hash bcrypt de la cadena original, sin recortar. Comparte servicio y coordinación con REST, responde `true` tras persistir y conserva las sesiones vigentes como en el TP4. La confirmación de login dentro de la coordinación impide que la clave anterior emita una sesión después de la escritura. No se exponen hash ni contraseña en resultados, errores o logs.

### Productos y variedades

- `productosAdmin` filtra por `activo` antes de paginar en SQL con orden de ID ascendente. Omitirlo selecciona activos, `false` selecciona inactivos y `null` devuelve ambos. `variedadesAdmin` muestra Brasil, Colombia y Etiopía en orden de nombre, con las notas de F02, aunque no haya productos activos de un origen. El TP4 almacena la variedad en la fila de producto. F09 usa el inventario para asignarla y no incorpora CRUD de variedades.
- Reutilizar `catalogo.service.ts` con campos permitidos. El alta crea un producto activo. La edición aplica los campos presentes y conserva todos los omitidos. `activo` omitido o nulo conserva su valor. Solo `variedad`, `tamanio`, `gramosCafe` y `descripcion` admiten el nulo explícito en la edición. Cuerpo vacío sin cambio de `activo` es inválido. Los IDs siguen la regla de usuarios. La baja repetida de un ID existente es idempotente y mantiene la fila.
- Validar Zod en las escrituras. `TipoProducto` usa el mapeo de F02, el nombre recortado admite 1–120 caracteres, la descripción admite hasta 500 y se guarda tal cual, los tamaños admitidos son `Pocillo`, `Mediano` y `Taza grande`, los gramos admiten enteros entre 0 y 2.147.483.647 y la variedad debe pertenecer al inventario. Preservar la compatibilidad con las combinaciones de precio de F03 y con pastelería sin variedad. La edición de un histórico preserva sus campos omitidos, aun si una proyección pública actual no los admite.
- Los coeficientes de nuevas escrituras se validan como decimales no negativos de hasta dos decimales, máximo 99.999.999,99, sin exponente y se parametrizan como cadenas. Calcular el precio resultante con `precioEnCentavos` de F03, sin duplicar la fórmula. El alta y las ediciones que modifican una entrada del cálculo requieren precio entero en pesos representable en `Int`, en la misma escritura que guarda los factores. El DTO administrativo conserva los coeficientes, la descripción y el tipo persistido. Si el precio histórico no puede proyectarse conforme a F03, `precio` vale `null` y quedan disponibles la baja y la edición de campos ajenos al cálculo. Se conservan cantidades, precios unitarios y totales de las ventas históricas. El catálogo público conserva el contrato F02/F03.

### Semántica de los reportes

Los reportes existentes conservan la población de REST, incluidos todos los estados, los registros sin fecha y las filas referenciadas de productos dados de baja. Los cinco reportes mantienen sus fuentes de verdad y el reporte de origen aplica las reglas nuevas de P05.

| Campo | Fuente, agrupación, orden y vacío |
| --- | --- |
| `facturacion` | `SUM(pedidos.total)` y conteo de cabeceras, sin unión que multiplique pedidos. Si no hay pedidos, ambos valen cero. |
| `cantidadVendidaPorTipo` | Suma de `pedido_items.cantidad` por `productos.tipo`. Orden de unidades descendente y desempate por el valor textual persistido en orden estable, incluso para categorías históricas. Paginar después de agrupar. No se generan grupos con cero ventas. Vacío `[]`. |
| `masVendido` | Suma de cantidad por ID de producto, conservando nombre y tipo vigentes. Orden por unidades descendente, desempate por ID ascendente y primer resultado. Vacío `null`. |
| `ticketPromedio` | `AVG(pedidos.total)` por cabecera. Se conserva el resultado decimal de PostgreSQL, con cero cuando no hay pedidos. |
| `ventasPorVariedad` | Validar la variedad admitida, filtrar `productos.variedad` actual y agrupar por variedad y nombre como en REST. Sumar cantidad e importe de cada ítem al precio unitario guardado. Orden estable por nombre y menor ID del grupo como desempate, con página después de agrupar. Vacío `[]`. |
| `reportePorOrigen` | Unir ítems, pedidos y productos por FK. Aplicar el filtro de estados y fechas antes de sumar cantidad e importe histórico por origen. Orden por nombre de origen y vacío `[]`. |

Para `reportePorOrigen`, `desde` y `hasta` omitidos o `null` dejan el extremo abierto. Validar con Zod instantes ISO 8601 con fecha y hora, segundos, `Z` o desplazamiento explícito y hasta seis decimales de segundo. Rechazar fechas de calendario imposibles, fechas sin zona, horas inválidas e intervalos invertidos. Normalizar o comparar como instantes UTC sin perder la precisión de PostgreSQL. Filtrar `pedidos.creado_en >= desde` y `pedidos.creado_en < hasta` con parámetros `timestamptz` para los extremos presentes. Si ambos son iguales, el resultado es `[]`. Se incluyen los estados persistidos `abierto`, `preparando`, `listo` y `entregado`. Se excluye `cancelado`. Si se evalúan datos heredados con otros estados, el reporte nuevo los excluye. F06 restringe los estados admitidos en P04.

Para el fixture de F09-CA-08, usar `[2026-12-01T00:00:00Z, 2026-12-02T00:00:00Z)`. Dos unidades Colombia con precio histórico de 7.360 al inicio y una unidad de otro producto Colombia a 1.000 un microsegundo antes del fin producen un renglón `Colombia` con 3 unidades y 15.720 pesos. Una fila exactamente en el límite superior y otra cancelada dentro del intervalo quedan fuera. Repetir la consulta con los mismos instantes expresados en `-03:00`.

El reporte agrupa por la variedad actual admitida de `productos`, la única que conserva TP4. Una edición puede reclasificar ventas anteriores sin alterar cantidades ni importes. El esquema vigente carece de un origen de venta persistido para reconstruir el valor anterior. Se incluyen los productos de cualquier tipo con un origen del inventario, también pastelería con origen. Una variedad nula o histórica ajena al inventario queda fuera de este reporte. La pastelería sin origen sigue en los reportes generales. El intervalo abarca retiros y consumos en mesa. El cruce con mesa de la p. 1 describe la motivación; el SDL operativo de la p. 4 solo recibe `desde` y `hasta` y agrupa por origen. `creado_en IS NULL` quedaría incluido únicamente con ambos extremos abiertos en datos anteriores a F04. El esquema efectivo validado por F04 exige fecha, por lo que no corresponde retirar esa restricción de P04 para simular nulos. El caso se verifica por la semántica de los filtros aplicados.

Hacer la multiplicación, suma, orden y agrupación en PostgreSQL con aritmética exacta, promoviendo cantidades al tipo de agregado antes de sumar y manteniendo `NUMERIC` para importes. Los cinco reportes complementarios del TP4 transportan sus agregados como cadenas decimales de PostgreSQL. Se preservan los centavos, el resultado exacto disponible de `AVG(numeric)` y los conteos grandes. C05 presenta esas cifras sin pasarlas por `Number`. REST conserva sus respuestas y transformaciones vigentes.

Para `ReporteOrigen`, calcular primero los totales completos de cada grupo. Comparar unidades y facturación con los límites de GraphQL `Int` (−2.147.483.648 a 2.147.483.647) y comprobar que el agregado de pesos sea matemáticamente entero. Una comprobación exacta sobre los decimales de PostgreSQL precede la conversión a número en TypeScript. Por ejemplo, `7360.00` se admite como 7360 y `7360.01` no se puede representar. Si dos ítems fraccionarios suman un valor entero, se admite ese total exacto. Si un grupo excede el rango o conserva una fracción, el resolver termina con `INTERNAL_SERVER_ERROR` y «Ocurrió un error interno.». El campo raíz obligatorio propaga el fallo conforme al SDL. Se conserva cada dato de venta y ningún grupo se omite para presentar un informe parcial. Un intervalo inválido o invertido sigue siendo `BAD_USER_INPUT` antes de consultar.

La capacidad de las columnas del esquema actual es mayor que la del tipo de salida. El esquema admite un precio unitario de 0,07 pesos y permite acumular unidades e importes superiores al máximo de `Int`. F04 preserva los importes históricos y restringe los pedidos nuevos a valores representables, sin restringir la suma de pedidos diferentes. Estos límites se comprobarán con fixtures autorizadas, incluidos los dos extremos y el exceso de una unidad. No hay evidencia sobre su prevalencia en volúmenes históricos reales. La SPEC deja documentado el caso y conserva el contrato obligatorio. Si se exige devolver resultados para esos rangos, hace falta revisar el enunciado con el profesor antes de decidir un cambio; ese cambio queda fuera de F09.

### Conexión y token CSRF

- Extraer la comprobación acotada de `admin.routes.ts` a un servicio con ejecutor inyectable. La entrada se recorta y pasa a minúsculas, con lista exacta `db`, `localhost`, `127.0.0.1`. El ejecutable fijo usa `execFile`, argumentos separados y `shell: false`, con el máximo vigente de tres paquetes, espera de dos segundos, plazo total de 10 s y 64 KiB de salida. Respuesta de conectividad válida `true` o `false`, incluido un vencimiento de plazo. Un fallo del ejecutor o de disponibilidad del binario produce `INTERNAL_SERVER_ERROR`. Mantener comando, salida y detalles del entorno fuera de la respuesta. Las pruebas usan ejecutor simulado y destinos del fixture local.
- `csrfTokenImagenes` es una mutación porque puede emitir cookie. Después de autorizar ADMIN en la sesión efectiva, reutilizar la lógica de firma y semilla de `src/middleware/csrf.ts`, con acceso a `req` y `res` desde el contexto. Extraer una interfaz común que devuelve el token para que REST lo envuelva en su JSON y GraphQL lo devuelva como `String!`. Reutilizar cookie `csrf`, `HttpOnly`, `SameSite=Strict`, `Secure` en producción, `path=/` y `Cache-Control: no-store`. Mantener el token ligado al `sid` efectivo y usar la misma semilla durante una petición con varias selecciones admitidas. C05 lo enviará por `X-CSRF-Token` y lo renovará al cambiar de sesión. F09 comprueba interoperabilidad con `/api/admin/subir-archivo`, que es la ruta real en esta base. C05 verifica el mismo contrato en `/api/admin/imagenes`.

### Errores, límites y ejecución

| Condición | Resultado |
| --- | --- |
| Identidad ausente, vencida o revocada | `UNAUTHENTICATED`, «Necesitás iniciar sesión.» |
| Rol insuficiente o cambio del rol propio | `FORBIDDEN`, «No tenés permisos para esta operación.» o «No podés cambiar tu propio rol.» |
| ID válido sin usuario o producto | `NOT_FOUND`, «Usuario no encontrado.» o «Producto no encontrado.» |
| Fecha, ID, destino, variedad, contraseña, edición o precio inválido | `BAD_USER_INPUT` con un mensaje fijo en castellano por campo u operación. Duplicados de username o nombre de producto se traducen del constraint de unicidad a `BAD_USER_INPUT`. |
| Entrada GraphQL fuera del SDL | Validación o coerción de F01. Se conserva el código de protocolo que corresponda antes del resolver. |
| Paginación inválida o costo excesivo | HTTP 400 antes de resolver, `BAD_USER_INPUT` o `TOO_MANY_REQUESTS`, respectivamente. |
| SQL, representación incompatible o fallo interno de ejecución | `INTERNAL_SERVER_ERROR`, «Ocurrió un error interno.» |

Los errores de resolver usan las reglas de F01 y el estado HTTP de ejecución habitual, 200 con `errors` y la propagación de nulos del SDL. `formatError` conserva solo códigos y mensajes públicos previstos. Aplicar validación Zod, proyecciones SQL y parámetros de enlace en IDs, fechas, filtros y valores de escritura. Las columnas dinámicas de actualización salen de una lista cerrada. Nunca incluir credenciales, token CSRF, datos de conexión, SQL o stack en errores o registros de aplicación.

Las listas de tamaño variable `usuariosPaginados`, `productosAdmin`, `cantidadVendidaPorTipo` y `ventasPorVariedad` usan `limit` 1–50 y `offset` 0–10.000. Omitir o enviar `null` equivale a 20/0. `variedadesAdmin` y `reportePorOrigen` tienen cardinalidad acotada por el inventario. S28 les asigna cardinalidad 20, también a `usuarios`, que aplica ese tope en la consulta. El costo límite es 5.000, los alias cuentan por separado y el campo raíz vale 1. Una selección legítima con páginas de 50 en las cuatro listas, cinco reportes, `reportePorOrigen` y los campos de edición e identidad previstos debe quedar por debajo del máximo. Verificar en el SDL real el cálculo con los documentos de panel y el rechazo previo al resolver. Los agregados pueden leer muchas filas aunque devuelvan pocos grupos. Medir el plan con fixtures representativos y revisar rango, índices existentes y presupuesto SQL antes de integrar. Se mantienen profundidad 6, rechazo de batching, límite de 102400 bytes y controles de origen y sesión de F01.

### Dependencias integradas

| Cambio | Contrato reutilizado |
| --- | --- |
| F02 / F03 | `TipoProducto`, `Variedad`, inventario `NOTAS_ORIGEN` y `precioEnCentavos`. El catálogo público y `Producto.precio: Int!` siguen bajo sus especificaciones. |
| F04 / F05 / F06 | Precios unitarios de venta, totales de cabecera, fecha, mesas y estados persistidos. Las consultas y transiciones de pedidos siguen bajo sus contratos. |
| F07 | `eliminarResena(id: ID!): Boolean!` con ADMIN y `NOT_FOUND` para ID inexistente. F09 conserva el borrado GraphQL único y protege la ruta REST de convivencia. |
| F08 / S26 | `yo`, login y logout, identidad vigente, almacén y revocación por ID. La coordinación de cuentas complementa la emisión de sesión, preservando el limitador de intentos y el ciclo de autenticación. |
| F06 / S30 | Guarda único `exigirRol`. F09 usa ADMIN y conserva los permisos de `Pedido.cliente` y `Mesa.pedidos`. |
| S28 / E03 | Página y presupuesto ya se derivan del SDL. Regenerar y comparar byte por byte los dos archivos generados bajo `src/graphql/generated/` con dos ejecuciones consecutivas de Codegen. |
| C05 / C08 | C05 consume estos contratos y migra la excepción de imágenes. C08 retira el legado REST y el diagnóstico general, y cierra las rutas de publicación y borrado de reseñas legado. |

## Risks / Trade-offs

- El importe histórico proviene de la venta persistida. El chequeo de salida detecta un agregado no proyectable sin convertirlo en una cifra diferente ni editar las ventas.
- Una identidad copiada al inicio de la petición puede sobrevivir a una revocación. Los guardas reutilizan la sesión efectiva de F08 y el caso integrado verifica cookies previas desde ambas entradas.
- Los guardas REST cambian el acceso anónimo observado en el TP4. Las pruebas preservan las aserciones de negocio con un agente ADMIN y verifican explícitamente el rechazo de los demás roles.

## Migration Plan

Publicar las operaciones administrativas después de revisar el contrato en PR y ejecutar RED, GREEN y las regresiones integradas. El plan de F09 lee el esquema TP4 y preserva datos y permisos de PostgreSQL. C05 migra el panel y C08 retira el legado después de verificar las equivalencias según la p. 2. Para C05, E04 y los cambios siguientes, revisar primero los requisitos explícitos del enunciado y luego los contratos compatibles, la planificación del equipo y las decisiones técnicas.
