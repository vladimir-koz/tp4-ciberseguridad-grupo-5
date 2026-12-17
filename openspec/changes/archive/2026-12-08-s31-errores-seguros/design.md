# Diseño de S31

## Context

La consigna exige desactivar en producción las sugerencias del esquema. P05, en `01-DECISIONES-TECNICAS.md` del plan, fija tres capas: la opción de Apollo para sugerencias, la exclusión de stack traces y el formateador normalizado de F01. Los CA-01 y CA-02 mantienen la división de la matriz P05 entre respuestas observables y formateo. CA-03 comprueba la configuración de la fábrica y CA-04 cubre regresiones.

| Capa | Estado observado | Cambio previsto |
| --- | --- | --- |
| Construcción en `src/app.ts::crearAplicacion` | Ya configura `includeStacktraceInErrorResponses: false`, `status400ForVariableCoercionErrors: true` y el formateador central. Omite `hideSchemaDetailsFromClientErrors`, cuyo default es `false` en Apollo 4.13.0. | Establecer `hideSchemaDetailsFromClientErrors` según `config.nodeEnv === 'production'`. |
| Validación del documento | La validación de GraphQL puede generar sugerencias y reproducir literales. El formateador reemplaza el mensaje de `GRAPHQL_VALIDATION_FAILED` por el texto público genérico. | En producción también actúa el plugin nativo que Apollo instala con esta opción. |
| Coerción de variables | Apollo 4.13.0 envuelve los errores nativos de coerción sin código propio como `BAD_USER_INPUT`, con error original y sin ruta de ejecución. La fábrica conserva HTTP 400. `formatError` utiliza el mensaje genérico en ese caso. | Verificar la protección con el endpoint real. El plugin nativo actúa durante la validación del documento. La protección de coerción sigue en el formateador. |
| Errores públicos e internos | `src/graphql/seguridad.ts` conserva los mensajes de protocolo predefinidos y los mensajes controlados de productores con códigos permitidos. Proyecta solo `message`, `path`, `locations` y `extensions.code`. `tests/unit/f01-errores.test.ts` verifica F01-CA-05. | Reutilizar el formateador y sus regresiones. |

La revisión de Apollo se basa en los archivos de la versión fijada en el repositorio: `ApolloServer.ts`, `plugin/disableSuggestions/index.ts`, `requestPipeline.ts` e `internalErrorClasses.ts` bajo `@apollo/server/src`. El plugin elimina el sufijo de sugerencia de los errores de validación. El formateador de la aplicación controla todo el mensaje que recibe el cliente.

## Goals / Non-Goals

- Activar la configuración de P05 en producción y fijar por pruebas los límites del mensaje público.
- Preservar los códigos, estados HTTP, estructura GraphQL, propagación de nulos y controles vigentes.
- Mantener el SDL y Codegen vigentes, sin nuevas dependencias. S25 conserva la política de introspección y landing. S26 conserva el límite de alias y los intentos de inicio de sesión.

## Decisions

- Pasar la opción nativa en el constructor real de Apollo, tomando el entorno de la misma configuración que usa Express. Fuera de producción la opción conserva el default desactivado. El formateador y la exclusión de trazas operan en todos los entornos.
- Mantener `formatError` como única frontera de formato público GraphQL. Los mensajes públicos de resolver y controles previos siguen siendo textos controlados por la aplicación. Las respuestas pueden conservar coordenadas y ruta GraphQL cuando existen, sin adjuntar el documento, variables, causas, SQL ni extensiones internas.
- Verificar la opción nativa con una observación de las opciones entregadas por la fábrica al constructor. Si se intercepta el constructor en Vitest, la prueba debe reenviar al Apollo real. Una prueba que únicamente observe la respuesta final no distingue la capa nativa del enmascarado de F01.
- Probar el endpoint de producción mediante `crearAplicacion` y Supertest, con una configuración de prueba aislada que fija `nodeEnv` en `production` y conserva el destino P04 verificado. Evitar que cambiar el modo seleccione credenciales o una base de aplicación. Cerrar Apollo y restaurar los dobles y la configuración entre casos. Los marcadores de la prueba son sintéticos. Usar el SDL real para campo, argumento, enum y coerción de entrada. Los casos inválidos deben observar cero llamadas mediante un espía del resolver o servicio pertinente.
- Conservar el comportamiento del router Express antes de Apollo. Las regresiones existentes de método, origen, JSON, batching y límite de cuerpo comprueban sus propias respuestas. S27 y S28 conservan su punto de rechazo. Los controles de dominio de F02 y F04 mantienen su mensaje público y la regresión de F03 verifica el enmascarado genérico y los nulos ante precios no representables.

| Caso | HTTP y código vigentes | Mensaje público |
| --- | --- | --- |
| Sintaxis GraphQL | 400, `GRAPHQL_PARSE_FAILED` | «El documento GraphQL tiene errores de sintaxis.» |
| Validación de documento, literales o profundidad | 400, `GRAPHQL_VALIDATION_FAILED` | «El documento GraphQL no es válido para el esquema.» |
| Coerción de variables | 400, `BAD_USER_INPUT` | «El dato indicado no es válido.» |
| Paginación o costo antes de ejecutar | 400, `BAD_USER_INPUT` o `TOO_MANY_REQUESTS` respectivamente | Texto público vigente de S28. |
| Rechazo controlado en un resolver | Estado HTTP y código vigentes de la operación. F04 responde 200 cuando el rechazo de dominio ocurre durante la ejecución. | Texto público del productor autorizado. |
| Fallo inesperado | `INTERNAL_SERVER_ERROR`, con estado HTTP y nulabilidad según la fase y el contrato vigente. | «Ocurrió un error interno.» |

## Risks / Trade-offs

- La prueba HTTP podría pasar antes del cambio por el enmascarado de F01. Se registra como regresión cuando ocurra y se comprueba la opción de la fábrica en un caso separado.
- Un test con un Apollo construido a mano podría pasar aun cuando el endpoint omita la opción. La verificación de S31-CA-03 se hace sobre la fábrica real.
- Mantener mensajes genéricos en producción reduce el detalle disponible al cliente. Los códigos, ubicaciones y rutas vigentes permiten identificar la clase y ubicación del error.
