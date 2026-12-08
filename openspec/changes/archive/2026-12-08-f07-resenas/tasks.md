    # Tareas de F07 — Reseñas por GraphQL

    ## 1. RED

    - [x] 1.1 Confirmar la aprobación de la SPEC y registrar la conformidad grupal con la nulabilidad histórica en el PR antes de escribir las pruebas. Registrar rama y SHA base. Verificar PostgreSQL 16, la identidad de P04, el destino de `.env.test` o `TEST_DATABASE_URL` sin exponer credenciales y los puertos en uso. Usar los procedimientos del README y ejecutar fixtures y limpieza únicamente contra la base dedicada autorizada.
    - [x] 1.2 F07-CA-01 y F07-CA-02 · En `tests/resolvers/f07-resenas.test.ts`, usar Apollo `executeOperation` y servicios instrumentados para comprobar la lectura anónima, la proyección pública, los nulos históricos, la fecha UTC y el texto intacto. Verificar el rechazo de una selección ajena a la proyección o de un argumento `autor`. Comprobar que la creación usa el `username` de la identidad efectiva, entrega el texto intacto al servicio y, sin sesión, devuelve `UNAUTHENTICATED` sin llamar al servicio.
    - [x] 1.3 F07-CA-03 · En `tests/unit/f07-resenas.test.ts`, cubrir 0, 1, 500 y 501 puntos de código, espacios exteriores, contenido blanco, caracteres suplementarios, U+0000 y sustitutos sin pareja. Cubrir puntajes 0, 1, 5, 6, fraccionarios y cadenas. Con `executeOperation`, comprobar el error público y la falta de escritura para rechazo Zod, literal inválido y variable incompatible. Mantener los casos ejecutables si el schema o el validador de F07 aún no existen y registrar esa causa.
    - [x] 1.4 F07-CA-04 · En la suite de resolvers, comprobar éxito ADMIN, todos los roles denegados, anónimo, ID cero, negativo, fuera de rango, inválido y una fila inexistente. Verificar ausencia de llamadas al servicio ante rechazo, incluso ante un ID mal formado que haya superado la coerción de `ID` y un rol inválido. En `tests/integration/f07-resenas.test.ts`, verificar el borrado real y `NOT_FOUND` al repetirlo.
    - [x] 1.5 F07-CA-05 · En integración, sembrar más de una página con IDs, fechas repetidas y fechas nulas. Comprobar orden, páginas consecutivas, página vacía, argumentos omitidos o nulos, `limit` 1/50 y `offset` 0/10000. Verificar que los literales o variables fuera de rango producen HTTP 400 y cero invocaciones al servicio y comprobar el uso de página parametrizada en la capa de persistencia.
    - [x] 1.6 F07-CA-06 · Con la aplicación real y Supertest, comprobar `login → crearResena → logout → crearResena` y persistencia de la primera fila aunque la respuesta sea `data: null`. Verificar denegación con sesión revocada. Partir de ADMIN y usar un `login` de un usuario de otro rol antes del borrado para comprobar el rechazo y la conservación de la fila. Mantener cada prueba dentro de los límites de S26.
    - [x] 1.7 F07-CA-07 · En integración, comparar GET, POST y DELETE REST con sus contratos vigentes, y comprobar que POST y DELETE conservan sus respuestas con token válido y devuelven HTTP 403 con `csrf_invalido` cuando falta el token o es inválido. En GraphQL, probar una mutación autorizada con sesión, mismo origen y JSON sin token REST. Verificar HTTP 403 para `Origin` ajeno o `null` y HTTP 415 para tipo de medio distinto de JSON con origen permitido, sin resolver ni escribir. Confirmar que `csrfPrevention` de Apollo sigue activo y que se conservan método, cuerpo y códigos de F01. En producción, comprobar errores de entrada y un fallo inesperado controlado con mensaje genérico y sin traza, valores ni detalles SQL. Usar texto de prueba inerte, como `<em>reseña</em>`, para comprobar el recorrido literal por respuesta y persistencia. C04 prueba su representación DOM.
    - [x] 1.8 F07-CA-02, F07-CA-04 y F07-CA-06 · Si F07 incorpora el guarda antes de F06, probar directamente `src/graphql/autorizacion.ts::exigirRol(contexto, ...roles: Rol[]): UsuarioSesion` en `tests/unit/f07-autorizacion.test.ts`. Verificar `UNAUTHENTICATED` con «Necesitás iniciar sesión.» sin usuario, devolución del usuario para cada rol permitido, y `FORBIDDEN` con «No tenés permisos para esta operación.» para roles no permitidos. Usar el mismo contexto con un getter de `usuario` que pase de ADMIN a un rol denegado y luego a una sesión ausente. Si el guarda ya existe, reutilizarlo y mantener la cobertura de los resolvers y el recorrido serial de F07.
    - [x] 1.9 Seguir el precedente de F08 en `vitest.config.mts`. Añadir solo `tests/integration/f07-*.test.ts` al `include` del proyecto `seguridad` y `tests/{unit,resolvers}/f07-*.test.ts` al de `seguridad-graphql`. Verificar el descubrimiento con `npx --no-install vitest list --project seguridad --project seguridad-graphql f07-` y comprobar la ejecución de todos los archivos F07 que correspondan en `npm test` y `npm run test:seguridad`.
    - [x] 1.10 Ejecutar todas las suites de F07 aplicables sobre el código base antes de iniciar GREEN. Registrar comando, SHA, resultados por CA, casos aprobados como regresiones y motivos concretos de los fallos. Mantener las pruebas previas intactas y documentar cualquier comprobación que dependa de completar el SDL.

    ### Evidencia RED — 2026-12-08

    - Rama `feat/f07-implementacion`, árbol inicial limpio, SHA base `ceee5e7a1bb38c0a4736f2ce5fbb751883fecdf0`. La SPEC aprobada, incluida la nulabilidad histórica, está integrada por el PR #57.
    - P04 verificado en lectura por `127.0.0.1:5434` con `pg_isready` y una consulta al catálogo usando el destino de `.env.test`. PostgreSQL 16.15, base `origen_test`, marca `cafeteria-origen:testing`, rol operativo `origen_test_app` sin privilegios de creación y mesa de prueba F04 `199/99` deshabilitada. Supertest usó puertos efímeros. Los datos de los casos se prepararon y limpiaron solamente en la base de pruebas autorizada.
    - `exigirRol` todavía no está presente en la base. Se incluyó la suite directa con la firma, códigos y mensajes de F06. Para poder ejecutar y contabilizar cada caso unitario desde RED, el guarda y el esquema Zod se cargan dentro de cada prueba. El test del validador usa la ruta `src/graphql/validaciones/resenas.ts` y la exportación `esquemaResena`, siguiendo el precedente de `esquemaLogin` de F08.
    - Los casos GraphQL usan el esquema y la fábrica reales. Los errores por campos de entrada inválidos en el documento se distinguen del rechazo por operación ausente mediante la ubicación del argumento o literal. Se verificaron esas ubicaciones contra el SDL aprobado del diseño sin modificar el esquema del repositorio.

    **Comandos y descubrimiento**

    ```bash
    pg_isready -h 127.0.0.1 -p 5434
    npx --no-install vitest list --filesOnly --project seguridad --project seguridad-graphql f07-
    npx --no-install vitest list --filesOnly --project unitarios --project resolvers --project http f07-
    npm test -- f07- --reporter=json --outputFile=/tmp/f07-red.V2YqbK/npm-test.json
    npm run test:seguridad -- f07- --reporter=json --outputFile=/tmp/f07-red.V2YqbK/test-seguridad.json
    npm run typecheck
    openspec validate --all --strict
    git diff --check
    ```

    | Archivo | Proyecto habitual | Proyecto de seguridad | Aprobadas | Fallidas |
    | --- | --- | --- | ---: | ---: |
    | `tests/unit/f07-autorizacion.test.ts` | `unitarios` | `seguridad-graphql` | 0 | 9 |
    | `tests/unit/f07-resenas.test.ts` | `unitarios` | `seguridad-graphql` | 0 | 18 |
    | `tests/resolvers/f07-resenas.test.ts` | `resolvers` | `seguridad-graphql` | 0 | 25 |
    | `tests/integration/f07-resenas.test.ts` | `http` | `seguridad` | 10 | 20 |
    | **Total en cada ejecución** | | | **10** | **72** |

    Ambos comandos de pruebas ejecutaron los 82 casos y devolvieron código 1 por los fallos RED. Cero casos omitidos. No hubo errores de preparación, DB ni puertos. Typecheck, OpenSpec estricto y la comprobación de espacios pasaron.

    | Criterio | Aprobadas | Fallidas | Resultado observado sobre el SHA base |
    | --- | ---: | ---: | --- |
    | F07-CA-01 | 0 | 3 | `resenas` se rechaza durante la validación y la introspección de `Resena` devuelve `null`. La fixture SQL admite la fila con cuatro nulos. |
    | F07-CA-02 | 0 | 12 | Falta el guarda para los cinco casos directos. Sin `crearResena` no se alcanza el resolver, ni se registra el autor o se devuelve el error de sesión esperado. El caso del argumento `autor` se rechaza en el campo ausente. |
    | F07-CA-03 | 0 | 23 | Faltan el esquema Zod de reseñas para 18 casos y `crearResena` para los cinco casos de documento, coerción y validación de dominio. |
    | F07-CA-04 | 0 | 16 | El guarda aún falta para tres casos directos. El SDL sin `eliminarResena` impide ejecutar los casos de roles e ID y comprobar el borrado y la fila inexistente. |
    | F07-CA-05 | 0 | 10 | La ausencia de `resenas` produce HTTP 400 de validación del documento antes de la paginación. No se llega al límite de S28 ni al SELECT paginado. |
    | F07-CA-06 | 0 | 4 | Falta el guarda para la lectura viva directa. En HTTP se rechaza el documento antes de ejecutar la secuencia que contiene operaciones F07. La sesión revocada no escribe y el intento de borrado deja la fila intacta, pero ambos se rechazan en validación sin llegar a autorización. |
    | F07-CA-07 | 10 | 4 | Regresiones aprobadas en REST, transporte y Apollo. Los cuatro casos que requieren `crearResena` fallan en validación del documento antes del alta sin token REST, la coerción, la validación del resolver o el fallo del servicio en producción. |

    **Regresiones aprobadas (F07-CA-07).** Contrato REST de listado público, alta y borrado con token válido y validación existente (1 caso). Rechazo REST de POST y DELETE con token ausente o inválido (4 casos). Rechazos GraphQL en el router por origen ajeno, origen `null`, tipo de medio no JSON y método GET, sin invocar Apollo (4 casos). Prevención CSRF comprobada directamente en la instancia real de Apollo, sin pasar por el router (1 caso).

    ## 2. GREEN

    - [x] 2.1 Incorporar el SDL revisado, generar tipos y completar la proyección de `Resena` y la tipificación de histórico. Verificar campos públicos, fecha UTC, texto y nulos con F07-CA-01.
    - [x] 2.2 Conectar `resenas` con los servicios y el paginador compartido. Aplicar página parametrizada a la consulta ordenada y preservar la llamada REST sin página. Verificar F07-CA-05 y la regresión GET de F07-CA-07.
    - [x] 2.3 Reutilizar el guarda acordado con F06 o incorporarlo y ejecutar sus pruebas unitarias directas de 1.8. Validar y crear usando el autor vigente de F08, conservar el texto y reutilizar la inserción existente. Verificar F07-CA-02, F07-CA-03 y los casos de creación serial de F07-CA-06.
    - [x] 2.4 Implementar la eliminación autorizada, con validación de ID y uso del borrado parametrizado. Verificar F07-CA-04 y el caso de cambio de rol de F07-CA-06.
    - [x] 2.5 Reejecutar los siete criterios sobre el mismo RED y registrar los resultados por criterio, junto con las comprobaciones de error público y coexistencia de F07-CA-07.

    ### Evidencia GREEN — 2026-12-08

    - GREEN se ejecutó sobre el commit RED `1b8396d99358072c467a398a925f7bf5acb3542f` en `feat/f07-implementacion`, con las pruebas y la configuración de Vitest de ese commit intactas.
    - Se reutilizó P04 en `127.0.0.1:5434`. `pg_isready` y una consulta de lectura confirmaron PostgreSQL 16.15, base `origen_test`, marca P04, rol `origen_test_app` con permisos acotados y la fixture F04 `199/99` deshabilitada.
    - La ejecución filtrada de `npm test -- f07- --reporter=json --outputFile=/tmp/f07-green-especifica-1b8396d.json` aprobó **82 de 82 casos**, con cero fallos y cero omisiones. Las 10 regresiones del RED siguieron aprobadas.

    | Criterio | Aprobadas | Verificación |
    | --- | ---: | --- |
    | F07-CA-01 | 3 | Lectura pública y proyección de campos, nulos, texto literal y fecha UTC. |
    | F07-CA-02 | 12 | Autor de sesión, roles habilitados, rechazo sin sesión y sin entrada de autor. |
    | F07-CA-03 | 23 | Límites, Unicode, preservación del texto, tipos y puntajes, con errores públicos controlados. |
    | F07-CA-04 | 16 | Borrado ADMIN, rechazo antes de consultar, ID canónico y fila inexistente. |
    | F07-CA-05 | 10 | Orden descendente, límites S28 y paginación parametrizada en PostgreSQL. |
    | F07-CA-06 | 4 | Identidad viva en el guarda, mutaciones seriales y revocación. |
    | F07-CA-07 | 14 | Coexistencia REST, controles CSRF por transporte y errores públicos de producción. |

    ### Contrato compartido de autorización

    F06, F09 y S30 pueden importar `exigirRol` de `src/graphql/autorizacion.ts`. Su firma es `exigirRol(contexto: ContextoGraphQL, ...roles: Rol[]): UsuarioSesion`. Cada invocación lee `contexto.usuario` en el momento de ejecutar el resolver y devuelve esa identidad si su rol persistido está en la lista explícita de roles admitidos. La ausencia de sesión emite `UNAUTHENTICATED` con «Necesitás iniciar sesión.». Una identidad con rol excluido emite `FORBIDDEN` con «No tenés permisos para esta operación.». Usar el guarda al inicio de cada resolver o campo protegido, antes de la validación de dominio y del acceso a los servicios.

    ## 3. Verificación integrada

    - [x] 3.1 Ejecutar `npm run codegen` y repetirlo para verificar una salida reproducible. Ejecutar `npm run typecheck` y `npm test` sobre P04 verificado, incluidas las regresiones F01, F02 y F08.
    - [x] 3.2 Ejecutar `npm run test:seguridad` y `npm run check:security`. Confirmar el descubrimiento de F07, el guardado de texto literal y la continuidad de los controles vigentes de sesión, CSRF, alias, profundidad, costo, batching, tamaño de cuerpo y errores de producción.
    - [x] 3.3 Ejecutar `openspec validate --all --strict` y `git diff --check`. Registrar comandos, cantidades reales y limitaciones antes de la revisión.

    ### Resultados de verificación integrada

    | Comando | Resultado |
    | --- | --- |
    | `npm run codegen` (dos ejecuciones) | Ambas correctas. El SHA-256 de `src/graphql/generated/resolvers-types.ts` fue idéntico, `0b0e3996d2f3e265979a0c364fb65c78ac1d72df987ac4b396cb05c95e19306a`. |
    | `npm run typecheck` | Correcto. |
    | `npm test -- --reporter=json --outputFile=/tmp/f07-green-integrada-1b8396d.json` | 45 archivos, 323 pruebas aprobadas, 0 fallidas, 0 omitidas. Incluye F01, F02, F07 y F08. |
    | `npx --no-install vitest list --filesOnly --project seguridad --project seguridad-graphql f07-` | Los cuatro archivos F07 se descubrieron en sus proyectos aprobados. |
    | `npm run test:seguridad -- --reporter=json --outputFile=/tmp/f07-green-seguridad-1b8396d.json` | 29 archivos, 246 pruebas aprobadas, 0 fallidas, 0 omitidas. Incluye los 82 casos F07. |
    | `npm run check:security` | 37 de 37 controles críticos aprobados. Siguen pendientes las recomendaciones AUTH-13 y CFG-05, fuera de F07. |
    | `openspec validate --all --strict` | 13 elementos válidos, 0 fallidos. |
    | `git diff --check` | Correcto. Las pruebas RED y la configuración de Vitest coinciden con el commit RED. |

    Durante la coexistencia se conservan las rutas REST de reseñas. La migración de sus consumidores corresponde a C04 y C05. El retiro de las rutas legadas con publicación de autor arbitrario y borrado sin autorización por rol sigue a cargo de C08.

    ## Workflow follow-up

    - C08 debe retirar las rutas REST de reseñas. Su verificación integrada comprueba que se han retirado `POST /api/comentarios` y `DELETE /api/comentarios/:id`, que permitían publicar con autor arbitrario y eliminar sin autorización por rol.

## Integración de F05 con F07 — 2026-12-08

Se verificó el merge en curso de `origin/dev` (`a0886422d493ac8104234d126d8490b97b7e1827`) sobre `feat/f07-implementacion` (`89b75e0d86162b13c0cef7be6dc8854984b06519`). La resolución existente de `Query.ts` conserva `pedido` y `resenas`. El SDL integrado conserva las firmas y los tipos de ambos cambios.

La suite del resolver F05 se detenía antes de ejecutar casos. Al importar `Query.ts`, el servicio real de comentarios cargaba `db.ts` y `config.ts`, que exige `TEST_DATABASE_URL`. Se añadió un mock de `comentarios.listar` en esa suite para conservar su aislamiento. Las expectativas originales se conservaron. Los casos HTTP de ambos cambios usaron exclusivamente P04 verificado en `127.0.0.1:5434`, con PostgreSQL 16.15, base `origen_test`, rol `origen_test_app` y fixture F04.

| Comando | Resultado |
| --- | --- |
| `env -u TEST_DATABASE_URL npx --no-install vitest run --project resolvers tests/resolvers/f05-seguimiento.test.ts` | Reprodujo el fallo de importación antes del ajuste. Después del mock, aprobó los 10 casos sin configurar la base. |
| `npm run codegen` | Correcto. Reprodujo el archivo generado ya presente, SHA-256 `8659dbe94e570d62a60c9cd26cf12e22af6e3603a881f004aa4c0f94eb3099e6`. |
| `npm run typecheck` | Correcto. |
| `npm test -- --reporter=json --outputFile=/tmp/f05-f07-merge-integrada-89b75e0.json` | 48 archivos y 349 casos aprobados, incluidos los 26 de F05 y los 82 de F07. Cero fallos y omisiones. |
| `npm run test:seguridad -- --reporter=json --outputFile=/tmp/f05-f07-merge-seguridad-89b75e0.json` | 29 archivos y 246 casos aprobados, incluidos los 82 de F07. Cero fallos y omisiones. |
| `npm run check:security` | 37 de 37 controles críticos aprobados. Continúan las dos recomendaciones previas, AUTH-13 y CFG-05. |
| `openspec validate --all --strict` | 13 elementos válidos, incluido el seguimiento de pedidos consolidado. |
| `git diff --check`, `git diff --cached --check` y `git diff HEAD --check` | Correctos. El índice previo y el merge en curso se conservaron. |

Las comprobaciones no detectaron incompatibilidades adicionales.

## Integración de F06 con F05 y F07 — 2026-12-08

Se inició el merge de `origin/dev` (`15d3834884f4785170015027c55e5fe840431ebe`, PR #59) sobre `feat/f07-implementacion` (`b7115c3f96cf43879ececf017d3644d99bb79623`). Se resolvieron los cuatro conflictos en el guarda de autorización, las dos raíces de resolvers y el SDL. La comparación del SDL contra ambos padres confirmó que se conservaron las firmas, tipos y nulabilidad, incluidas la consulta de seguimiento de F05, la cola y transición de F06 y las tres operaciones de F07.

`src/graphql/autorizacion.ts` conserva una única función `exigirRol(contexto: Pick<ContextoGraphQL, 'usuario'>, ...roles: Rol[]): UsuarioSesion`. Este tipo admite el contexto completo y el contexto mínimo que provee identidad. Cada llamada lee `contexto.usuario` y mantiene los códigos y mensajes de ambos contratos. Las suites F05 y F06 de resolvers pasaron con sus mocks existentes y sin exportar `TEST_DATABASE_URL` en la terminal. Se conservaron las expectativas y las especificaciones de F05, F06 y F07.

### Estado de P04 y comprobación de la migración

En `127.0.0.1:5434` se confirmó PostgreSQL 16.15, la marca de P04, la fixture F04, el rol operativo restringido y cero pedidos con estados incompatibles. La restricción validada de F06 todavía no está presente en ese destino. El rol operativo carece de acceso al registro de migraciones y `sudo -n` solicitó autenticación interactiva para el rol de preparación. La actualización del P04 habitual queda pendiente con el siguiente comando aprobado, desde la raíz del repositorio.

```bash
sudo -u postgres psql -X -p 5434 -d origen_test -f tests/db/actualizar-f06.sql
```

En un clúster descartable PostgreSQL 16 con F04 se ejecutó dos veces el script aprobado `tests/db/actualizar-f06.sql` con el rol de preparación. Se confirmó el registro único de `002-f06-estados`, la restricción validada y los permisos acotados del rol operativo. Los 151 casos de F05, F06 y F07 pasaron juntos en ese destino migrado. Se cerró y retiró el clúster descartable.

### Resultados

| Verificación | Resultado |
| --- | --- |
| `env -u TEST_DATABASE_URL npx --no-install vitest run --project resolvers tests/resolvers/f05-seguimiento.test.ts tests/resolvers/f06-cola.test.ts` | 21 de 21 aprobadas. |
| `npm run codegen` (dos ejecuciones) y `npm run typecheck` | Correctos. SHA-256 estable de Codegen `684a9c7adeaad962145148cd86f52c0981732fb5179c9a682a3d985921ca42a9`. |
| `npm test` en P04 habitual | 392 aprobadas en 53 archivos, incluidas 26 de F05, 43 de F06 y 82 de F07. Incluye la prueba F06 de migración sobre un clúster de prueba propio. |
| `npm run test:seguridad` en P04 habitual | 246 aprobadas en 29 archivos. |
| `npm test -- f05- f06- f07-` en el P04 descartable actualizado | 151 aprobadas en 12 archivos. |
| `npm run test:smoke:docker` | 1 aprobada con base nueva, puerto efímero y proyecto aislado. Se retiraron los contenedores, la red y el volumen de prueba. |
| `npm run check:security` | 37 de 37 controles críticos aprobados. Siguen las recomendaciones previas AUTH-13 y CFG-05. |
| `openspec validate --all --strict` | 13 elementos válidos. |
| `git diff --check`, `git diff --cached --check` y `git diff HEAD --check` | Correctos. |

Las suites indicadas terminaron con cero fallos y cero omisiones. El merge quedó resuelto en el índice y abierto para revisión y commit manual.

## Integración con S30, F10 y la SPEC de C07 — 2026-12-08

Merge abierto de `origin/dev` (`a14e08d0c692b8f27014b3522e646712429e3ef1`) sobre `feat/f07-implementacion` (`7666b957bca0792c3785e6daddb67cc514a56720`, con F06 consolidada). Se conservó la versión exacta de `dev` para `exigirRol`, `soloPersonal`, `ROLES_PERSONAL`, el contexto, los loaders, las proyecciones sensibles y los servicios de pedidos, mesas y catálogo. Se alineó con `dev` el formato previo del error de `Query.pedido`. El SDL conserva los campos de S30 y agrega solo las operaciones y el tipo de F07 sobre el SDL de `dev`.

Se preservaron las pruebas y expectativas de ambas ramas. El único mock de F05 respecto a `dev` es el que ya estaba en `b7115c3`: simula `comentarios.listar` para impedir que la importación del resolver de consultas cargue `db.ts` en la suite aislada. Los patrones de descubrimiento de F07 en Vitest se conservaron.

`npm ci --no-audit --no-fund` instaló 626 paquetes, incluido DataLoader 2.2.3, con el manifiesto y el lockfile de `dev`. Dos ejecuciones de `npm run codegen` produjeron el mismo SHA-256, `046b6586238c7b10ca07e1eee2dc3fb50ed5b3050a60dd5a1f8757338157d1b5`.

### Verificación en el P04 habitual actualizado

Tras la ejecución manual del script F06 se verificó en lectura `127.0.0.1:5434`, PostgreSQL 16.15, la marca de P04 y la fixture F04. La restricción `pedidos_estado_valido` está validada para los cinco estados, hay cero pedidos incompatibles y el rol operativo sigue sin acceso al registro de migraciones.

| Comando | Resultado |
| --- | --- |
| `env -u TEST_DATABASE_URL npx --no-install vitest run --project resolvers tests/resolvers/f05-seguimiento.test.ts` | 10 de 10 aprobadas. Se conserva el aislamiento de la suite. |
| `npm test -- f05- f06- f07- f10- s30-` | 18 archivos, 171 aprobadas. F05 26, F06 43, F07 82, F10 8 y S30 12. |
| `npm test` | 59 archivos, 412 aprobadas. |
| `npm run test:seguridad` | 32 archivos, 258 aprobadas, incluidas las 82 de F07 y las 12 de S30. |
| `npm run typecheck` | Correcto. |
| `npm run test:smoke:docker` | 1 aprobada. Se usaron un puerto efímero y un proyecto aislado. Se retiraron sus contenedores, red y volumen. |
| `npm run check:security` | 37 de 37 controles críticos aprobados. Se mantienen las dos recomendaciones preexistentes, AUTH-13 y CFG-05. |
| `openspec validate --all --strict` | 14 elementos válidos, incluida la SPEC activa de C07. |
| `git diff --check`, `git diff --cached --check`, `git diff --check HEAD` y `git diff --check origin/dev` | Correctos. 19 archivos con diferencias respecto a `origin/dev`. |

Las suites terminaron con cero fallos y cero omisiones. La comparación con ambos padres confirmó que se conservaron las pruebas y que las diferencias de producción respecto a `origin/dev` corresponden a F07. El merge sigue abierto para revisión y commit manual.

## Última integración con dev — 2026-12-08

El merge local `dd0fbb4` incorporó `origin/dev` en `5388fe8`. Los resultados de esta sección corresponden a la verificación manual informada para esa integración.

| Verificación | Resultado |
| --- | --- |
| `npm test` | 423 pruebas aprobadas en 61 archivos. |
| `npm run test:seguridad` | 258 pruebas aprobadas en 32 archivos. |
| `npm run check:security` | 37 controles críticos aprobados. |
| `openspec validate --all --strict` | 14 elementos válidos. |
| `npm run typecheck` | Aprobado. |

F07 reutiliza la implementación definitiva de `exigirRol` de F06 y S30 en `src/graphql/autorizacion.ts`. `crearResena` y `eliminarResena` llaman al guarda compartido, que lee la identidad vigente de `contexto.usuario`.
