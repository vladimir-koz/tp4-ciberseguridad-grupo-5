# Tareas de S26

| Criterio | Cobertura prevista |
| --- | --- |
| S26-CA-01 | `tests/unit/s26-alias.test.ts`. Bordes cinco y seis, fragments, niveles anidados, reutilización, directivas, alias de `__typename` y operación seleccionada. |
| S26-CA-02 | `tests/unit/s26-intentos-login.test.ts`. Fallos, éxitos, independencia por IP, expiración y limpieza de entradas inactivas con reloj y programador controlados. |
| S26-CA-03 | `tests/resolvers/s26-alias.test.ts` y `tests/integration/s26-alias.test.ts`. Instancias con la configuración real y espías. Verificar HTTP, error público y ausencia de resolvers y reservas. |
| S26-CA-04 | `tests/unit/s26-intentos-login.test.ts`. Barreras para reservas concurrentes, excepción, finalización tardía y liquidación única. |
| S26-CA-05 | `tests/integration/s26-intentos-login.test.ts`. Ruta REST real y Apollo de pruebas con la misma instancia de cuota. Alternancia, bloqueos y ejecución serial observada con variantes sintéticas anulable y no anulable. |
| S26-CA-06 | `tests/integration/s26-intentos-login.test.ts`. Contrato REST, cabeceras estándar de límite, `Retry-After` solo en 429 y regresiones vigentes de autenticación y fuerza bruta. |
| S26-CA-07 | `tests/integration/s26-alias.test.ts` y suites vigentes de F01, S27, S28, S29, S31 y S32. |

## 1. RED

- [x] 1.1 Anotar el SHA inicial. Usar las decisiones ratificadas de límite y rechazo y el alcance de `req.ip` para el despliegue directo. Verificar P04, PostgreSQL 16, el rol restringido y los puertos antes de las pruebas HTTP.
- [x] 1.2 Escribir CA-01 y CA-03. Cubrir fragments nombrados e inline, expansión repetida bajo selecciones distintas, directivas, anidación y documentos con varias operaciones. En el esquema controlado demostrar cero llamadas de resolvers, reservas y autenticador al rechazar. En la fábrica real probar el HTTP, el código y el mensaje con el SDL vigente. Afirmar el resultado válido de CA-07 y conservar los casos existentes de transporte.
- [x] 1.3 Escribir CA-02 y CA-04 con reloj, programador y promesas controladas. Afirmar el borde de quince minutos, el quinto fallo, la liberación por éxito, la independencia por IP y la última plaza concurrente. Verificar limpieza de IP inactiva sin otra solicitud, cancelación del programador al cerrar, conservación de pendientes al vencer y finalizaciones tardías sin dobles efectos.
- [x] 1.4 Escribir CA-05 y CA-06 con el login REST real y un esquema de prueba que invoque el adaptador GraphQL compartido. Observar reservas y autenticaciones en ambas direcciones de alternancia. Ejercitar la variante sintética anulable y la propagación de nulos en la no anulable, con cero reservas para los campos posteriores que GraphQL no ejecutó. Verificar los cuatro estados REST, las cabeceras `RateLimit-*`, los segundos de reinicio, `Retry-After` solo en el bloqueo, sesión y rechazos anteriores al login.
- [x] 1.5 Ejecutar los casos nuevos y los de REST ya existentes sobre el mismo SHA antes de modificar producción. Registrar comandos, resultados y causa real por criterio. Clasificar lo que ya pasa como regresión. Cerrar RED antes de iniciar GREEN.

```sh
npm exec -- vitest run --project unitarios --project resolvers --project http \
  tests/unit/s26-alias.test.ts tests/unit/s26-intentos-login.test.ts \
  tests/resolvers/s26-alias.test.ts tests/integration/s26-alias.test.ts \
  tests/integration/s26-intentos-login.test.ts tests/auth.test.ts
npm exec -- vitest run --project seguridad \
  tests/seguridad-fuerza-bruta.test.ts tests/seguridad-login.test.ts
```

### Evidencia RED del 8 de diciembre de 2026

Base `ab3955aa4376e56abe730f867570071bc1a05326`, rama `feat/s26-implementacion`, Node.js `v24.14.0` y Vitest `4.1.12`. Se comprobaron los puertos con `ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434`. El destino de `.env.test` en `127.0.0.1:5434` es PostgreSQL `16.15`, base `origen_test`, marca `cafeteria-origen:testing` y rol restringido `origen_test_app`. Las consultas de lectura verificaron diez mesas habilitadas, la fixture `199/99` deshabilitada y acceso de solo lectura del rol sobre `mesas`. Las suites reutilizaron ese P04. No se aplicaron migraciones ni se iniciaron otros servicios.

Se ejecutaron los dos comandos de la sección RED con el prefijo `env -u TEST_DATABASE_URL` para seleccionar `.env.test`. En el primero se agregó `--reporter=verbose`. Resultado final: **15 fallos RED y 10 aprobadas en 25 casos**, código de salida `1`. Las 10 aprobadas incluyen cuatro casos nuevos de S26 y los seis casos existentes de `tests/auth.test.ts`. La batería de fuerza bruta y login REST aprobó **5 de 5**, código `0`. En la primera corrida la prueba nueva de REST esperaba otra política SameSite. Se ajustó esa expectativa a `SameSite=Lax`, confirmada en el middleware vigente, y se repitió la batería. Las pruebas anteriores se conservaron.

| Criterio | Resultado observado |
| --- | --- |
| S26-CA-01 | **4 RED.** Falta `contarAlias` en el módulo de seguridad. Quedaron escritos los casos de cero, cinco y seis, con selección de operación, fragments inline, directiva y fragmento reutilizado. **Regresión compartida con CA-07:** la operación de cinco alias seleccionada recibió 200 cuando el mismo documento contenía otra de seis. |
| S26-CA-02 | **2 RED.** Falta el servicio compartido. Los casos de ventana, éxitos, independencia por IP y limpieza automática quedan pendientes de ejecutarse sobre el limitador. |
| S26-CA-03 | **2 RED observables.** La fábrica real devolvió HTTP 200 y ejecutó las dos selecciones de `yo` de la operación de seis alias. El esquema controlado con el plugin actual ejecutó seis resolvers, seis dobles de reserva y seis llamadas al autenticador de prueba. Ambos carecieron del rechazo público esperado. |
| S26-CA-04 | **4 RED.** Falta el servicio compartido sobre el que se prueban la última plaza concurrente, las excepciones y las finalizaciones tardías de éxito y fallo. |
| S26-CA-05 | **3 RED.** Falta `ejecutarIntentoLoginGraphQL`; todavía no se pudo observar un contador compartido entre ambos transportes. **1 regresión aprobada:** el esquema controlado no anulable devolvió `data: null` y ejecutó únicamente el primer campo, con una llamada al adaptador simulado y una al autenticador de prueba. |
| S26-CA-06 | **1 regresión nueva aprobada.** El login REST conservó estados 400, 401, 200 y 429, mensajes públicos, sesión, cabeceras estándar de límite y `Retry-After` solo al bloquear. El rechazo de origen se resolvió antes del login y un intento bloqueado no llamó a autenticación. |
| S26-CA-07 | **2 casos nuevos aprobados**, uno compartido con CA-01. La selección de casos previos aprobó **88 de 88** en 13 archivos y conservó F01, S27, S28, S29, S31 y S32. |

Los unitarios RED enlazan el contador propuesto en `src/graphql/seguridad.ts` y una fábrica del servicio compartido en `src/services/limite-intentos-login.ts` con reloj y cierre controlables. La observación de la cantidad de entradas permite afirmar limpieza sin volver a solicitar por la IP vencida. El adaptador de prueba que demuestra la propagación de nulos se distingue de los tres casos que requieren el adaptador real y la misma instancia que REST.

```sh
npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql s26-
env -u TEST_DATABASE_URL npm run test:seguridad -- s26-
env -u TEST_DATABASE_URL npm exec -- vitest run --project unitarios --project resolvers --project http \
  tests/unit/f01-errores.test.ts tests/integration/f01-endpoint.test.ts \
  tests/unit/s27-profundidad.test.ts tests/resolvers/s27-profundidad.test.ts tests/integration/s27-profundidad.test.ts \
  tests/unit/s28-costo.test.ts tests/unit/s28-paginacion.test.ts tests/resolvers/s28-costo.test.ts \
  tests/integration/s28-costo.test.ts tests/integration/s29-batching.test.ts \
  tests/unit/s31-errores-seguros.test.ts tests/integration/s31-errores-seguros.test.ts \
  tests/integration/s32-tamano-peticion.test.ts
```

Vitest descubrió los **cinco archivos** de S26, dos en `seguridad` y tres en `seguridad-graphql`. El comando de seguridad filtrado a S26 ejecutó los 19 casos nuevos con **15 RED y 4 aprobados**, código `1`. Pasaron `npm run typecheck`, `openspec validate --all --strict` y `git diff --check`.

## 2. GREEN

- [x] 2.1 Integrar la medición acotada en la fase de operación seleccionada. Mantener S27, la ruta de coerción, la paginación y el costo de S28, y el formateador de S31. Verificar CA-01, CA-03 y CA-07.
- [x] 2.2 Implementar la instancia compartida por proceso, el reloj controlable, las reservas por IP y la limpieza automática sin retener recursos que impidan el cierre. Adaptar el login REST y proveer el adaptador GraphQL para F08. Preservar credenciales, respuestas públicas, cabeceras, sesiones y CSRF. Verificar CA-02, CA-04, CA-05 y CA-06.
- [x] 2.3 Reejecutar los comandos RED con las mismas expectativas y registrar resultados por criterio. Confirmar que el SDL de producción conserva sus operaciones y que el único resolver sintético permanece en el banco de pruebas.

## 3. Verificación integrada

- [x] 3.1 Verificar que el listado de Vitest para los proyectos de `npm run test:seguridad` incluye los cinco archivos nuevos de S26, dos en `seguridad` y tres en `seguridad-graphql`. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar la ejecución de S26 y las regresiones F01, S27–S29, S31, S32 y de login REST. Registrar resultados y fallos observados.
- [x] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Documentar para F08 el adaptador, la política por IP, el código de bloqueo y el límite de lo verificado con el esquema controlado.

```sh
npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql s26-
```

### Evidencia GREEN y verificación integrada del 8 de diciembre de 2026

Base RED `7c7f8c73b5b1417b21dbd8c31fadebb766bc26b9`, rama `feat/s26-implementacion`. Se reutilizó el P04 de `.env.test` en `127.0.0.1:5434`. Se verificaron PostgreSQL 16.15, la base dedicada `origen_test`, su marca `cafeteria-origen:testing`, el rol restringido `origen_test_app`, las diez mesas habilitadas y la fixture `199/99` deshabilitada. El rol conservó solo lectura sobre `mesas`. Las suites con base se invocaron con `env -u TEST_DATABASE_URL` para usar el destino verificado.

| Criterio | Resultado observado |
| --- | --- |
| S26-CA-01 | **5 aprobadas**, una compartida con CA-07. La cuenta saturó en seis y contempló fragments, campos anidados, directivas y selección de operación. Cinco alias pasaron aunque otra operación del documento tuviera seis. |
| S26-CA-02 | **2 aprobadas.** Se mantuvieron el cupo por IP y los fallos previos a un éxito. Se recuperó cupo al vencimiento, se limpió la entrada inactiva y el cierre canceló el temporizador. |
| S26-CA-03 | **2 aprobadas.** El endpoint real devolvió HTTP 400 con `TOO_MANY_REQUESTS` y el mensaje público. El esquema controlado verificó cero resolvers, reservas y llamadas al autenticador ante el rechazo. |
| S26-CA-04 | **4 aprobadas.** La última plaza se reservó antes de autenticar. La excepción consumió un fallo y las reservas sobrevivieron al vencimiento. Se verificaron las finalizaciones tardías de éxito y fallo. |
| S26-CA-05 | **4 aprobadas.** REST y el adaptador GraphQL compartieron el presupuesto en ambas direcciones. La variante no anulable verificó que los campos posteriores omitidos no reservaron ni consumieron cupo. El rechazo GraphQL conservó el código de ejecución y el caso REST devolvió HTTP 429. |
| S26-CA-06 | **1 aprobada.** El login REST conservó estados, mensajes, sesión, controles de origen y cabeceras. Solo el bloqueo añadió `Retry-After`. También aprobaron las regresiones REST existentes. |
| S26-CA-07 | **2 aprobadas**, una compartida con CA-01. Aprobaron además los 88 casos existentes de F01, S27–S29, S31 y S32. |

| Comando | Resultado |
| --- | --- |
| Comandos RED de la sección 1, con `--reporter=verbose` para la primera batería | 25 de 25 casos aprobados, incluidos los 19 de S26 y los 6 de autenticación. Los 5 casos existentes de fuerza bruta y login REST también aprobaron. |
| `npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql s26-` | Detectó los cinco archivos previstos. |
| `npm run test:seguridad -- s26-` | 19 de 19 casos de S26 aprobados. |
| Selección de regresiones GraphQL registrada en RED | 88 de 88 casos aprobados en 13 archivos. |
| `npm run typecheck` | Pasó. |
| `npm test` | 198 casos aprobados en 35 archivos. |
| `npm run test:seguridad` | 121 casos aprobados en 19 archivos. |
| `npm run check:security` | 37 de 37 controles críticos aprobados. Avisos previos `AUTH-13` y `CFG-05`. La primera corrida marcó la interpolación usada para la cabecera `RateLimit-Policy` como SQL. Se ajustó el armado de la misma cabecera y se reejecutó sin cambiar el verificador. |
| `openspec validate --all --strict` y `git diff --check` | Pasaron. OpenSpec informó 11 elementos válidos. |

Una comprobación adicional con un subproceso Node y un límite de cinco segundos confirmó que un fallo registrado con el temporizador activo no mantiene vivo el proceso. El cierre normal del servidor cancela la instancia compartida. El diseño identifica el contrato que reutilizará F08. Los escenarios GraphQL usan el esquema controlado de pruebas. El diff conserva el RED, el SDL, Codegen y las dependencias.
