# Tareas de S25

| Criterio | Cobertura prevista |
| --- | --- |
| S25-CA-01 | `tests/resolvers/s25-introspeccion.test.ts` y `tests/integration/s25-introspeccion.test.ts`. Ambos campos en los tres modos, con resolver de dominio observado en el rechazo de producción. |
| S25-CA-02 | `tests/integration/s25-introspeccion.test.ts`. GET y HEAD públicos con Supertest, solicitud directa a la instancia de Apollo y POST válido de control. |
| S25-CA-03 | `tests/integration/s25-introspeccion.test.ts`. Consulta y mutación reales por POST JSON de producción, incluyendo `__typename`. |
| S25-CA-04 | `tests/integration/s25-introspeccion.test.ts` y regresiones S31. Mensaje público, código, extensiones y ausencia de eco. |
| S25-CA-05 | Descubrimiento de ambos archivos en los proyectos de `npm run test:seguridad`. |

## 1. RED

- [x] 1.1 Confirmar revisión de S25 y versiones fijadas de Apollo y GraphQL. Confirmar F01, S27 y S31 integradas. Registrar el SHA, verificar el P04, PostgreSQL 16, rol restringido y puertos antes de las pruebas HTTP. Aislar los modos de la fábrica manteniendo el destino de pruebas.
- [x] 1.2 Escribir S25-CA-01 y S25-CA-04. Probar por separado `__schema` y `__type` en desarrollo, test y producción. Afirmar los rechazos HTTP de producción, cero llamadas al resolver de dominio, ausencia de `data` y el contrato público de los dos errores. Probar consultas dentro de los límites para distinguir el rechazo nativo de introspección de uno de profundidad o costo.
- [x] 1.3 Escribir S25-CA-02. Comprobar el contrato público GET/HEAD con `Accept: text/html` y un espía de paso a Apollo. Verificar además que la misma instancia de producción rechaza la entrega de HTML al pedir la landing directamente. Usar una cabecera de preflight en la comprobación directa para evitar un rechazo previo por CSRF. Afirmar un POST válido como control.
- [x] 1.4 Escribir S25-CA-03. Comprobar `__typename` en una consulta de identidad autenticada y en una mutación de cierre. Verificar que el POST legítimo ejecuta los resolvers y que se conserva el resultado de la sesión.
- [x] 1.5 Ejecutar los dos archivos en sus proyectos y verificar S25-CA-05 con el listado de ambos proyectos de seguridad, seguido de la ejecución filtrada. Registrar los resultados reales por criterio. Los comportamientos de introspección nativa y rechazo de GET/HEAD que ya pasen se documentan como regresiones. Completar RED antes de cambiar `src/app.ts`.

```sh
npm exec -- vitest run --project resolvers --project http \
  tests/resolvers/s25-introspeccion.test.ts tests/integration/s25-introspeccion.test.ts
npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql s25-
npm run test:seguridad -- s25-
```

### Evidencia RED del 8 de diciembre de 2026

Base `d49a6603c7458def8ad4c7654292812bfee1fafa`, rama `feat/s25-implementacion`, Node.js `v24.14.0`, Apollo Server `4.13.0`, GraphQL `16.15.0` y Vitest `4.1.12`. Se comprobaron los puertos con `ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434`. El P04 de `.env.test` en `127.0.0.1:5434` confirmó PostgreSQL 16.15, base `origen_test`, marca `cafeteria-origen:testing`, rol restringido `origen_test_app` con lectura sobre `mesas`, diez mesas habilitadas y fixture `199/99` deshabilitada. Se reutilizó ese P04 sin aplicar migraciones ni iniciar un PostgreSQL nuevo.

Para las instancias por modo, la aplicación y Apollo usaron el mismo entorno y conservaron la conexión P04. Se ejecutaron los tres comandos de RED. Las invocaciones de Vitest que ejecutan pruebas usaron el prefijo `env -u TEST_DATABASE_URL` para seleccionar `.env.test`. La primera batería agregó `--reporter=verbose`. Tanto esa batería como la de seguridad filtrada dieron **1 fallo RED y 10 regresiones aprobadas de 11 casos**, código `1`.

| Criterio | Resultado observado |
| --- | --- |
| S25-CA-01 | **7 regresiones aprobadas**, dos compartidas con CA-04. En el Apollo real y en el POST JSON, `__schema` y `__type` devolvieron datos en desarrollo y test. En producción devolvieron HTTP 400 con `GRAPHQL_VALIDATION_FAILED`, sin `data` ni llamadas al resolver de dominio observado. La introspección productiva ya queda deshabilitada por el default de Apollo. |
| S25-CA-02 | **1 RED y 2 regresiones aprobadas.** En el Apollo real de producción, el GET directo con `Accept: text/html` y preflight devolvió `Content-Type: text/html` y cuerpo HTML. La fábrica todavía usa la landing de producción por defecto. En cambio, GET y HEAD públicos devolvieron HTTP 405 y `Allow: POST`, sin invocar Apollo. GET conservó el cuerpo de F01 y HEAD quedó sin cuerpo. El POST válido se verificó en CA-03. |
| S25-CA-03 | **1 regresión aprobada.** La consulta de identidad y el logout por POST devolvieron HTTP 200 y los datos esperados, incluidos los tipos raíz `Query` y `Mutation` y el tipo anidado `Usuario`. Reenviar la cookie de fixture después de logout dio `yo: null`. |
| S25-CA-04 | **2 regresiones aprobadas**, compartidas con CA-01. Ambos errores de introspección conservaron el código y mensaje público de F01/S31, con `extensions.code` como única extensión. No hubo eco del documento ni del valor sintético, sugerencias o trazas. |
| S25-CA-05 | **Descubrimiento verificado.** Vitest listó `tests/integration/s25-introspeccion.test.ts` en `seguridad` y `tests/resolvers/s25-introspeccion.test.ts` en `seguridad-graphql`. `npm run test:seguridad -- s25-` ejecutó los dos archivos con el mismo resultado RED. |

Las regresiones existentes aprobaron **36 de 36** en 6 archivos, con código `0`:

```sh
env -u TEST_DATABASE_URL npm exec -- vitest run --project unitarios --project resolvers --project http \
  tests/integration/f01-endpoint.test.ts tests/unit/s27-profundidad.test.ts \
  tests/resolvers/s27-profundidad.test.ts tests/integration/s27-profundidad.test.ts \
  tests/integration/s28-costo.test.ts tests/unit/s31-errores.test.ts \
  tests/integration/s31-errores-seguros.test.ts
```

Pasaron `npm run typecheck`, `openspec validate --all --strict` y `git diff --check`. Los cambios se limitan a los dos archivos de pruebas nuevos y este registro.

## 2. GREEN

- [x] 2.1 Configurar la opción nativa `introspection` y el plugin `ApolloServerPluginLandingPageDisabled()` de producción en la fábrica. Preservar la configuración de transporte, los límites y el formateador único. Reejecutar las pruebas RED con sus expectativas originales.
- [x] 2.2 Registrar los resultados de S25-CA-01 a S25-CA-05. Confirmar que la disponibilidad de `__typename` y de consultas y mutaciones legítimas se verificó con el SDL real.

### Evidencia GREEN del 8 de diciembre de 2026

Base RED `e594297c3f77bf300d002afe61e4cb744fdcb890`, rama `feat/s25-implementacion`. Se verificaron los puertos con `ss -ltn` y la disponibilidad del P04 con `pg_isready -h 127.0.0.1 -p 5434`. Se reutilizó el P04 de `.env.test` con PostgreSQL 16.15, base `origen_test`, marca `cafeteria-origen:testing`, rol restringido `origen_test_app`, diez mesas habilitadas y fixture `199/99` deshabilitada. El rol conserva solo lectura sobre `mesas`. Las suites con base se ejecutaron con `env -u TEST_DATABASE_URL` para seleccionar el destino verificado.

La fábrica de `src/app.ts` configura `introspection` según `config.nodeEnv` e instala `ApolloServerPluginLandingPageDisabled()` únicamente en producción. La modificación productiva se limita a ese archivo. Se mantuvieron el plugin de costo, las reglas de validación, el formateador y el router vigente.

La batería RED se ejecutó con `--reporter=verbose` y también con `npm run test:seguridad -- s25-`. Ambas terminaron con código `0` y **11 de 11 casos aprobados**, sin cambios en las pruebas.

| Criterio | Resultado observado |
| --- | --- |
| S25-CA-01 | **7 aprobadas**, dos compartidas con CA-04. `__schema` y `__type` devolvieron datos en desarrollo y test. En producción, el POST devolvió HTTP 400 con `GRAPHQL_VALIDATION_FAILED`, sin `data` ni ejecución del resolver de dominio. |
| S25-CA-02 | **3 aprobadas.** El GET directo al Apollo real en producción no devolvió HTML. GET y HEAD públicos conservaron HTTP 405 y `Allow: POST`, sin invocar Apollo. El POST válido quedó cubierto por CA-03. |
| S25-CA-03 | **1 aprobada.** En producción, la consulta autenticada y el logout devolvieron HTTP 200. `__typename` identificó `Query`, `Usuario` y `Mutation`. El identificador anterior dejó de autenticar al cerrar sesión. |
| S25-CA-04 | **2 aprobadas**, compartidas con CA-01. Los rechazos conservaron el mensaje público y solo `extensions.code`, sin eco del documento ni del valor sintético, sugerencias o trazas. |
| S25-CA-05 | Vitest descubrió el archivo HTTP en `seguridad` y el de resolvers en `seguridad-graphql`. La corrida filtrada ejecutó y aprobó ambos archivos. |

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar descubrimiento de S25, regresiones de transporte F01 y S31, y casos de introspección en test de S27/S28. Registrar resultados y fallos reales.
- [x] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Confirmar que no cambiaron el SDL, Codegen, las dependencias ni las especificaciones de Conrado.


### Resultados integrados

Todos los comandos de verificación finalizaron con código `0`.

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Pasó. |
| `npm test` | 241 aprobadas en 41 archivos. |
| `npm run test:seguridad` | 164 aprobadas en 25 archivos, incluidos los 11 casos de S25. |
| Selección de regresiones F01, S27, S28 y S31 registrada en RED | 36 de 36 aprobadas en 6 archivos. Conserva el transporte, los casos de introspección en test y los errores públicos. |
| `npm run check:security` | 37 de 37 controles críticos aprobados. Permanecen los avisos previos `AUTH-13` y `CFG-05`. |
| `openspec validate --all --strict` | 13 elementos válidos. |
| `git diff --check` | Pasó. |

El diff conserva las pruebas RED, el SDL, Codegen, los tipos generados, las dependencias y las especificaciones previas y activas de Conrado.
