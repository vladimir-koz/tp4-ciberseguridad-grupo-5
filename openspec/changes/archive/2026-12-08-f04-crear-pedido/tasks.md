# Tareas F04

La ejecución futura sigue el orden de las secciones. Toda la batería RED, incluidas las pruebas del relevamiento y de la migración, debe escribirse y ejecutarse sobre la base integrada **antes del primer cambio GREEN** en la aplicación, el SDL, el esquema inicial, las migraciones o los permisos productivos. Las pruebas usan destinos P04 verificados. Las fixtures con DDL usan un rol separado y un destino descartable.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| F04-CA-01 | `F04-CA-01 crea el pedido de la mesa 4 por 17220 pesos enteros` | HTTP con Supertest y PostgreSQL |
| F04-CA-02 | `F04-CA-02 crea retiros confirmados con mesaId omitido o nulo` | Resolvers e integración PostgreSQL |
| F04-CA-03 | `F04-CA-03 valida cantidades enteras de 1 a 20` | Unitario Zod y resolvers |
| F04-CA-04 | `F04-CA-04 valida una lista de 1 a 20 ítems` | Unitario Zod y resolvers |
| F04-CA-05 | `F04-CA-05 rechaza referencias inválidas y busca la mesa por ID` | Resolvers e integración PostgreSQL |
| F04-CA-06 | `F04-CA-06 rechaza importes y estado enviados en la entrada` | HTTP con Supertest y unitario Zod |
| F04-CA-07 | `F04-CA-07 revierte cabecera e ítems ante un fallo parcial de escritura` | HTTP con Supertest y PostgreSQL |
| F04-CA-08 | `F04-CA-08 migra un TP4 poblado con permisos mínimos y conserva el legado` | Integración PostgreSQL y regresión REST |
| F04-CA-09 | `F04-CA-09 conserva el precio vendido ante edición y baja lógica` | Integración PostgreSQL |
| F04-CA-10 | `F04-CA-10 exige subtotales y total representables como Int` | Unitario de importes e integración PostgreSQL |
| F04-CA-11 | `F04-CA-11 rechaza origen ajeno y batching antes de crear` | HTTP con Supertest |
| F04-CA-12 | `F04-CA-12 informa incompatibilidades históricas y bloquea el refuerzo de fecha` | Integración con PostgreSQL |
| F04-CA-13 | `F04-CA-13 reutiliza la proyección pública y distingue mesas históricas pendientes` | Unitario de adaptadores y resolvers de campo |

## 1. Precondiciones

- [x] 1.1 Confirmar las integraciones F02/F03, los contratos de F05/F06 en `dev`, el mecanismo exacto de precios y el inventario y mapeo aprobados de mesas. Acordar el destino autorizado y el formato del diagnóstico de compatibilidad. Verificar `openspec validate f04-crear-pedido --strict` y la revisión de la spec antes de iniciar el RED.

Cierre para GREEN del 8 de diciembre de 2026. El ajuste de diseño `1d61d83` y el RED `6c1ca053f23501ef9ce63880c036a32a62db2b7e` están registrados. Se confirmaron la revisión de las decisiones operativas, las integraciones F02/F03, `precioEnCentavos`, los contratos F05/F06 y la validación estricta de F04. El cierre habilita la verificación exclusivamente en PostgreSQL descartable con fixtures TP4 y diagnóstico agregado. La compatibilidad de volúmenes históricos reales queda fuera de este alcance.

### Propuesta de cierre de la precondición 1.1

**Estado.** Decisiones operativas aprobadas e incorporadas en `design.md` y `proposal.md`. F02 y F03 ya están integradas y el alta reutilizará `precioEnCentavos`. Los contratos de F05 y F06 siguen siendo las referencias para las proyecciones compartidas. La precondición queda abierta para la revisión de los artefactos actualizados antes de GREEN.

**Inventario académico.** Sembrar las diez mesas habilitadas y sus IDs fijos según la tabla de `design.md`. El ID identifica la fila y se mantiene estable aunque cambie el número visible. El alta busca por ID y el backfill busca por la etiqueta visible. Las fixtures incluyen al menos una mesa habilitada con ID distinto del número y otra deshabilitada, reservada a pruebas.

**Backfill.** Asociar únicamente textos que coincidan exactamente con la representación decimal canónica del número visible de una mesa inventariada. Así, `"4"` se vincula a la mesa con número visible 4, mientras `"04"`, `" 4 "` y los textos libres conservan su valor y quedan con la referencia pendiente. Conservar el texto original aun cuando se asigne una FK. Una fila histórica con mesa nula y sin evidencia comprobable queda sin asociación y sin marca de retiro confirmado. Una FK nula por sí sola no cambia el significado del pedido. Las proyecciones de F05 y el filtro por FK de F06 conservan la distinción del diseño vigente.

**Destino autorizado.** Verificar el relevamiento y la migración exclusivamente en una instancia PostgreSQL descartable y aislada, con fixtures representativas del TP4 poblado, preparadas antes de aplicar la migración. Verificar la identidad de ese destino antes de operar y separar el rol de preparación y DDL del rol operativo restringido. La autorización rige solo para esa instancia. El relevamiento anterior sobre P04 vacío permanece como evidencia histórica de esa ejecución. A la fecha de esta propuesta, la verificación sobre las fixtures pobladas está pendiente y una base histórica real queda fuera del alcance autorizado.

**Diagnóstico.** Emitir un informe agregado con el número de pedidos e ítems inspeccionados y el conteo por categoría, incluidos los ceros. Informar separadamente fechas nulas, no finitas o no serializables, estados desconocidos, totales y subtotales no finitos, fraccionarios o fuera de `Int`, textos de mesa sin coincidencia canónica y pedidos sin evidencia de mesa o retiro. Distinguir también las coincidencias canónicas y los retiros confirmados para reconciliar el recuento de mesas. Indicar qué categorías bloquean la migración de fecha y cuáles bloquean la compatibilidad de las lecturas históricas. Contar los subtotales por ítem a partir de `precio_unitario × cantidad`. Excluir del diagnóstico datos personales, identificadores de pedidos, textos crudos de mesa e importes individuales.

**Revisión requerida.** Revisar los ajustes ya incorporados en `design.md` y `proposal.md` antes de marcar 1.1. Los requisitos y escenarios aprobados en `specs/creacion-pedidos/spec.md` ya admiten estas decisiones. Se conservan el SDL, los criterios de aceptación y los contratos de F05/F06.

### Relevamiento previo del 8 de diciembre de 2026

Base `90bc2b9b78115a80ccbb7328e227bc23e6d19323` en `feat/f04-implementacion`. La especificación aprobada corresponde al merge `7286c61` del PR #37. F02 y F03 están integradas. `precioEnCentavos` permite calcular la venta exacta con el dominio de F03. El servicio REST aún usa `mesa` como texto, admite 50 ítems y cantidades de hasta 100, y escribe cabecera e ítems por separado. El SDL integrado carece del alta y los tipos compartidos de pedidos. Los artefactos de F05/F06 definen sus contratos, mientras que sus operaciones todavía no están implementadas en esta revisión.

Se verificaron los puertos con `ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434`. El relevamiento usó exclusivamente el destino de `.env.test`, PostgreSQL 16.15, base `origen_test` y rol restringido `origen_test_app`, con marca y privilegios comprobados mediante el guard de P04. Se ejecutó en `BEGIN READ ONLY` y se cerró con `ROLLBACK`. No se consultaron otras bases. No se exportaron detalles de pedidos ni de clientes.

| Chequeo agregado | Conteo en P04 |
| --- | --- |
| Pedidos e ítems | 0 pedidos y 0 ítems. |
| Fecha nula, no finita o fuera del rango serializable | 0 nulas y 0 no serializables. |
| Estado fuera del mapa TP4 | 0. |
| Mesa textual sin mapeo verificado o sin evidencia de mesa/retiro | 0 en ambas categorías. El esquema todavía carece de la tabla `mesas`. |
| Totales y subtotales no finitos, fraccionarios o fuera del rango de `Int` | 0 en cada categoría. Se midió `pedidos.total` y el producto exacto `pedido_items.precio_unitario × cantidad`. |

La ausencia de filas en P04 no valida la compatibilidad de volúmenes con datos reales. La precondición 1.1 queda abierta por el inventario y mapeo aprobados de mesas, el destino histórico poblado autorizado y el formato del diagnóstico. Las pruebas usan casos sintéticos, incluida la etiqueta canónica `4` y textos o nulos sin evidencia de retiro. La diferencia entre esos históricos y el retiro de F05, y la exclusión de mesas sin FK en el filtro de F06, quedan sujetas al relevamiento sobre datos reales antes de habilitar esas lecturas.

CA-10 enumera cuatro escenarios aunque su enunciado se refiere a tres pedidos. El tope de 20 unidades y `NUMERIC(10,2)` limitan el subtotal nuevo a `1999999999.80` pesos aun con el precio unitario máximo. Un subtotal nuevo fuera de `Int` requiere infringir antes ese límite de precio unitario. El caso de alta cubre ese rechazo, un total de `2147483648` con subtotales válidos, subtotales fraccionarios con suma entera y el total máximo aceptado. La fixture de históricos cubre el subtotal fuera de rango con cantidades del TP4. No se alteraron reglas ni expectativas de la especificación aprobada.

## 2. RED completo

- [x] 2.1 Escribir y ejecutar F04-CA-08 y F04-CA-12 sobre fixtures aisladas que reproduzcan el TP4 previo. Preparar un escenario con fechas válidas para comprobar FK, índice, orden, permisos, backfill y conservación del texto, incluidos los retiros nuevos frente a históricos sin evidencia. Preparar otro con fechas nulas o no serializables, totales y subtotales fraccionarios o fuera de rango, estado desconocido y mesas sin resolver. Afirmar diagnóstico, preservación exacta y ausencia de cambios de esquema ante el bloqueo de fecha. Registrar el resultado inicial aunque el fallo sea la ausencia del mecanismo de migración.
- [x] 2.2 Escribir y ejecutar F04-CA-03/04/06. Cubrir rechazos por coerción del SDL y bordes Zod, incluyendo campos extra y ausencia de escrituras en los rechazos. Registrar el resultado inicial.
- [x] 2.3 Escribir y ejecutar F04-CA-01/02/05/11. Verificar el total numérico `17220`, el estado API y persistido, el retiro explícito y omitido, los IDs distintos del número de mesa y el rechazo antes del servicio en los casos de origen y batching. Registrar el resultado inicial.
- [x] 2.4 Escribir y ejecutar F04-CA-07/09/10/13. Inducir un fallo al insertar un ítem posterior al primero. Afirmar el rollback y los snapshots tras una edición y baja. Probar `2147483647`, desbordamiento de subtotal y total, y subtotales fraccionarios cuya suma sea entera. Probar el mapa de estados y los resolvers compartidos con una cabecera de la forma que usa F06, el contacto ausente, ítems ordenados y un producto con baja lógica. Verificar que una mesa pendiente produce error y que un retiro confirmado devuelve `null`. Registrar los resultados iniciales.
- [x] 2.5 Ejecutar la batería RED completa sobre la misma revisión de base y registrar SHA, entorno, comandos y primera evidencia de cada CA. Documentar como regresión las pruebas que ya pasan y explicar los fallos reales de las restantes. Verificar que todavía no hay cambios de producción y cerrar este paso antes de iniciar cualquier tarea GREEN.

### Evidencia RED del 8 de diciembre de 2026

En la base indicada, con Node `v24.14.0` y Vitest `4.1.12`, se ejecutaron los cuatro archivos nuevos. La suite HTTP usó el setup P04 vigente. Las fixtures de migración quedaron preparadas para un clúster PostgreSQL descartable con socket privado y rol DDL separado. Los dos casos de migración fallaron al buscar el artefacto versionado, antes de iniciar el clúster o aplicar DDL. Los puntos de entrada elegidos para las pruebas del validador, mapa y resolvers siguen la organización actual del repositorio. La ubicación definitiva de la migración y el provisionamiento de las dos mesas de fixture para GREEN siguen pendientes.

```sh
npm exec -- vitest run --project unitarios --project resolvers --project http tests/unit/f04-validacion.test.ts tests/resolvers/f04-proyeccion.test.ts tests/resolvers/f04-migracion.test.ts tests/integration/f04-crear-pedido.test.ts --reporter=verbose
npm run typecheck
openspec validate f04-crear-pedido --strict
git diff --check
```

Vitest salió con código `1`: 17 casos RED y 2 regresiones aprobadas de 19 casos. `typecheck`, la validación estricta de F04 y la comprobación de diff salieron con código `0`.

| Criterio | Resultado observado |
| --- | --- |
| F04-CA-01 | RED. El dominio confirmó los dos precios de referencia. GraphQL devolvió HTTP 400 con `GRAPHQL_VALIDATION_FAILED` antes de crear el pedido. |
| F04-CA-02 | RED. Falta `crearPedido` y el documento se rechaza antes de crear retiros. |
| F04-CA-03 | RED en HTTP y unitario. GraphQL falla antes de validar rangos o tipos y falta el módulo de validación Zod. |
| F04-CA-04 | RED en HTTP y unitario. Falta el SDL de alta y el módulo de validación de listas. |
| F04-CA-05 | RED. Falta el SDL de alta y la base sigue sin catálogo de mesas. El caso usa IDs sintéticos hasta disponer del fixture de mesas habilitada y deshabilitada. |
| F04-CA-06 | RED en HTTP y unitario. Las variables y la petición válida fallan por el SDL ausente. El literal obtuvo HTTP 400 con `INTERNAL_SERVER_ERROR` en esta base, sin poder comprobar todavía la validación del campo extra de una mutación declarada. Falta el validador estricto. |
| F04-CA-07 | RED. El rechazo previo de GraphQL impidió llegar al fallo inyectado tras persistir el segundo ítem. Las tablas quedaron intactas. |
| F04-CA-08 | RED por ausencia de la migración versionada. **Regresión aprobada** del alta REST de $13.980 con sus dos ítems y estado `abierto`. La verificación conjunta después de migrar requiere la instancia descartable y el fixture de mesas. |
| F04-CA-09 | RED. El documento de alta fue rechazado antes de poder confirmar la venta y comparar su snapshot después de editar y desactivar productos. |
| F04-CA-10 | RED. La falta del SDL impidió ejecutar el cálculo y comprobar los rechazos por importes y la persistencia del total máximo. |
| F04-CA-11 | **Regresión aprobada.** El origen ajeno devolvió 403 y el arreglo 400. Apollo no se invocó y las filas quedaron intactas. |
| F04-CA-12 | RED. Falta la migración versionada. La fixture preparada cubre datos originales, diagnóstico y el bloqueo de DDL por fechas inválidas. |
| F04-CA-13 y F03-CA-03 | RED. Faltan el módulo del mapa reversible y el resolver de `Pedido`. Quedan por ejecutar la proyección desde la forma de cabecera de F06, el subtotal histórico de venta ante un precio actual distinto y la distinción de mesa pendiente frente a retiro confirmado. |

## 3. GREEN de migración y alta

- [x] 3.1 Implementar el relevamiento, la migración versionada y el esquema inicial equivalente. Separar los permisos de migración del rol operativo. Aplicar `NOT NULL` de fecha únicamente tras comprobar compatibilidad. Verificar F04-CA-08/12, el registro de versión después de confirmar y el rollback completo en la fixture con una fecha incompatible.
- [x] 3.2 Incorporar el SDL, Codegen, validación con Zod, mapeo de errores y resolvers de campo que usa el alta. Reutilizar el mapa de estados y las interfaces de proyección acordadas. Verificar F04-CA-03/04/06/11/13 con las mismas expectativas del RED.
- [x] 3.3 Implementar en el servicio de alta el cálculo exacto, validación de disponibilidad, persistencia transaccional y conservación del snapshot. Mantener la compatibilidad REST. Verificar F04-CA-01/02/05/07/08/09/10 con los mismos casos del RED y conservar el precio histórico aunque no sea representable en una lectura GraphQL.

### Evidencia GREEN del 8 de diciembre de 2026

Base `6c1ca053f23501ef9ce63880c036a32a62db2b7e`. Se verificó primero la migración en clústeres PostgreSQL descartables con socket privado. F04-CA-08 conservó el historial TP4, incluidas las referencias ambiguas y los 21 ítems de la venta de fixture. F04-CA-12 produjo el diagnóstico agregado y bloqueó el DDL sin cambiar filas ni nulabilidad ante fechas incompatibles. La primera corrida de migración detectó que el rótulo de total del diagnóstico debía ser explícito. Se ajustó ese rótulo y ambos casos pasaron con las expectativas originales. El esquema inicial de Docker aplica la misma migración versionada después de provisionar el rol. El registro `001-f04-mesas` queda visible al confirmar la transacción.

Para las suites HTTP se creó un P04 separado en PostgreSQL 16.15 mediante `tests/db/preparar.sql` y un rol de preparación propio. Se verificaron la marca de la base, el registro de versión y los pares `101/1` a `110/10` habilitados. La mesa ficticia `199/99` se provisionó deshabilitada. `origen_test_app` conservó permiso `SELECT` sobre `mesas` y careció de escritura sobre esa tabla y de permiso `CREATE` en el esquema. Los datos históricos reales no formaron parte de la verificación.

El SDL agrega el alta y sus cuatro tipos de salida. Los resolvers comparten la proyección de cabecera, el mapa reversible, el subtotal persistido y la distinción entre retiro confirmado y mesa histórica sin resolver. La creación usa el mismo cliente durante toda la transacción `REPEATABLE READ` y conserva las filas de catálogo vigentes para calcular y proyectar la venta. En la primera corrida del alta, `FOR SHARE` sobre `mesas` exigió un permiso incompatible con el rol operativo. La lectura de mesa pasó a usar el snapshot transaccional sin bloqueo explícito ni cambios de permisos. La lectura de productos mantiene el bloqueo compartido y la escritura usa aritmética entera exacta con `precioEnCentavos`. La falla inyectada después del segundo ítem verificó el rollback completo.

La batería final ejecutó los 19 casos RED intactos. Pasaron F04-CA-01 con total `17220`, F04-CA-07 con rollback, F04-CA-08/12 con la migración descartable, F04-CA-13 con la proyección compartida y F03-CA-03 con el subtotal histórico y el precio actual distinto.

## 4. Verificación integrada

- [x] 4.1 Ejecutar `npm run codegen` y comprobar dos generaciones equivalentes. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Registrar F01/S27/S28/S29 y las regresiones TP4, incluido el ejemplo REST de $13.980.
- [x] 4.2 Ejecutar `npm run test:smoke:docker` en un proyecto aislado para el esquema nuevo y verificar la ruta de actualización con F04-CA-08/12 sobre datos de prueba. Registrar por separado los bloqueos de historial que deban resolverse antes de habilitar las lecturas F05/F06.
- [x] 4.3 Ejecutar `openspec validate f04-crear-pedido --strict` y `git diff --check`. Revisar cobertura de los trece CA, el registro RED anterior al GREEN y el alcance del diff.

### Resultados de la verificación

Todas las validaciones siguientes terminaron con código de salida `0`.

| Comando | Resultado |
| --- | --- |
| `npm exec -- vitest run --project unitarios --project resolvers --project http tests/unit/f04-validacion.test.ts tests/resolvers/f04-proyeccion.test.ts tests/resolvers/f04-migracion.test.ts tests/integration/f04-crear-pedido.test.ts --reporter=verbose` | 19 aprobadas en 4 archivos. Incluye F03-CA-03. |
| `npm run codegen`, dos ejecuciones | Generaciones idénticas. SHA-256 `510e823118e12be4be0faa605be1e4d880a57f1e2af7779de94eebdbd3fd066e`. |
| `npm run typecheck` | Pasó. |
| `npm test` | 163 aprobadas en 28 archivos. Incluye F01, S27, S28, S29 y el alta REST de $13.980. |
| `npm run test:seguridad` | 86 aprobadas en 12 archivos. |
| `npm run check:security` | 37 de 37 controles críticos aprobados. Avisos previos `AUTH-13` y `CFG-05`. |
| `npm run test:smoke:docker` | 1 aprobada. El proyecto aislado inicializó la base con la migración y retiró sus contenedores, red y volumen. |
| `openspec validate f04-crear-pedido --strict` y `git diff --check` | Pasaron. |

Archivos modificados: `docker-compose.yml`, `docker/initdb/03-f04-mesas.sql`, `docker/migrations/001-f04-mesas.sql`, `tests/db/preparar.sql`, `codegen.ts`, `src/app.ts`, `src/catalogo.ts`, `src/tipos.ts`, `src/graphql/schema.graphql`, `src/graphql/generated/resolvers-types.ts`, `src/graphql/estado-pedido.ts`, `src/graphql/validaciones/pedidos.ts`, los resolvers `Mutation.ts`, `Pedido.ts`, `Mesa.ts` e `ItemPedido.ts`, los servicios `pedidos.service.ts`, `mesas.service.ts` e `importes-pedido.ts`, y este archivo.

Queda pendiente el relevamiento de cualquier volumen histórico real antes de declarar compatibles sus lecturas. Una fecha inválida bloquea el refuerzo de esquema. Los importes incompatibles, estados desconocidos y referencias históricas pendientes se conservan y se reportan antes de habilitar las lecturas afectadas. Las operaciones de F05, F06, S30 y F10 siguen en sus cambios respectivos.

### Reproducción de P04 para el equipo

Los comandos completos están en la sección Testing del README. Se verificaron los dos recorridos con PostgreSQL 16.15 en clústeres descartables y una copia de trabajo sin `.env`, `.env.test` ni `node_modules`. `npm ci --no-audit --no-fund` terminó con código `0` usando un caché vacío y sin configuración privada de npm. Las suites recibieron `TEST_DATABASE_URL` desde la terminal.

| Recorrido | Comandos y resultado |
| --- | --- |
| P04 nuevo | `psql -X -d postgres -f tests/db/preparar.sql` con el rol de preparación. Registró `001-f04-mesas`, cargó las diez mesas habilitadas y la mesa de prueba `199/99` deshabilitada. `npm test`: 163 aprobadas en 28 archivos. |
| P04 anterior | Se creó desde `tests/db/preparar.sql` del SHA `6c1ca05` y se cargaron fixtures TP4 para las referencias `4` y `04`. `psql -X -d origen_test -f tests/db/actualizar-f04.sql` vinculó `4` a la mesa `104` y conservó `04` sin FK. La segunda ejecución conservó un solo registro de migración y la misma mesa deshabilitada. `npm test`: 163 aprobadas en 28 archivos. |

Se comprobó en ambos destinos que `origen_test_app` puede leer `mesas`, carece de escritura en esa tabla y de `CREATE` en el esquema `public`. La migración y el alta de la fixture se ejecutaron con el rol de preparación. Las bases existentes quedaron fuera de esta verificación.

F05 puede devolver su cabecera como `PedidoProyectable` y reutilizar `listarItems(id)`, `referenciaDePedido(id)` y los resolvers `Pedido`, `Mesa` e `ItemPedido`. Su búsqueda por ID y `NOT_FOUND` siguen bajo el contrato de F05. La cabecera `id, mesa_id, estado, total, creado_en` que retorna F06 cumple `PedidoCabecera` y admite los mismos resolvers. F06 puede usar `estadoDesdePersistido` y `estadoAPersistido` para sus filtros y transiciones y conserva sus propias reglas de autorización y transición. F04-CA-13 y F03-CA-03 pasaron en ambos recorridos: verifican la forma de cabecera compartida, el retiro confirmado frente a la mesa histórica pendiente y el subtotal exacto a partir del precio de venta persistido. Las operaciones propias de F05 y F06 quedan para su integración.

## Workflow follow-up

- Compartir con los responsables de F05/F06 los resultados del relevamiento. Mantener sus contratos vigentes y resolver cualquier incompatibilidad real antes de declarar compatibles las lecturas afectadas.
