# Diseño S29 — Límite de batching HTTP en GraphQL

## Context

La base de revisión es `959a603`. S27 está consolidado en `openspec/specs/limites-consultas-graphql/spec.md` y S28 está integrado en código, con su delta todavía activo en `openspec/changes/s28-costo-paginacion/`. La [propuesta](proposal.md) describe el alcance de S29.

F01 monta el router GraphQL después de Helmet y antes de los parsers generales de Express. El router verifica método, origen y tipo de medio, parsea el JSON con límite de 1 MiB y exige un `query` de texto no vacío. Un arreglo de nivel superior carece de ese campo y queda rechazado en la comprobación de cuerpo antes de `expressMiddleware`. La fábrica configura explícitamente `allowBatchedHttpRequests: false` y `csrfPrevention: true`.

## Goals / Non-Goals

**Objetivo.** Verificar el rechazo temprano en la fábrica real y asegurar la selección de una única operación en una petición válida.

**Alcance.** El cambio entrega un delta de transporte y cobertura HTTP. El SDL versionado se usa tal cual para esta prueba, con `Query.yo: Usuario` como campo de lectura. Los límites de alias e intentos, el tamaño de cuerpo de S32 y la agrupación de lecturas de DataLoader en F10 pertenecen a sus cambios respectivos.

## Decisions

### Reutilizar las dos protecciones de F01

La consigna permite deshabilitar batching o limitar su cantidad. La hoja de ruta del proyecto fija la primera opción. La comprobación de cuerpo de Express conserva el contrato público de F01 y corta la petición antes de construir el contexto. La opción explícita de Apollo también desactiva batching en el servidor. La lectura del código muestra ambas protecciones. La evidencia de ejecución se registrará al incorporar la prueba.

| Condición | Resultado de transporte |
| --- | --- |
| Método distinto de POST | HTTP 405 y `Allow: POST` |
| Origen explícito ajeno o `null` | HTTP 403, sin permisos CORS para ese origen |
| Tipo de medio ausente o distinto de JSON | HTTP 415 |
| Cuerpo superior al límite vigente | HTTP 413 |
| Arreglo JSON que pasó las comprobaciones anteriores | HTTP 400 con `{"error":"Solicitud JSON inválida."}` |

Ese HTTP 400 es un error de transporte y mantiene el cuerpo de F01. Los errores de documentos admitidos siguen su propio contrato. S27 valida la profundidad máxima de 6 niveles sobre el documento completo, incluidas las operaciones que este declare. S28 evalúa la operación seleccionada y su paginación antes de ejecutar, con presupuesto de 5.000, `limit` de 1 a 50 (20 por defecto) y `offset` de 0 a 10.000 (0 por defecto). En sus rechazos siguen aplicando `GRAPHQL_VALIDATION_FAILED`, `TOO_MANY_REQUESTS` o `BAD_USER_INPUT`, según corresponda. Se conservan el orden de los guardas de F01, la sesión, la política del mismo origen, Helmet y CSRF.

### Prueba de integración con la fábrica real

Usar Vitest y Supertest sobre `crearAplicacion()` y cerrar la fábrica al terminar. La prueba del arreglo observará las llamadas a `ApolloServer.prototype.executeHTTPGraphQLRequest` con un espía que conserva la implementación. Cero llamadas demuestra que el cuerpo quedó en la frontera de Express, antes del contexto, de S27/S28 y de los resolvers. La prueba con un cuerpo objeto debe mostrar una llamada a Apollo y un solo resultado. El control positivo hace observable que el espía mide la instancia realmente usada. Restaurar el espía y reutilizar la configuración P04 de la suite HTTP, con su base dedicada verificada. Los casos son anónimos y pueden ejecutarse con el SDL actual y sin sembrar datos.

Ubicar el archivo futuro en `tests/integration/s29-batching.test.ts`. El patrón ya lo incluye en el proyecto `http` de `npm test` y en `seguridad` de `npm run test:seguridad`. Usar los casos existentes de F01, S27, S28 y TP4 como regresión transversal.

## Risks / Trade-offs

- Una prueba que solo compruebe HTTP 400 podría pasar ante un rechazo de Apollo o de otra etapa. Afirmar el objeto exacto de F01, un POST válido del mismo origen y cero llamadas a Apollo para los arreglos reduce esa ambigüedad.
- Un documento con varias definiciones sigue sujeto a S27 y S28. Para probar la selección, usar dos operaciones de lectura someras con claves de respuesta distintas. La batería existente verifica por separado los límites de S27 y S28.
- Una regresión que pase desde su primera ejecución se registra con su resultado real. Si se detecta un incumplimiento, guardar el fallo reproducible antes de corregirlo y mantener la expectativa aprobada.
