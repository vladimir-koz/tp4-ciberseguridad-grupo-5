# Diseño de S25

## Context

La consigna, control 25, pide cerrar la introspección y la interfaz de exploración en producción. P05 fija `introspection: false` y `ApolloServerPluginLandingPageDisabled()` para ese entorno. F01 expone GraphQL únicamente mediante POST JSON. S27 limita la profundidad de documentos válidos y usa introspección habilitada en test para verificar sus límites. S31 conserva errores públicos sin sugerencias ni trazas.

Apollo Server está fijado e instalado en la versión 4.13.0. En `ApolloServer.ts`, el constructor resuelve el modo con su opción `nodeEnv`, luego `process.env.NODE_ENV` y finalmente una cadena vacía. El default de `introspection` es verdadero salvo en `production`. En `src/app.ts` la fábrica hoy omite `introspection` y `nodeEnv` de Apollo. La aplicación deriva su propio modo en `src/config.ts` a partir de `NODE_ENV`, con `development` como fallback. La fábrica ya usa ese modo para S31.

Se corroboraron los defaults con la biblioteca instalada, en memoria y sin arrancar el servidor HTTP de la aplicación:

| Opción de entorno en Apollo | `__schema` y `__type` | `__typename` | GET directo a Apollo con `Accept: text/html` |
| --- | --- | --- | --- |
| `development` por defecto | Devuelven datos | Devuelve datos | 200 con HTML |
| `test` por defecto | Devuelven datos | Devuelve datos | 200 con HTML |
| `production` por defecto | `GRAPHQL_VALIDATION_FAILED` | Devuelve datos | 200 con HTML de la landing de producción |
| `production` con plugin de desactivación | `GRAPHQL_VALIDATION_FAILED` | Devuelve datos | Respuesta sin HTML |

Apollo instala la landing local o de producción por defecto si no recibe el plugin que la desactiva. En el endpoint real, `src/graphql/http.ts` rechaza GET y HEAD antes de llegar a Apollo, aun cuando la instancia conserve su landing predeterminada.

## Goals / Non-Goals

- Alinear la introspección y la landing de producción con el entorno configurado de la aplicación.
- Conservar `__typename`, los controles de F01 y S27, los errores públicos de S31 y las operaciones legítimas.
- Mantener el SDL, Codegen, el router, las dependencias y las especificaciones de los demás cambios. La landing permanece inaccesible por GET en el router público también fuera de producción, por el contrato de F01.

## Decisions

### Configuración nativa

En `crearAplicacion`, configurar `introspection: config.nodeEnv !== 'production'`. La opción nativa incorpora la regla de Apollo que rechaza `__schema` y `__type` durante validación y deja disponible `__typename`. Reutilizar esa regla. Mantener las reglas de profundidad y selecciones recursivas, el plugin de costo y los otros controles de operación vigentes.

Añadir `ApolloServerPluginLandingPageDisabled()` a la lista de plugins solamente en producción. La exportación pública en la versión instalada es `@apollo/server/plugin/disabled`. Mantener los plugins instalados de la aplicación y conservar `hideSchemaDetailsFromClientErrors`, `includeStacktraceInErrorResponses` y `formatError` según S31.

### Pruebas de fábrica y transporte

- Construir la aplicación real en desarrollo, test y producción, aislando configuración y ciclo de vida de Apollo. En Vitest, mantener el destino P04 verificado al cambiar el modo. Usar configuraciones coherentes de aplicación y Apollo para medir el comportamiento inicial, sin inducir discrepancias entre entornos.
- Para ambos campos de introspección usar documentos con nombre y dentro del límite S27 en los tres entornos. En producción incluir un campo de dominio observado en la misma operación para confirmar que el error ocurre antes de todo resolver. El rechazo HTTP conserva `GRAPHQL_VALIDATION_FAILED` y el mensaje genérico en castellano del formateador vigente. No inspeccionar mensajes internos como contrato público.
- Comprobar la landing directamente sobre el Apollo devuelto por la fábrica, con `executeHTTPGraphQLRequest`, un GET con `Accept: text/html` y una cabecera de preflight admitida por Apollo. Afirmar ausencia de HTML en la respuesta directa de producción. Esa respuesta interna no fija el estado HTTP público. Por Supertest verificar GET y HEAD públicos con HTTP 405 y `Allow: POST`, y observar que no invocan Apollo.
- Ejecutar por Supertest una consulta de identidad que seleccione `__typename` en la raíz y en `yo` con sesión de prueba, y un `logout` que seleccione `__typename` en la raíz de mutación. Afirmar el resultado esperado y que la consulta posterior ya no reconoce la sesión borrada. Reutilizar los contratos F01 y F08.
- Los archivos `tests/resolvers/s25-introspeccion.test.ts` y `tests/integration/s25-introspeccion.test.ts` coinciden con los globs S25–S29 de `seguridad-graphql` y `seguridad` respectivamente. Verificar el descubrimiento cuando existan y reejecutar las regresiones S27 y S31.

## Risks / Trade-offs

- La introspección productiva y el rechazo público de GET/HEAD pueden pasar desde la primera corrida por el default y por F01 respectivamente. Se registran como regresiones si pasan. La llamada directa a la instancia de Apollo permite observar el efecto de la landing sin cambiar las rutas públicas.
- La introspección de desarrollo y pruebas sigue sujeta a profundidad y costo. Las pruebas existentes de S27 y S28 cubren operaciones que llegan a sus límites mediante introspección en test.
