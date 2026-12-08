# Tareas de S31

| Criterio | Prueba prevista | Clasificación esperada antes del cambio |
| --- | --- | --- |
| S31-CA-01 | `tests/integration/s31-errores-seguros.test.ts`, Supertest contra `POST /graphql` y la fábrica real en modo producción. Casos separados de campo desconocido, argumento desconocido, enum literal, enum por variable y valor anidado de tipo incorrecto por variable. | Regresión probable por el formateador vigente. |
| S31-CA-02 | `tests/unit/s31-errores-seguros.test.ts`, pruebas del formateador central con errores de protocolo, de dominio, de controles previos y fallos internos. Ejecutar también F01-CA-05. | Regresión probable. |
| S31-CA-03 | `tests/integration/s31-errores-seguros.test.ts`, observar las opciones que la fábrica entrega al constructor real. Comprobar por separado opción nativa, flag de trazas y referencia al formateador. | RED esperado en la opción nativa. Las otras dos afirmaciones son regresiones probables. |
| S31-CA-04 | `tests/integration/s31-errores-seguros.test.ts`, una consulta nombrada válida en producción y una mutación con entrada GQL válida que falla en la validación de dominio de F04. Reejecutar las pruebas vigentes de F01, F02, F03, F04, S27, S28, S29 y S32. | Regresión probable. |

## 1. RED

- [x] 1.1 Registrar el SHA base. Verificar PostgreSQL 16, entorno P04 dedicado y disponibilidad de puertos antes de iniciar servicios. Usar las instrucciones de Testing del README. Preparar pruebas aisladas que ejerciten la configuración de producción conservando el acceso exclusivo a P04.
- [x] 1.2 Escribir S31-CA-01. Usar casos cuyo nombre cercano y literal inválido se distingan del mensaje esperado. En coerción cubrir el enum por variable, un valor anidado con marcador sintético y los bordes de variable requerida omitida o nula. Afirmar HTTP 400, mensajes y códigos exactos, ausencia de `data`, cero llamadas al resolver y ausencia de valores y sugerencias en todos los errores serializados.
- [x] 1.3 Escribir S31-CA-02. Probar preservación del código, mensaje público, ruta y ubicación cuando existen. Cubrir al menos protocolo, `BAD_USER_INPUT` de dominio con ruta y `TOO_MANY_REQUESTS` previo a la ejecución sin ruta. Usar fallos inesperados y extensiones internas sintéticas, y afirmar el mensaje genérico y la lista permitida de campos.
- [x] 1.4 Escribir S31-CA-03. Inspeccionar las opciones de la instancia que construye la fábrica real en producción. Verificar la activación nativa aunque S31-CA-01 ya pase. Afirmar la conservación del flag de trazas y del formateador sin registrar opciones ajenas.
- [x] 1.5 Escribir la cobertura de producción de S31-CA-04. Usar `yo` sin sesión como operación válida y una cantidad de pedido fuera del rango Zod pero válida para el tipo GraphQL como rechazo de dominio. Afirmar HTTP 200, resultado o nulabilidad según el caso, código y mensaje público de F04.
- [x] 1.6 Ejecutar los nuevos casos y F01-CA-05 antes de tocar producción. Registrar comandos, resultados por criterio y motivos reales. Clasificar las pruebas que ya pasan como regresiones. Cerrar RED antes de empezar GREEN.

```sh
npm exec -- vitest run --project unitarios --project http tests/unit/s31-errores-seguros.test.ts tests/unit/f01-errores.test.ts tests/integration/s31-errores-seguros.test.ts
```

### Evidencia RED del 8 de diciembre de 2026

Base `894c89b8847b2dbdf411137998d8e3453fb72d28`, rama `spec/s31`, con Node.js `v24.14.0`, Apollo Server `4.13.0` y Vitest `4.1.12`. Se verificaron los puertos con `ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434`. La comprobación de lectura del destino de `.env.test` confirmó PostgreSQL `16.15`, base `origen_test`, rol restringido `origen_test_app` y marca P04. Ese destino carecía de la tabla `mesas`, por lo que se preparó un P04 descartable siguiendo el README con `initdb`, `pg_ctl` y `psql -X -f tests/db/preparar.sql`. La batería final usó el puerto libre `43941` en loopback y `TEST_DATABASE_URL` del clúster descartable. Se cerró ese clúster al finalizar. El P04 existente solo recibió la comprobación de lectura.

La prueba activó el modo producción en la configuración de la aplicación y para Apollo, conservando la conexión P04 y el aislamiento de Vitest. La fábrica construyó un Apollo real. La observación del constructor registró únicamente las tres opciones del criterio y quedó asociada a la instancia devuelta por la fábrica. La petición válida confirmó el modo producción mediante HSTS.

Se ejecutó el comando RED anterior con `--reporter=verbose`. El resultado final fue **1 fallo y 16 aprobadas de 17 casos**, incluido F01-CA-05. Vitest salió con código `1`. La primera corrida también señaló una columna mal indicada en la nueva prueba de F04. Se corrigió la coordenada del documento de prueba y se repitió la batería.

| Criterio | Resultado observado |
| --- | --- |
| S31-CA-01 | **7 regresiones aprobadas.** Campo, argumento y enum literal rechazados con HTTP 400, `GRAPHQL_VALIDATION_FAILED` y «El documento GraphQL no es válido para el esquema.». Enum por variable, valor anidado inválido y variable requerida omitida o nula devolvieron HTTP 400, `BAD_USER_INPUT` y «El dato indicado no es válido.». Las respuestas omitieron `data`, sugerencias, valores de entrada y detalles internos. Ningún resolver observado se ejecutó. |
| S31-CA-02 | **5 regresiones aprobadas.** Cuatro unitarios conservaron códigos y mensajes de protocolo, dominio y control previo, además de `path` y `locations` cuando correspondían. Excluyeron trazas, SQL y extensiones internas. El fallo simulado en el resolver real devolvió HTTP 200 con `yo: null`, `INTERNAL_SERVER_ERROR` y «Ocurrió un error interno.». También pasó F01-CA-05 por separado. |
| S31-CA-03 | **1 RED y 1 regresión aprobada.** La fábrica real omitió `hideSchemaDetailsFromClientErrors` en producción. La opción observada fue `undefined` frente a `true` esperado y Apollo 4.13.0 aplica su default `false`. La misma instancia recibió `includeStacktraceInErrorResponses: false` y el `formatError` central. |
| S31-CA-04 | **2 regresiones nuevas aprobadas.** La consulta válida devolvió HTTP 200 con `yo: null`. El alta con cantidad 21 devolvió HTTP 200 con `data: null`, `BAD_USER_INPUT` y «La cantidad debe ser un entero entre 1 y 20.». La selección de suites vigentes que se detalla abajo también aprobó sus 81 casos. |

La selección de regresiones terminó con código `0`, **81 aprobadas en 14 archivos**:

```sh
npm exec -- vitest run --project unitarios --project resolvers --project http \
  tests/unit/f01-errores.test.ts tests/integration/f01-endpoint.test.ts \
  tests/integration/f02-regresiones-catalogo.test.ts tests/resolvers/f02-catalogo.test.ts \
  tests/unit/f03-precio.test.ts tests/resolvers/f03-precio.test.ts \
  tests/unit/f04-validacion.test.ts tests/resolvers/f04-proyeccion.test.ts \
  tests/resolvers/f04-migracion.test.ts tests/integration/f04-crear-pedido.test.ts \
  tests/integration/s27-profundidad.test.ts tests/integration/s28-costo.test.ts \
  tests/integration/s29-batching.test.ts tests/integration/s32-tamano-peticion.test.ts
```

`npm run typecheck`, `openspec validate --all --strict` y `git diff --check` terminaron con código `0`.

## 2. GREEN

- [x] 2.1 Activar `hideSchemaDetailsFromClientErrors` para producción en `src/app.ts`. Conservar los flags existentes, las reglas de validación y plugins vigentes, y el formateador único de `src/graphql/seguridad.ts`.
- [x] 2.2 Reejecutar el comando de RED sin cambiar sus expectativas. Registrar los resultados de S31-CA-01 a S31-CA-04.

### Evidencia GREEN del 8 de diciembre de 2026

Base RED `a5fa5fd7d9d8aa33df35afe9e3795e3323e6f7a9`, rama `feat/s31-implementacion`, con Node.js `v24.14.0`, Apollo Server `4.13.0` y Vitest `4.1.12`. Se reutilizó el P04 de `.env.test` en `127.0.0.1:5434`. Antes de correr las suites se verificaron PostgreSQL `16.15`, la base `origen_test`, la marca `cafeteria-origen:testing`, el rol restringido `origen_test_app`, las diez mesas habilitadas y la fixture `199/99` deshabilitada. El rol tenía lectura y carecía de escritura en `mesas`. El P04 habitual ya tenía F04 aplicado.

La fábrica de `src/app.ts` pasa `hideSchemaDetailsFromClientErrors: config.nodeEnv === 'production'` al constructor de Apollo. Se conservaron el formateador central, los flags existentes, los plugins y las reglas de validación. Se repitió el comando RED con `env -u TEST_DATABASE_URL` para usar `.env.test` y con `--reporter=verbose`. Salió con código `0`, **17 aprobadas en 3 archivos**, con las expectativas originales.

| Criterio | Resultado observado |
| --- | --- |
| S31-CA-01 | **7 aprobadas.** HTTP 400 con los códigos y mensajes vigentes. Las respuestas excluyeron sugerencias, valores inválidos y detalles internos, y los resolvers observados quedaron sin ejecutar. |
| S31-CA-02 | **5 aprobadas.** El formateador conservó códigos, mensajes públicos y metadatos permitidos. El fallo inesperado devolvió `INTERNAL_SERVER_ERROR` genérico con `yo: null` y sin SQL ni trazas. F01-CA-05 también pasó. |
| S31-CA-03 | **2 aprobadas.** La instancia construida por la fábrica real recibió `hideSchemaDetailsFromClientErrors: true` en producción, `includeStacktraceInErrorResponses: false` y el `formatError` central. |
| S31-CA-04 | **2 aprobadas.** La consulta válida devolvió HTTP 200 con `yo: null`. El alta fuera del rango Zod conservó HTTP 200, `data: null`, `BAD_USER_INPUT` y su mensaje público. |

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar F01, catálogo y paginación F02, precio y nulabilidad F03, alta y errores F04, profundidad S27, costo S28, batching S29, y tamaño de cuerpo, gzip y carga REST S32. Registrar las salidas y fallos reales.
- [x] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Confirmar que el SDL, los tipos generados, las dependencias y los contratos previos se conservaron.

### Resultados integrados

Todos los comandos terminaron con código `0`.

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Pasó. |
| `env -u TEST_DATABASE_URL npm test` | 179 aprobadas en 30 archivos. Incluye F01, catálogo y paginación F02, precio y nulabilidad F03, alta y errores F04, profundidad S27, costo S28, batching S29 y los límites de cuerpo, gzip y carga REST de S32. |
| `env -u TEST_DATABASE_URL npm run test:seguridad` | 102 aprobadas en 14 archivos. |
| `env -u TEST_DATABASE_URL npm run check:security` | 37 de 37 controles críticos aprobados. Permanecen los dos avisos previos `AUTH-13` y `CFG-05`. |
| `openspec validate --all --strict` | 11 elementos válidos. |
| `git diff --check` | Pasó. |

El diff se limita a la opción de Apollo en `src/app.ts` y a este registro. Se comprobó contra el commit RED que las pruebas, el formateador, el SDL, los tipos generados y las dependencias conservan su contenido.
