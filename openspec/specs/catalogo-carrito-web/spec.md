# catalogo-carrito-web Specification

## Purpose

Permitir que el público explore el menú, combine filtros y arme un carrito local con precios consultados a la API GraphQL.

## Requirements

### Requirement: Precio del menú y del carrito

El sitio SHALL mostrar en cada tarjeta el `Producto.precio` de GraphQL en pesos y utilizar ese importe al agregar el producto al carrito. Los subtotales y el total del carrito SHALL calcularse con esos importes unitarios y sus cantidades.

#### Scenario: C02-CA-01 — Agregar desde el menú filtrado con el precio del servidor

- **GIVEN** (Dado) el catálogo de referencia de E03 y `Producto.precio` igual a 7360 para el Espresso Mediano Colombia
- **WHEN** (Cuando) la persona combina los filtros del menú, encuentra ese producto y lo agrega
- **THEN** (Entonces) la tarjeta y la línea del carrito muestran $7.360 como unitario y, al agregar una segunda unidad, el subtotal y el total con esa única línea son $14.720
- **AND** (Y) la UI conserva el formato ARS del sitio y la fórmula del precio unitario queda en el servidor

### Requirement: Lectura GraphQL y controles de catálogo

El sitio SHALL consultar `productos` y `variedades` por C01, mediante operaciones nombradas y variables separadas. SHALL conservar los controles de tipo, origen y búsqueda, y representar las descripciones persistidas cuando estén disponibles.

#### Scenario: C02-CA-03 — Inicialización y filtros combinados

- **GIVEN** (Dado) el menú público con los controles vigentes y una respuesta con variedades activas
- **WHEN** (Cuando) se carga el menú y la persona elige tipo, origen y texto
- **THEN** (Entonces) el selector contiene «Todos los orígenes» seguido de las opciones de GraphQL, y los filtros activos viajan juntos con los nombres y valores de F02
- **AND** (Y) las comillas y comodines del texto siguen como datos literales en las variables, y las lecturas del menú se realizan solo por GraphQL

### Requirement: Resultados paginados y orden estable

El sitio SHALL recorrer las páginas del filtro vigente con los límites S28 y conservar el orden del servidor. El resumen SHALL basarse en los productos realmente mostrados.

#### Scenario: C02-CA-04 — Página inicial, continuación y fin del resultado

- **GIVEN** (Dado) un filtro con más de una página y otro sin resultados
- **WHEN** (Cuando) se cargan las páginas y luego se cambia el filtro
- **THEN** (Entonces) se solicitan páginas consecutivas en rango, el cambio reinicia el desplazamiento en cero, y la grilla muestra cada producto recibido una vez y en el orden de su primera aparición
- **AND** (Y) una página corta termina la lectura, el filtro sin resultados muestra el estado vacío, y alcanzar el máximo de S28 con una página llena informa un conteo parcial

### Requirement: Vigencia y recuperación de la vista

El sitio SHALL aplicar únicamente respuestas de la solicitud vigente y resultados completos con `ok: true`. SHALL conservar la última grilla, su resumen y los datos del carrito ante errores de carga.

#### Scenario: C02-CA-05 — Respuestas demoradas, errores y recuperación

- **GIVEN** (Dado) un catálogo válido y un carrito con productos
- **WHEN** (Cuando) cambia el filtro mientras hay respuestas pendientes, o falla una consulta de catálogo o variedades
- **THEN** (Entonces) los resultados y errores atrasados quedan descartados, incluso durante la espera de la búsqueda y la lectura de páginas
- **AND** (Y) un fallo vigente informa el problema en castellano, conserva el último resultado válido del área afectada y permite recuperar la vista al repetir la consulta. El carrito y su almacenamiento se conservan

### Requirement: Compatibilidad del carrito local

El carrito SHALL conservar su clave y la forma existente de las líneas guardadas, con controles para sumar, restar y quitar. Una adición desde una tarjeta válida SHALL identificar la línea por el ID del producto y usar el nombre y el precio que muestra esa tarjeta.

#### Scenario: C02-CA-06 — Carrito persistido y adición desde una tarjeta actual

- **GIVEN** (Dado) un carrito de una visita anterior y una tarjeta válida con el mismo ID
- **WHEN** (Cuando) se recarga la página, se cambia de filtro o se agrega otra unidad desde la tarjeta
- **THEN** (Entonces) las líneas y cantidades reaparecen al recargar y sobreviven al cambio de filtro. Al agregar desde la tarjeta se conserva una sola línea con su cantidad incrementada y se actualiza el unitario de esa línea al valor mostrado
- **AND** (Y) si el arreglo guardado combina líneas válidas e inválidas, se omiten solo las inválidas y se restauran las válidas con su orden y sus valores originales, incluidos los IDs numéricos del carrito anterior
- **AND** (Y) restar a cero y quitar eliminan la línea. El formulario público envía IDs de producto canónicos y cantidades enteras según F04. El endpoint REST existente conserva su contrato durante la transición

### Requirement: Presentación segura del catálogo y del carrito

El sitio SHALL representar datos de la respuesta, la búsqueda, el carrito persistido y los mensajes de error como texto. SHALL cargar los módulos desde el mismo origen y conservar los controles CSP vigentes.

#### Scenario: C02-CA-07 — Datos que parecen marcado permanecen como texto

- **GIVEN** (Dado) valores de catálogo, búsqueda, almacenamiento o error con texto de aspecto HTML
- **WHEN** (Cuando) se muestran las tarjetas, el selector, el resumen, el carrito o el mensaje de error
- **THEN** (Entonces) se conserva el texto literal sin convertirlo en elementos ni código, y los módulos funcionan con la CSP existente
