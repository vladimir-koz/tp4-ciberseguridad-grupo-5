# creacion-pedidos Specification

## Purpose

Permitir crear pedidos por GraphQL para una mesa habilitada o para retiro, con importes de venta confiables y compatibilidad con los pedidos existentes de Cafetería Origen.

## Requirements

### Requirement: Alta pública con estado inicial pendiente

`crearPedido` SHALL estar disponible sin sesión a través de la frontera GraphQL vigente. SHALL crear un pedido con identificador, estado `PENDIENTE`, ítems en orden de entrada, total de venta y fecha real de creación en ISO 8601 UTC. El contacto, si se proporciona, SHALL guardarse como dato privado.

#### Scenario: F04-CA-01 — Pedido de la consigna por $17.220

- **GIVEN** (Dado) un cliente anónimo, la mesa habilitada número 4 y un catálogo de prueba con el expreso mediano Colombia a $7.360 y el muffin a $2.500.
- **WHEN** (Cuando) envía la mutación nombrada `CrearPedido` con el ID de la mesa, dos expresos y un muffin.
- **THEN** (Entonces) obtiene el ID del pedido, `PENDIENTE`, la mesa número 4, cantidades 2 y 1 en ese orden, subtotales de $14.720 y $2.500 y total de $17.220. GraphQL devuelve los subtotales `14720` y `2500` y el total `17220` como números enteros. La cabecera queda persistida como `abierto`, la fecha corresponde al alta y los ítems coinciden con las filas confirmadas.

### Requirement: Mesa opcional en el alta

El servidor SHALL interpretar `mesaId` omitido o `null` como un pedido de retiro y devolver `mesa: null` para ese alta. Un ID explícito SHALL identificar una mesa existente y habilitada.

#### Scenario: F04-CA-02 — Retiro sin mesa

- **GIVEN** (Dado) productos disponibles para dos solicitudes de retiro con ítems válidos.
- **WHEN** (Cuando) se crea un pedido omitiendo `mesaId` y otro enviándolo como `null`.
- **THEN** (Entonces) ambos pedidos quedan en `PENDIENTE`, sin asociación a una mesa ni texto de mesa inventado.

### Requirement: Validación de ítems y referencias de alta

El alta SHALL admitir de 1 a 20 ítems y cantidades enteras de 1 a 20. Los identificadores SHALL ser enteros positivos representables en PostgreSQL. La mesa indicada SHALL estar habilitada y cada producto SHALL estar activo. Los errores de entrada de dominio SHALL devolver `BAD_USER_INPUT` sin crear filas.

#### Scenario: F04-CA-03 — Bordes y tipo de cantidad

- **GIVEN** (Dado) cantidades 1 y 20, y valores 0, 21, negativos, fraccionarios, texto o nulos en una entrada de alta.
- **WHEN** (Cuando) se validan las cantidades.
- **THEN** (Entonces) el validador de dominio solo admite los enteros entre 1 y 20. La mutación rechaza una cantidad fuera de rango con `BAD_USER_INPUT`. Los fallos de tipo se informan en la etapa de validación o coerción GraphQL que corresponda y el pedido queda sin crear.

#### Scenario: F04-CA-04 — Cantidad de ítems

- **GIVEN** (Dado) listas de 0, 1, 20 y 21 ítems con valores válidos, y una lista con un ítem nulo.
- **WHEN** (Cuando) se validan las entradas.
- **THEN** (Entonces) se admiten las listas de 1 y 20 ítems válidos. Las listas vacías o excedidas se rechazan con `BAD_USER_INPUT`, y las entradas nulas se rechazan conforme al contrato de entrada. Los rechazos no generan filas.

#### Scenario: F04-CA-05 — Mesa o producto no disponible

- **GIVEN** (Dado) entradas con un ID cuyo tipo acepta el SDL pero que está fuera de rango o mal formado, una mesa inexistente o deshabilitada, y un producto inexistente o inactivo.
- **WHEN** (Cuando) se intenta crear cada pedido.
- **THEN** (Entonces) se devuelve `BAD_USER_INPUT` en cada caso y no se escribe ninguna cabecera ni ítem. Para un ID bien formado de mesa se busca por ID, aunque el número visible sea distinto.

### Requirement: Importes de venta calculados por el servidor

El servidor SHALL calcular el precio unitario con el dominio de precios. El subtotal SHALL ser el precio unitario de venta por la cantidad y el total SHALL sumar esos subtotales. Cada subtotal y el total SHALL ser representables exactamente como `Int!` en pesos. La entrada de alta admite identificadores, cantidades y contacto opcional. El precio, el subtotal, el total y el estado son campos de salida.

#### Scenario: F04-CA-06 — Campos de control reservados al servidor

- **GIVEN** (Dado) peticiones con total, precio, subtotal o estado añadidos a la entrada de alta, y una petición válida con los campos previstos.
- **WHEN** (Cuando) el servidor recibe las peticiones por GraphQL.
- **THEN** (Entonces) las entradas con campos extra se rechazan antes del servicio, con `GRAPHQL_VALIDATION_FAILED` en literales inválidos o `BAD_USER_INPUT` al fallar la coerción de variables. La entrada válida usa exclusivamente el precio de dominio y el estado fijado por el servidor.

#### Scenario: F04-CA-10 — Bordes de importes en pesos enteros

- **GIVEN** (Dado) precios de dominio que permiten un pedido válido con un total de `2147483647`, un subtotal con centavos aun cuando el total sea entero, un subtotal fuera de rango y un total de `2147483648` cuyos subtotales caben en `Int`.
- **WHEN** (Cuando) se calculan y se intentan confirmar los tres pedidos.
- **THEN** (Entonces) el primero devuelve el entero exacto y conserva los precios unitarios originales. Los demás devuelven `BAD_USER_INPUT` antes de escribir. Ningún importe se trunca ni se redondea para aceptarlo.

### Requirement: Persistencia atómica de la venta

El servidor SHALL confirmar la cabecera y todos los ítems en una única transacción y guardar el precio unitario de venta de cada ítem y el total. Un error durante la escritura SHALL revertir la operación y devolver `INTERNAL_SERVER_ERROR` con mensaje genérico.

#### Scenario: F04-CA-07 — Fallo de persistencia posterior al primer ítem

- **GIVEN** (Dado) una base de prueba y un fallo inducido al persistir un ítem después de haber escrito la cabecera y un ítem anterior.
- **WHEN** (Cuando) se intenta crear el pedido.
- **THEN** (Entonces) no quedan ni la cabecera ni los ítems del intento. La respuesta contiene `INTERNAL_SERVER_ERROR` y omite SQL, trazas y detalles internos.

#### Scenario: F04-CA-09 — Conservación del precio de venta

- **GIVEN** (Dado) un pedido confirmado y luego una edición de precio y una baja lógica en el catálogo.
- **WHEN** (Cuando) se inspeccionan las filas de la venta y se compara su importe con el de un nuevo pedido de un producto que sigue activo.
- **THEN** (Entonces) los precios unitarios, las cantidades, las referencias a productos y el total de la primera venta se conservan. El nuevo pedido usa el precio vigente.

### Requirement: Migración compatible con pedidos del TP4

La migración SHALL conservar filas, fechas, estados, textos de mesa, cantidades e importes del TP4. SHALL crear `mesas` y una FK `mesa_id` anulable e indexada, y asignarla únicamente a coincidencias aprobadas. Un texto histórico sin asociación SHALL quedar identificable como pendiente. Los retiros confirmados SHALL distinguirse de los históricos sin información de mesa.

#### Scenario: F04-CA-08 — Migración versionada sobre una base poblada

- **GIVEN** (Dado) una base TP4 con fechas válidas, un pedido histórico de más de 20 ítems, una mesa con coincidencia aprobada, un texto sin coincidencia y un pedido sin dato histórico de mesa.
- **WHEN** (Cuando) se aplica la migración con el rol autorizado, se verifica el catálogo de mesas con el rol operativo y se crea un retiro por GraphQL.
- **THEN** (Entonces) existen la FK anulable y el índice, se exige una fecha válida y solo se vincula la coincidencia aprobada y se conservan las filas previas, incluidos sus IDs, importes, orden y textos. El retiro nuevo se distingue del histórico sin dato y devuelve `mesa: null`. El rol operativo puede leer mesas y carece de permisos de DDL y de escritura sobre el catálogo. Las respuestas REST existentes conservan su contrato.

### Requirement: Comprobaciones previas de compatibilidad histórica

Antes de reforzar el esquema o habilitar lecturas históricas, el proyecto SHALL comprobar fechas reales serializables como ISO 8601 UTC, totales y subtotales exactos en rango `Int`, estados reconocidos y evidencia de mesa o retiro. SHALL registrar incompatibilidades sin alterar filas. Una fecha incompatible SHALL impedir imponer `NOT NULL` y completar la migración de F04. Las demás incompatibilidades SHALL impedir declarar compatibles las lecturas afectadas.

#### Scenario: F04-CA-12 — Relevamiento con filas incompatibles

- **GIVEN** (Dado) pedidos históricos con fecha nula o no serializable, un subtotal o total fraccionario o fuera de rango, un estado desconocido, una mesa sin correspondencia y un pedido sin dato de mesa ni evidencia de retiro.
- **WHEN** (Cuando) se ejecutan las comprobaciones previas sobre la base de prueba.
- **THEN** (Entonces) el relevamiento identifica cada categoría sin divulgar contacto ni texto crudo. Conserva los valores originales y las fechas ausentes, impide aplicar el `NOT NULL` y deja documentado qué datos bloquean la compatibilidad de F05/F06. El subtotal se inspecciona desde el precio unitario original por cantidad y el total desde la cabecera.

### Requirement: Proyección compartida de pedidos e ítems

Los campos compartidos SHALL exponer los cinco estados del TP4 con su enum, los ítems en orden de ID y los importes de venta históricos representables en el SDL. La salida pública SHALL omitir el contacto: el campo `Pedido.cliente` que agrega S30 solo se resuelve para ADMIN, BARISTA o MOZO. Los productos de ítems existentes SHALL conservar su referencia aunque se den de baja del catálogo público.

#### Scenario: F04-CA-13 — Resolución compartida sin consultar una raíz de lectura

- **GIVEN** (Dado) cabeceras e ítems representables, los cinco estados conocidos, un producto dado de baja con una referencia histórica, y un histórico con texto de mesa sin normalizar.
- **WHEN** (Cuando) se ejercitan los adaptadores y resolvers de campo de `Pedido` e `ItemPedido` mediante sus interfaces compartidas.
- **THEN** (Entonces) los estados se traducen desde y hacia sus valores persistidos, el detalle disponible conserva el orden de ID y el precio de venta, la referencia al producto sigue resolviendo y el contacto persistido de la cabecera no aparece en la salida de los campos compartidos. Una mesa histórica pendiente produce un error interno controlado si se solicita el campo, sin presentarla como un retiro.

### Requirement: Protección HTTP durante la creación

La mutación SHALL usar la frontera HTTP de F01 y S29 y conservar los límites S27 y S28. La creación solo puede empezar una vez que esos controles permiten la solicitud.

#### Scenario: F04-CA-11 — Origen ajeno o batching en el alta

- **GIVEN** (Dado) una operación de alta válida enviada como JSON desde un origen ajeno y la misma operación en un arreglo JSON desde el origen propio.
- **WHEN** (Cuando) ambas solicitudes llegan por POST.
- **THEN** (Entonces) reciben HTTP 403 y HTTP 400 respectivamente, conforme a los contratos vigentes. El servicio de creación queda sin invocar y la base queda sin cambios.

### Requirement: Inventario de mesas para el alta

El servidor SHALL exponer `mesas(limit: Int, offset: Int): [Mesa!]!` como lectura pública de mesas habilitadas, ordenada por número visible y paginada según S28. Los campos públicos SHALL conservar el ID estable y el número vigente. Las reglas de autorización de `Mesa.pedidos` SHALL aplicarse desde esta raíz.

#### Scenario: C03-CA-02 — Páginas de mesas habilitadas y autorización por campo

- **GIVEN** (Dado) un catálogo con mesas habilitadas, una mesa deshabilitada y números que no coinciden con los IDs
- **WHEN** (Cuando) se consultan páginas públicas de mesas o se solicita el campo `Mesa.pedidos` en una de ellas sin sesión
- **THEN** (Entonces) las páginas devuelven solo mesas habilitadas, con ID estable y número visible, en orden ascendente de número. Límites u offsets fuera del rango S28 se rechazan con `BAD_USER_INPUT` antes de consultar datos
- **AND** (Y) `Mesa.pedidos` sigue protegido por S30. Una petición pública conserva la proyección permitida y recibe el error de autorización del campo sensible
