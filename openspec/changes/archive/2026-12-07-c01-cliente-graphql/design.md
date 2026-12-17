# Diseño C01 — Cliente común GraphQL

## Context

Base revisada `227d260` en `spec/c01`. `app.js` y `admin.js` son scripts clásicos, encapsulados en funciones autoejecutables. Cada uno hace `fetch` contra `/api`, mantiene su propio token CSRF y devuelve `{ ok, status, data }`. El sitio conserva carrito y filtros. El panel conserva la identidad y el catálogo local. Ambos usan `textContent` o nodos de texto para mostrar mensajes. `index.html` y `admin.html` cargan scripts externos desde `/js/`.

Express sirve `src/public` y Helmet permite scripts y conexiones del mismo origen. F01 admite POST JSON del mismo origen, aplica la protección CSRF de Apollo y devuelve errores de transporte como `{ error }`. S27 y S28 pueden devolver errores GraphQL con HTTP 400. S29 exige un objeto con una sola operación seleccionada y S32 devuelve HTTP 413 con un mensaje público al superar 102400 bytes.

## Goals / Non-Goals

- Dar a C02–C07 una interfaz de navegador común, sin duplicar transporte, validación del sobre ni clasificación de fallos en cada pantalla.
- Conservar el SDL, la CSP, el servidor y los clientes REST actuales. Catálogo, carrito, alta y seguimiento de pedidos, sesión, reseñas, panel, carga de imágenes y barra se integran en sus cambios correspondientes.

## Decisions

### Módulo e interfaz pública

`src/public/js/graphql.js` será un ESM nativo con la exportación nombrada `consultar`. Cada consumidor migrado podrá importarla desde `/js/graphql.js` usando un script externo `type="module"` del mismo origen. C01 incorpora el módulo sin cambiar las etiquetas de `index.html` ni de `admin.html`. El módulo no necesita inicialización, variables de aplicación, DOM, almacenamiento ni paquetes adicionales. El SDL de GraphQL sigue siendo el del servidor.

Contrato de ida y vuelta, expresado como tipos de referencia. Son una descripción de la interfaz JavaScript, sin agregar un artefacto TypeScript a producción.

```ts
type Operacion = Readonly<{ operationName: string; query: string }>;

type ValorJSON = null | boolean | number | string | ValorJSON[] | ObjetoJSON;
type ObjetoJSON = { [clave: string]: ValorJSON };

type ErrorConsulta = {
  tipo: 'graphql' | 'http' | 'respuesta_invalida' | 'red' | 'solicitud_invalida';
  codigo: string;
  mensaje: string;
  ruta: (string | number)[] | null;
};

type ResultadoConsulta =
  | { ok: true; status: number; data: ObjetoJSON; errores: [] }
  | { ok: false; status: number | null; data: ObjetoJSON | null; errores: ErrorConsulta[] };

declare function consultar(
  operacion: Operacion,
  variables?: ObjetoJSON,
): Promise<ResultadoConsulta>;
```

Cuando `ok` es falso, `errores` contiene al menos un elemento. `status` es el HTTP real cuando hubo respuesta y `null` cuando el fallo fue local o `fetch` rechazó antes de entregar una respuesta. `data` contiene el objeto devuelto en un sobre GraphQL válido, incluidos datos parciales con errores. Sin objeto utilizable, devuelve `null`. Un campo legítimamente nulo, como `{ yo: null }`, se conserva dentro de `data`.

### Envío

El consumidor declara su documento nombrado como constante y entrega los valores de usuario en el segundo argumento. El módulo comprueba que el descriptor sea un objeto con un `operationName` de sintaxis GraphQL válida y un `query` de texto no blanco. Mantiene intacto el documento y deja al servidor validar su sintaxis, SDL y la correspondencia entre nombre y operación. Las variables son un objeto JSON o se omiten para enviar `{}`. Arreglos y `null` en la raíz de variables, y fallos de serialización como ciclos o `BigInt`, devuelven `SOLICITUD_INVALIDA` antes de enviar. La validación de los valores de dominio queda en el servidor.

Una llamada válida serializa una sola vez `{ operationName, query, variables }` y usa `fetch('/graphql', ...)` con `method: 'POST'`, `credentials: 'same-origin'`, `redirect: 'error'`, `Content-Type: application/json` y `Accept: application/json, application/graphql-response+json`. El rechazo de redirecciones mantiene el envío en la entrada prevista. La cookie se gestiona en el navegador y la petición JSON usa la protección CSRF de GraphQL ya activa. El flujo de token de las escrituras REST sigue en los clientes existentes.

### Decisión sobre cada respuesta

1. Un rechazo de `fetch` resuelve con `tipo: 'red'`, código `ERROR_RED`, `status: null` y «No se pudo conectar con el servidor.».
2. Si el tipo de medio, sin parámetros, es `application/json` o `application/graphql-response+json`, intentar leerlo una sola vez como JSON. Un sobre válido es un objeto, con `data` como objeto cuando no hay errores. Si hay `errors`, debe ser un arreglo no vacío con un `message` de texto no blanco en cada entrada. En ese caso se admite `data` como objeto, `null` o ausente.
3. Un sobre válido con `errors` produce `tipo: 'graphql'` y `ok: false` con cualquier estado HTTP. Conservar los datos parciales cuando existan, el orden de los errores y las rutas válidas. Una ruta válida contiene cadenas o índices enteros no negativos. Una ruta ausente o inválida se entrega como `null`.
4. Un HTTP exitoso con un sobre válido de datos produce `ok: true` y `errores: []`. Un HTTP exitoso con un cuerpo ausente, ilegible, de tipo incorrecto o de forma inválida produce `tipo: 'respuesta_invalida'` y `RESPUESTA_INVALIDA` con el estado real. Esto incluye `data: null` sin errores, arreglos en la raíz y un `errors` vacío o mal formado.
5. Cualquier HTTP no exitoso sin errores GraphQL válidos produce `tipo: 'http'`, código `HTTP_ERROR` y el estado real. Aplica también a HTML, respuestas vacías o JSON mal formado en estos estados. Los fallos locales, de red, HTTP o de formato llevan `data: null` y un único error con `ruta: null`.

El normalizador usa los mensajes públicos de F01 para `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` y `TOO_MANY_REQUESTS`. Conserva la cadena pública para mostrarla como texto. Retiene los códigos de protocolo `GRAPHQL_PARSE_FAILED`, `GRAPHQL_VALIDATION_FAILED`, `BAD_REQUEST`, `OPERATION_RESOLUTION_FAILURE`, `PERSISTED_QUERY_NOT_FOUND` y `PERSISTED_QUERY_NOT_SUPPORTED`, con sus mensajes fijos de F01. `INTERNAL_SERVER_ERROR` se entrega con «Ocurrió un error interno.». Un código ausente o desconocido se normaliza a `GRAPHQL_ERROR` con «No se pudo completar la operación.». Se copian únicamente los cuatro campos de `ErrorConsulta`, sin propagar `locations`, el objeto `extensions`, SQL o trazas.

| Caso | Mensaje fijo |
| --- | --- |
| Descriptor o variables inválidas | «La solicitud GraphQL no es válida.» |
| Respuesta inválida con HTTP exitoso | «La respuesta del servidor no es válida.» |
| HTTP 400 sin sobre GraphQL válido | «Solicitud JSON inválida.» |
| HTTP 403 sin sobre GraphQL válido | «Origen no permitido.» |
| HTTP 405 sin sobre GraphQL válido | «Método no permitido.» |
| HTTP 413 sin sobre GraphQL válido | «La solicitud supera el límite de tamaño.» |
| HTTP 415 sin sobre GraphQL válido | «Se requiere application/json.» |
| Otro HTTP no exitoso sin sobre GraphQL válido | «No se pudo completar la solicitud.» |

Los mensajes de HTTP se eligen por estado. El cuerpo crudo del servidor y las excepciones de red o decodificación quedan fuera del resultado. Los consumidores asignan el mensaje visible a `textContent` y no realizan interpretación de HTML.

### Uso por las pantallas

- C02 y C03 pueden conservar listado, filtros o carrito si `ok` es falso. El alta confirmada podrá reemplazar el estado únicamente según su propio resultado de dominio.
- C04 y C05 pueden distinguir `UNAUTHENTICATED`, `FORBIDDEN` y errores de entrada sin inferirlos solo del HTTP. C05 conserva los datos que no hayan fallado por campo y mantiene su flujo REST de subida independiente.
- C06 puede distinguir un pedido inexistente por `NOT_FOUND`. C07 puede conservar la cola anterior ante un refresco fallido y decidir cuándo aplicar datos parciales. El temporizador, la concurrencia de refrescos y las acciones de barra quedan fuera del módulo.

La llamada resuelve los fallos previstos con información suficiente para esas decisiones. El módulo no reintenta mutaciones, no confirma cambios de pantalla y no conserva estado entre llamadas. La elección de qué datos parciales usar depende del consumidor.

## Risks / Trade-offs

- Evaluar solo `response.ok` ocultaría fallos GraphQL con HTTP 200. Se valida primero el sobre reconocible y se conserva el código GraphQL incluso en los 400 de S27 y S28.
- Un error parcial puede contener datos válidos. `ok: false` permite evitar reemplazos automáticos sin descartar el objeto que la pantalla decida aprovechar.
- El navegador importa un ESM desde un archivo `.js` servido como estático. Los unitarios usan la transformación de Vitest y una importación tipada de prueba con `vi.importActual`. Se conserva la configuración TypeScript y el patrón `tests/unit/**/*.test.ts`.

## Migration Plan

C01 agrega el transporte sin conectarlo a pantallas. C02–C07 incorporan importaciones externas del mismo origen y migran sus operaciones por separado. En C01 los scripts REST siguen siendo los que cargan el sitio y el panel.
