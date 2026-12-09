# Diseño C02 — Catálogo y carrito del sitio público

## Context

La rama `spec/c02`, `dev` y la referencia local `origin/dev` coincidían en `b1c5caf`. `index.html` carga `app.js` como script clásico y fija los tres orígenes en el selector. `app.js` consulta `GET /api/productos`, usa el eco REST de los filtros y su conteo, comparte los productos mediante `window.__productos` y persiste las líneas del carrito en `origen.carrito`. El envío de pedidos y las reseñas usan otros recursos REST con sus controles vigentes.

GraphQL ya ofrece `productos(filtro, limit, offset)` y `variedades` con datos activos. F02 combina filtros en el servidor, trata la búsqueda como literal y ordena el catálogo por tipo, variedad con nulos primero, e ID. F03 expone `precio: Int!` en pesos enteros. El SDL actual omite la descripción del producto y el conteo de coincidencias. `Variedad.descripcion` describe el origen, incluso cuando varios productos lo comparten.

## Goals / Non-Goals

Mantener la experiencia del menú y del carrito local al cambiar sus lecturas a GraphQL. Se conservan los identificadores DOM, clases visuales, formato monetario y mecanismos vigentes de cantidad, eliminación y almacenamiento. Las consultas de catálogo son el alcance de red de C02. C03 conserva el envío del pedido como responsabilidad propia, C04 la autenticación y las reseñas, y C06 el seguimiento. Durante la transición siguen disponibles los recursos REST actuales.

## Decisions

### Proyección pública y operaciones

Para mantener el texto actual de las tarjetas se propone esta ampliación de solo lectura para revisión antes del RED.

```graphql
extend type Producto {
  descripcion: String
}
```

La columna `productos.descripcion` admite nulos. El mapper de Codegen ya usa la fila de catálogo, que contiene la columna. Exponer ese valor en `Producto` y ajustar la nulabilidad del tipo persistido donde corresponda. Si la columna es nula, la tarjeta omite el párrafo. La ampliación conserva los campos y resolvers vigentes, y evita derivar textos de `Variedad.descripcion` o perder las descripciones de pastelería.

Regenerar con `npm run codegen` las dos salidas configuradas con E03. `src/graphql/generated/resolvers-types.ts` usa el SDL común y `src/graphql/generated/resolvers-test-types.ts` combina ese SDL con `src/graphql/schema.test.graphql`. Ambas deben reflejar `Producto.descripcion` como anulable y solo la salida de test debe incluir `resetear` y `sembrar`. Guardar una copia de cada salida de la primera ejecución y comparar ambas byte a byte con una segunda ejecución sobre las mismas entradas. Conservar la configuración de E03 y generar los archivos sin editarlos a mano.

Cargar `/js/app.js` como módulo externo y usar `consultar` de C01. Sustituir las lecturas vieja e inicial por el mismo camino del catálogo. Mantener los clientes REST de las funciones fuera del alcance.

```graphql
query Catalogo($filtro: FiltroProductos, $limit: Int!, $offset: Int!) {
  productos(filtro: $filtro, limit: $limit, offset: $offset) {
    id
    tipo
    nombre
    tamanio
    descripcion
    precio
    variedad { nombre }
  }
}

query VariedadesMenu {
  variedades { nombre }
}
```

Los descriptores de C01 usan `operationName` y el documento constante. Enviar `variables: {}` en variedades. Los chips conservan sus etiquetas y valores de UI, con un mapeo explícito de `espresso`, `filtrado` y `pasteleria` a `EXPRESO`, `FILTRADO` y `PASTELERIA`. Mapear el selector a `origen` y la búsqueda a `texto`. Omitir los valores vacíos, mantener el texto ingresado como variable literal y no habilitar un filtro visible de `precioMax`. Alinear la longitud del campo de búsqueda al máximo de 100 de F02. El resumen usa el texto de la solicitud que produjo el resultado.

Construir las opciones de origen a partir de `variedades`, con la opción neutra primero. Conservar la selección si sigue disponible. Si una actualización exitosa retira la opción seleccionada, pasar al origen neutro e iniciar una nueva carga desde el comienzo. Un error de variedades conserva las últimas opciones válidas o la opción neutra en la primera carga. Las tarjetas traducen el enum para conservar las etiquetas de producto actuales y muestran la variedad y el tamaño cuando están presentes. Las tarjetas editoriales de Orígenes quedan fuera de esta lectura.

### Paginación y vigencia de las solicitudes

Conservar una grilla sin controles nuevos de paginación. Leer páginas de 50, empezando con `offset: 0`, mediante consultas sucesivas con la misma instantánea de filtros. Avanzar según el tamaño de página, detener la lectura en la primera página corta o tras consultar `offset: 10000`. Si esa última página está llena, informar el número de productos mostrados y que se pueden acotar los filtros. El SDL carece de conteo global. En un catálogo estable la concatenación conserva el orden del servidor. Si cambia entre páginas, deduplicar por ID conservando la primera aparición. La paginación por desplazamiento puede omitir filas durante cambios concurrentes del catálogo, que se resuelven con una nueva consulta.

Asignar una generación al estado de filtros y capturar su valor al empezar la lectura. Invalidar la generación previa en el evento de cambio de filtro, incluso antes de que termine el debounce de 250 ms del buscador. Al resolver cada página comprobar que la generación sigue vigente antes de pedir otra página, actualizar el índice de productos o publicar un mensaje. Acumular la respuesta de forma provisional y actualizar grilla, índice por ID y resumen juntos solo al completar la carga vigente. Así no se pierde una vista válida por un fallo en una página posterior. El selector de variedades gestiona su resultado por separado.

Tomar `ok: false` de C01 como fallo aun con HTTP 200 y datos parciales. Aplicar la misma regla a una forma inesperada de respuesta del catálogo o variedades. Usar el mensaje normalizado por C01 o un texto local genérico. Mostrarlo en un estado separado de la grilla con `textContent`. Cuando ya hay datos, indicar que se conserva el último resultado válido. En la primera carga distinguir el estado de error del catálogo vacío. El siguiente cambio de filtros o un reintento explícito permite recuperar la vista. Un error nunca actualiza el carrito ni el almacenamiento.

### Carrito y representación segura

Mantener `origen.carrito` y los campos `{ id, nombre, precio, cantidad }`. Iniciar el carrito en memoria vacío si la lectura falla, el JSON es inválido o el valor recuperado no es un arreglo. En un arreglo, validar cada línea por separado. Una línea válida es un objeto con estos campos:

- `id` admite una cadena decimal canónica positiva o el entero positivo que guardaba el cliente anterior. Ambos están dentro del rango de `productos.id` de PostgreSQL, hasta 2147483647.
- `nombre` es una cadena con contenido tras quitar los blancos de los extremos para la comprobación. Conservar el texto original.
- `precio` es un número finito. Conservar los precios fraccionarios que pudo guardar el cliente REST.
- `cantidad` es un entero seguro positivo. El límite para enviar el pedido corresponde al contrato de pedidos.

Omitir solo las líneas inválidas y conservar las válidas en su orden, con sus valores originales, aunque el producto esté en otra página o filtro. La restauración no reescribe el almacenamiento. Usar el resultado vigente para buscar el producto de la tarjeta y comparar los IDs como cadenas para reconocer la misma línea con un ID numérico anterior. Si la persona agrega de nuevo ese ID desde una tarjeta, incrementar la cantidad y adoptar el precio unitario y el nombre de esa tarjeta para la línea. Si cambia cantidad o quita, operar sobre el carrito persistido. Una tarjeta sin producto válido no agrega una línea a precio cero.

Multiplicar el unitario presentado por cantidad y sumar los subtotales. Usar el formateo ARS existente. Las líneas persistidas son una estimación local hasta el envío, pueden conservar el precio de la visita anterior y se actualizan al agregar de nuevo desde la tarjeta. La serialización actual del pedido continúa convirtiendo IDs y cantidades para REST. C03 conserva la responsabilidad del envío y su transición a GraphQL.

Reutilizar creación explícita de nodos y `textContent` para etiquetas, nombres, descripciones, texto buscado, datos persistidos y errores. Los valores de origen se asignan como texto y valor de opción. Los IDs se usan como datos, y la UI conserva nombres de atributos y clases definidos en el cliente. No introducir scripts inline ni cambiar CSP, CSRF o los límites GraphQL.

### Estrategia de pruebas y E04

- Vitest para el estado de catálogo y el renderizado, con respuestas simuladas de C01 o `fetch`, promesas controladas, reloj falso para el debounce y almacenamiento simulado. Reutilizar el DOM mínimo de C07 cuando cubra la operación. Verificar desde el enlace de los eventos del menú y del carrito que una respuesta atrasada no escribe en la vista ni en el almacenamiento.
- Resolvers sobre el SDL real para confirmar la descripción propia de café, pastelería y filas con nulo, sin alterar expectativas F02/F03. Una verificación integrada de la página comprueba el módulo externo bajo CSP y las lecturas GraphQL.
- La aceptación completa C02-CA-01 en navegador se incorpora a E04. Usar `tests/e2e/fixtures.ts` de E05 para reset y seed antes de cada caso, el cliente `api` para obtener el precio de referencia y el colector `errores` para consola, CSP y 5xx. Reutilizar `playwright.config.ts`, su Chromium y un worker, y el único `preparacion-global.ts` que usa el lanzador E03. E04 puede continuar el recorrido hasta el envío cuando C03 esté integrado.

## Risks / Trade-offs

- Una descripción alternativa obtenida del origen perdería información de producto. El campo anulable propuesto se revisa con la SPEC y reutiliza información ya pública.
- Las páginas se leen secuencialmente para conservar orden y evitar solicitudes innecesarias cuando cambia el filtro. Un catálogo grande tarda más en completar la grilla. El presupuesto y el límite de desplazamiento se respetan en cada solicitud.
- F03 puede rechazar una fila con precio no representable como entero. C02 informa el error y conserva el último menú y carrito válidos de acuerdo con C01. La UI no introduce un precio de reemplazo.

## Migration Plan

Integrar primero la proyección aditiva y la migración del consumidor público. Mantener los routers REST durante la transición. El cambio conserva la forma del carrito persistido, lo que permite volver al cliente anterior con las líneas guardadas. E04 reutiliza la infraestructura existente para su recorrido de navegador.
