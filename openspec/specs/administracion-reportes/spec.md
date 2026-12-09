# administracion-reportes Specification

## Purpose

Dar al panel de Cafetería Origen equivalentes GraphQL de sus operaciones administrativas y reportes TP4, con permisos en servidor y conservación de los datos históricos.

## Requirements

### Requirement: Listado administrativo de usuarios

`usuarios: [Usuario!]!` SHALL devolver hasta los primeros 20 usuarios por ID. `usuariosPaginados` SHALL recorrer la misma lista ordenada con S28. Ambas consultas SHALL devolver únicamente la proyección `Usuario` de F08, sin contraseñas, hashes ni datos de sesión. Una página vacía SHALL devolver `[]`.

#### Scenario: F09-CA-01 — Proyección segura de usuarios

- **GIVEN** (Dado) un ADMIN y usuarios de prueba de los cuatro roles, con hashes guardados y nombres históricos ausentes.
- **WHEN** (Cuando) consulta `usuarios` sin argumentos, dos páginas y una página vacía por `usuariosPaginados`, y se inspeccionan las selecciones disponibles y los resultados de las mutaciones de usuarios.
- **THEN** (Entonces) recibe las cuentas en orden de ID, con el mapeo de roles y la nulabilidad acordada. Se obtiene `[]` al agotar los resultados y ninguna selección, respuesta o error expone secretos de las cuentas.

### Requirement: Autorización administrativa en servidor

Cada operación de F09 SHALL exigir una sesión vigente con rol ADMIN y controlar el permiso antes de leer, escribir, emitir cookies o ejecutar procesos. Los campos administrativos accesibles desde tipos compartidos SHALL validar el permiso en su propio resolver. Se conservan los permisos de los campos de pedidos definidos por S30. Las cinco rutas REST de reportes SHALL exigir ADMIN.

#### Scenario: F09-CA-02 — Rol y controles por campo

- **GIVEN** (Dado) un anónimo, una sesión vencida o revocada, sesiones CLIENTE, MOZO y BARISTA, y un ADMIN.
- **WHEN** (Cuando) se solicitan las operaciones de F09, incluidas variantes con alias o fragmentos, los cinco reportes REST y los campos de pedidos protegidos por S30.
- **THEN** (Entonces) los solicitantes sin sesión vigente reciben `UNAUTHENTICATED` y los roles insuficientes reciben `FORBIDDEN`, sin efectos de los resolvers protegidos. Un rechazo de campo conserva sus hermanos permitidos y señala el campo en `errors[].path`. ADMIN obtiene el resultado permitido. Los reportes REST devuelven 401 o 403 según la sesión y conservan las respuestas autorizadas. Los campos de pedidos conservan la matriz de S30.

### Requirement: Cambio de rol y revocación de sesiones

`cambiarRol` SHALL cambiar solo el rol de otra cuenta existente. Si el cambio se confirma, SHALL revocar sus sesiones. Las escrituras fallidas o sin cambio SHALL conservarlas. La emisión de sesiones REST y GraphQL SHALL coordinarse con la escritura y revocación para impedir sesiones con el rol anterior.

#### Scenario: F09-CA-03 — Revocación efectiva después de persistir

- **GIVEN** (Dado) un ADMIN, otra cuenta con dos sesiones activas y una tercera cuenta con sesión independiente.
- **WHEN** (Cuando) el ADMIN cambia el rol de la segunda cuenta, y se comprueban además la repetición sin cambio y una escritura fallida en fixtures separados. Se intercalan un login REST y uno GraphQL con cambios de rol sobre la misma cuenta en ambos órdenes de confirmación.
- **THEN** (Entonces) ambas sesiones previas de la cuenta modificada dejan de autenticar en REST y GraphQL. Un inicio posterior obtiene el rol persistido. Las sesiones ajenas siguen vigentes. La repetición y el fallo de escritura preservan las sesiones de sus fixtures. Los inicios simultáneos emiten con el rol vigente o sus sesiones previas quedan revocadas. Las autorizaciones posteriores en la misma petición consultan la identidad vigente.

#### Scenario: F09-CA-04 — Rol propio o usuario inexistente

- **GIVEN** (Dado) un ADMIN, su propio ID y un ID válido de una cuenta inexistente.
- **WHEN** (Cuando) llama a `cambiarRol` con su ID, incluso si repite ADMIN, y luego con el ID inexistente.
- **THEN** (Entonces) obtiene `FORBIDDEN` y `NOT_FOUND` respectivamente, sin escritura ni revocación. Un ID mal formado produce `BAD_USER_INPUT`.

### Requirement: Edición administrativa de perfil

`actualizarUsuario` SHALL permitir a ADMIN cambiar únicamente `usuario` y `nombre`, con al menos un campo válido. SHALL mantener el rol y hash guardados, validar el formato y la unicidad del usuario y devolver la proyección segura.

#### Scenario: F09-CA-05 — Nombre y nombre de usuario permitidos

- **GIVEN** (Dado) una cuenta existente y otra que ya usa un nombre de usuario distinto.
- **WHEN** (Cuando) ADMIN edita cada campo por separado y prueba una edición vacía, un valor inválido, un usuario duplicado y campos ajenos al contrato.
- **THEN** (Entonces) las ediciones válidas conservan el campo omitido, el hash y el rol. Las sesiones vigentes ven el nuevo perfil y conservan su identificador y vencimiento. Las inválidas no escriben y devuelven `BAD_USER_INPUT` si llegan al validador. Los campos ajenos se rechazan por validación o coerción de GraphQL. Un destino inexistente autorizado devuelve `NOT_FOUND`.

### Requirement: Administración de productos y asignación de variedad

F09 SHALL listar, crear, editar y desactivar productos, conservando las referencias e importes de ventas. SHALL usar el precio de F03 y el inventario de variedades independiente del catálogo público. La proyección administrativa SHALL preservar los coeficientes, el texto y los nulos históricos.

#### Scenario: F09-CA-06 — Alta, edición y baja de producto

- **GIVEN** (Dado) las variedades de F02, una de ellas sin productos activos, un producto con ventas históricas, un producto histórico con precio fraccionario y un producto de pastelería sin variedad.
- **WHEN** (Cuando) ADMIN consulta la página de edición, crea un producto con variedad válida, edita sus datos y desactiva un producto. También envía una variedad desconocida, valores de precios o gramos inválidos y un nombre duplicado. Prueba una edición parcial que omite `activo` y otra que conserva los coeficientes históricos.
- **THEN** (Entonces) los cambios válidos se reflejan en el catálogo con el precio de F03 y la baja deja al producto fuera del catálogo público sin perder las referencias ni los importes de ventas anteriores. La página de administración aplica su filtro antes de paginar. La lista administrativa incluye el origen sin productos activos. La edición parcial conserva los campos omitidos, y un precio histórico no proyectable se muestra nulo con sus coeficientes originales. Los datos inválidos o duplicados producen `BAD_USER_INPUT` y un ID válido inexistente produce `NOT_FOUND`.

### Requirement: Equivalencia de los cinco reportes TP4

F09 SHALL conservar facturación y cantidad de pedidos, unidades por tipo, producto más vendido, ticket promedio y ventas por variedad. Estos reportes SHALL incluir los estados y fechas que incluye REST. SHALL sumar cantidades e importes de las fuentes históricas, con agrupación y orden reproducibles y resultados definidos para una base vacía.

#### Scenario: F09-CA-07 — Resultados equivalentes sobre los mismos pedidos

- **GIVEN** (Dado) pedidos de varios estados, entre ellos cancelados, con cantidades diferentes, productos dados de baja, precios editados, nombres y tipos de fixture, y una base vacía en un caso separado.
- **WHEN** (Cuando) ADMIN consulta los cinco equivalentes GraphQL y se comparan con REST sobre el mismo conjunto de datos.
- **THEN** (Entonces) coinciden sumas, promedios y grupos según el diseño. Las ventas por variedad usan el precio unitario de cada ítem. Un empate del más vendido usa el menor ID. En vacío los importes y el conteo son cero, `masVendido` es `null` y las listas son `[]`.

### Requirement: Reporte por origen e intervalo UTC

`reportePorOrigen` SHALL sumar `cantidad` y `cantidad × precio_unitario` por origen, excluir pedidos cancelados y aplicar sobre `creado_en` un intervalo UTC `[desde, hasta)` con extremos opcionales. SHALL validar instantes ISO 8601 con zona explícita y rechazar fechas inválidas o intervalos invertidos con `BAD_USER_INPUT`.

#### Scenario: F09-CA-08 — Límites de fechas, cantidades y estados

- **GIVEN** (Dado) ítems en los dos extremos y a ambos lados, un pedido cancelado, importes históricos distintos del precio vigente varios productos del mismo origen, retiro y mesa, y productos con variedad válida, nula, editada o ajena al inventario.
- **WHEN** (Cuando) se consulta sin extremos, con cada extremo solo, con ambos, con extremos equivalentes en distintas zonas, con extremos iguales y con entradas inválidas o invertidas.
- **THEN** (Entonces) el inicio es inclusivo y el fin exclusivo. El resultado agrupa por origen, excluye cancelados y usa unidades e importes históricos. Los extremos iguales dan `[]` y los inválidos producen `BAD_USER_INPUT`. Incluye retiro y mesa y cualquier producto con variedad actual admitida, incluso pastelería. Omite variedades nulas o ajenas al inventario. Una fecha histórica ausente solo sería elegible sin extremos; el esquema efectivo de F04 exige fecha.

### Requirement: Representación fiel de cantidades e importes

`ReporteOrigen` SHALL exponer `origen: String!`, `unidades: Int!` y `facturado: Int!` en pesos. SHALL validar el agregado exacto antes de serializar. Un agregado incompatible SHALL producir el error interno genérico con la propagación del SDL. Los cinco reportes complementarios preservan los resultados decimales de PostgreSQL.

#### Scenario: F09-CA-09 — Precisión decimal y rango de salida obligatorio

- **GIVEN** (Dado) totales con centavos, varios importes fraccionarios cuya suma es entera, cantidades e importes en los extremos de GraphQL `Int` y valores que los exceden. Los reportes complementarios incluyen un promedio decimal.
- **WHEN** (Cuando) se calculan y proyectan los agregados de cada reporte.
- **THEN** (Entonces) `reportePorOrigen` entrega números enteros exactos cuando son representables. Una fracción de peso o un desborde en cualquier grupo produce `INTERNAL_SERVER_ERROR` con el mensaje público genérico y la propagación del campo no anulable. La entrada válida no se trata como inválida. Los complementarios conservan sus valores decimales y no se modifican los datos históricos.

### Requirement: Cambio de contraseña de la cuenta propia

El cambio administrativo de contraseña SHALL tomar la identidad de la sesión vigente, validar la entrada y almacenar solo el hash bcrypt. SHALL devolver una confirmación sin credenciales. El cambio SHALL mantener las sesiones vigentes. El login SHALL comprobar que las credenciales verificadas sigan vigentes antes de emitir la sesión.

#### Scenario: F09-CA-10 — Cambio autenticado sin exposición de credenciales

- **GIVEN** (Dado) un ADMIN autenticado, otra cuenta y contraseñas válidas e inválidas, incluidas cadenas cuyo tamaño UTF-8 supera el máximo de bcrypt.
- **WHEN** (Cuando) el ADMIN cambia su contraseña y luego se verifica el acceso con la clave anterior y con la nueva.
- **THEN** (Entonces) cambia solo el hash de la cuenta de sesión, la clave anterior deja de autenticar y la nueva autentica. Las entradas inválidas no escriben. Una verificación de la clave anterior que se completa después de guardar la nueva no emite sesión. Las sesiones previas conservan sus vencimientos. El resultado, los errores y los registros de aplicación no contienen contraseñas ni hashes.

### Requirement: Eliminación administrativa de reseñas mediante F07

La equivalencia de borrado de reseñas SHALL usar la operación única de F07, protegida con sesión vigente y rol ADMIN antes de invocar el servicio. El panel SHALL poder confirmar el resultado de ese contrato sin una mutación duplicada de F09. El borrado REST de convivencia SHALL exigir sesión ADMIN y conservar el token CSRF vigente.

#### Scenario: F09-CA-11 — Equivalencia de moderación

- **GIVEN** (Dado) una reseña existente, una sesión ADMIN y solicitantes sin rol administrativo.
- **WHEN** (Cuando) se ejercita la operación de F07 y el borrado REST con un token válido o ausente.
- **THEN** (Entonces) ADMIN puede borrar la reseña, que deja de estar en el listado público. El resto recibe `UNAUTHENTICATED` o `FORBIDDEN` y la reseña permanece. El caso de ID inexistente sigue el contrato aprobado de F07. REST permite borrar solo a ADMIN con un token válido. Los rechazos conservan la reseña.

### Requirement: Prueba de conexión acotada a destinos permitidos

`probarConexion(host: String!)` SHALL comprobar solo destinos de la lista permitida del TP4 con un proceso acotado en tiempo y salida, ejecutado sin shell. SHALL devolver un booleano de conectividad y mantener privados comando, salida y datos internos. Un destino no autorizado SHALL producir `BAD_USER_INPUT` sin iniciar un proceso.

#### Scenario: F09-CA-12 — Destino válido y resultado público mínimo

- **GIVEN** (Dado) destinos permitidos y ajenos, y un ejecutor simulado con éxito, fallo de conectividad, vencimiento de plazo y fallo interno.
- **WHEN** (Cuando) el ADMIN solicita la comprobación con cada destino y resultado simulado.
- **THEN** (Entonces) solo se delegan destinos permitidos como argumento separado y sin shell, con los límites definidos. Éxito devuelve `true` y sin conectividad devuelve `false`. El fallo interno responde con el error genérico. Ningún resultado expone comando, salida ni detalles de red internos.

### Requirement: Token CSRF para la excepción REST de imágenes

`csrfTokenImagenes` SHALL emitir solo a ADMIN un token firmado para la sesión vigente, con la cookie CSRF del TP4 y una respuesta sin caché. La subida REST SHALL conservar su verificación de sesión, autorización, origen, token y validación de imágenes, sin transporte de archivos por GraphQL.

#### Scenario: F09-CA-13 — Token ligado a sesión y compatible con REST

- **GIVEN** (Dado) un agente ADMIN, otro agente con una sesión distinta, un anónimo y una imagen válida de fixture.
- **WHEN** (Cuando) se solicita el token y se envía a la ruta de subida con la misma sesión y semilla, con otra sesión, tras regeneración o con un origen ajeno.
- **THEN** (Entonces) el token válido funciona con su sesión y los controles de archivo permanecen activos. Los demás pares se rechazan sin escribir archivos. El token emitido tras un login serial corresponde a la sesión final efectiva que se usa para la subida. El anónimo y los roles sin permiso reciben el error correspondiente, sin token ni cookie nueva.

### Requirement: Validación y límites de operaciones administrativas

F09 SHALL aplicar Zod a entradas de dominio, usar SQL parametrizado y normalizar los errores públicos mediante F01. Las listas de cardinalidad variable SHALL usar la paginación de S28 y un orden estable. Las operaciones seguirán sujetas al presupuesto de S28 y a los demás controles GraphQL vigentes.

#### Scenario: F09-CA-14 — Fronteras de entrada, página y costo

- **GIVEN** (Dado) filtros válidos y atípicos, páginas por defecto y en los límites de S28, y operaciones administrativas dentro y fuera del presupuesto.
- **WHEN** (Cuando) se ejecutan con variables en la frontera HTTP y se observan resolvers y servicios instrumentados.
- **THEN** (Entonces) la página usa `limit` 20 y `offset` 0 por defecto. Los rangos inválidos devuelven HTTP 400 con `BAD_USER_INPUT` y el costo superior a 5.000 devuelve HTTP 400 con `TOO_MANY_REQUESTS`, ambos antes de ejecutar. La consulta legítima del panel pasa. Los filtros admitidos viajan como parámetros y los rechazos carecen de datos reflejados y detalles internos.
