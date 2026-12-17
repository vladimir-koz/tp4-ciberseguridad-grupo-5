# Tareas E03 — Reset y siembra para pruebas E2E

## 1. RED

- [x] 1.1 Registrar la aprobación de la SPEC y el SHA base. Verificar PostgreSQL 16, sus binarios nativos y el puerto aislado en Linux. Provisionar los destinos descartables del banco RED y verificar los permisos del rol operativo. La coordinación del setup Playwright y la comprobación de Windows se transfieren a E05.
- [x] 1.2 E03-CA-01 · En `tests/resolvers/e03-esquema.test.ts`, probar la fábrica real en test, desarrollo y producción. Verificar presencia y firma de las dos mutaciones en test, rechazo de argumentos extra, ausencia efectiva fuera de test y conservación de los errores públicos y la política de introspección. Registrar como regresión todo control que ya pase.
- [x] 1.3 E03-CA-02 · En `tests/unit/e03-protecciones.test.ts`, cubrir la selección de URL, credencial ausente o errónea y precondiciones de identidad y privilegios con dobles de prueba. Verificar cero escrituras ante identidad, permisos, inventario o esquema incompatibles. En integración, comprobar que el entrypoint real no abre el puerto ni llama a la carga demo con un destino descartable incompatible. Con un destino válido, verificar la escucha explícita en loopback, el estado listo y tablas de fixtures vacías antes de llamar a reset y seed. Cubrir como regresión el arranque ordinario.
- [x] 1.4 E03-CA-03 y E03-CA-04 · En `tests/integration/e03-reset-seed.test.ts`, probar dos resets, limpiar filas relacionadas en el orden de claves foráneas y conservar mesas, permisos y secuencias. Después del seed comparar el catálogo y los dos usuarios por claves funcionales, consultar precios y verificar login real y roles. Repetir los pares y comprobar las tablas vacías de pedidos, ítems y reseñas. Crear por API el pedido de referencia para verificar $17.220 y estado inicial sin incluirlo en el seed.
- [x] 1.5 E03-CA-05 y E03-CA-06 · En la suite de integración, probar seed fuera de orden y fallos controlados en reset y seed tras una primera escritura. Verificar rollback, error normalizado, liberación de recursos y recuperación con un nuevo par. Comprobar que las cookies previas pierden identidad en GraphQL y REST solo tras commit y que el siguiente login crea una sesión válida.
- [x] 1.6 E03-CA-07 · En la suite de integración, tomar la reserva de P04 en una conexión separada, provocar contención y comprobar el rechazo sin DML. Verificar que otra base descartable puede preparar sus datos y que el primer destino vuelve a estar disponible al liberar la reserva. Probar el contrato de inicio y cierre, incluido cierre repetido y limpieza de procesos y directorio propios ante una preparación fallida.
- [x] 1.7 Habilitar el proyecto Vitest acotado para la integración E03. Comprobar que usa el clúster descartable, incluido el arranque y cierre ante fallo, y que la suite se descubre sin el setup HTTP compartido. Ejecutar los siete criterios sobre el SHA previo a GREEN y registrar comandos, causas reales de fallos y regresiones por criterio. Usar la aplicación existente y dobles únicamente donde el caso lo requiera.

### Evidencia RED — 2026-12-08

- Rama `feat/e03-implementacion`, SHA base `ac364e6c9d21fde6baace2d53d0cf755c2347367`, merge del PR #67. La SPEC de E03 y la tarea 1.1 de E05 definen un único setup Playwright compartido. Queda pendiente confirmar con E04 y E05 quién agrega esa configuración y el comando `test:e2e`. La verificación local de 1.1 se completó, pero la casilla conserva ese pendiente de coordinación.
- Linux, Node.js 24.14.0, Vitest 4.1.12 y PostgreSQL 16.15. Se comprobó `pg_config --version --bindir`, las versiones de `initdb`, `pg_ctl` y `psql` y la disponibilidad de puertos efímeros de loopback antes de escribir las pruebas. Se reutilizaron el patrón nativo de F06 y `tests/db/preparar.sql`.
- El proyecto dedicado `e03` incluye solo la integración E03. El proyecto `http` excluye ese archivo para que `tests/setup-http.ts` no reserve ni limpie P04 habitual por esta prueba. Los clústeres fueron propios, creados con TCP de loopback, credenciales efímeras, PostgreSQL 16 y el rol operativo P04. Se verificaron la restricción F06, la mesa deshabilitada F04 y los permisos del rol operativo. No se usó P04 habitual.
- La sonda de test registra el host solicitado por el entrypoint real y fuerza loopback en el enlace de la prueba, incluso cuando el arranque RED todavía no lo especifica. Se eliminaron los clústeres, procesos y directorios propios al cerrar. El caso del lanzador reutilizable espera el futuro módulo `tests/fixtures/entorno-e2e.ts` y comprueba su contrato de apertura y cierre.
- No se ejecutó Windows. El uso de binarios nativos y el cierre del banco RED se verificaron en Linux. La visibilidad efectiva de E03 en test y el contrato del lanzador quedan pendientes del GREEN.

```bash
npx --no-install vitest list --filesOnly --project unitarios --project resolvers --project http --project e03 e03-
env -u TEST_DATABASE_URL npx --no-install vitest run --project unitarios --project resolvers --project e03 e03- --reporter=json --outputFile=/tmp/e03-red-ac364e6-final.json
npm run typecheck
openspec validate --all --strict
git diff --check
```

Vitest descubrió una suite en cada proyecto `unitarios`, `resolvers` y `e03`, y ninguna de E03 en `http`. La corrida final ejecutó **36 casos**, con **11 aprobados**, **25 fallos RED esperados** y **0 omisiones**. Devolvió código 1 por las expectativas funcionales pendientes. No hubo fallos de infraestructura en la corrida final. TypeScript, OpenSpec estricto y la comprobación de espacios pasaron.

| Criterio | Aprobados | Fallos RED | Resultado observado |
| --- | ---: | ---: | --- |
| E03-CA-01 | 4 | 4 | Desarrollo y producción carecen de las mutaciones y S25 bloquea la introspección en producción. También faltan en el SDL de test. Los casos de argumentos adicionales fallan en la ubicación porque GraphQL rechaza primero el campo ausente. |
| E03-CA-02 | 6 | 10 | P04 ya rechaza cinco URL incompatibles y el arranque ordinario carga sus datos demo. El perfil E2E aún escucha con el argumento ordinario y el entrypoint inicializa una base descartable incompatible antes de abrir HTTP. Las mutaciones ausentes impiden llegar a los controles de credencial, marca, permisos o inventario. |
| E03-CA-03 | 0 | 1 | `resetear` no existe y las filas relacionadas siguen presentes tras ambos intentos. |
| E03-CA-04 | 0 | 2 | GraphQL rechaza el primer reset y no se llega al seed, a los logins sembrados ni al pedido de referencia. |
| E03-CA-05 | 0 | 3 | El HTTP 400 de validación impide la comprobación de tablas vacías y que el servicio alcance las fallas de escritura controladas. Los datos permanecen intactos y no se alcanza el rollback de E03. |
| E03-CA-06 | 0 | 3 | Los SID iniciales son válidos. Las operaciones de preparación se rechazan antes de un commit o rollback de E03. La prueba de rollback comprueba que el SID previo sigue siendo válido antes de detectar el error de validación del campo ausente. |
| E03-CA-07 | 1 | 2 | El banco RED retira su clúster y directorio al cerrar dos veces. Las mutaciones ausentes impiden ejecutar ambos preparadores. El lanzador reutilizable E03 todavía no existe. |

Los 11 casos aprobados incluyen 10 regresiones del producto existente y una comprobación del banco RED. Las pruebas RED quedaron separadas de la infraestructura HTTP compartida. La incorporación del proyecto dedicado a la ejecución habitual de `npm test` se verifica en la sección 3.

## 2. GREEN

- [x] 2.1 Componer SDL y resolvers test solo en ese entorno. Generar tipos comunes y de test con Codegen. Añadir la credencial de preparación y mantener el control de origen y el formato de errores. Verificar E03-CA-01 y el rechazo de credenciales de E03-CA-02 con la fábrica real.
- [x] 2.2 Extraer y reutilizar el verificador P04, verificar esquema e inventario con el cliente de la transacción, cerrar la reserva y aplicar la limpieza DML en orden. Verificar el rechazo protegido, el reset repetible, el rollback y la contención de E03-CA-02, E03-CA-03, E03-CA-05 y E03-CA-07.
- [x] 2.3 Sembrar catálogo y cuentas con el mismo cliente de transacción y activar la revocación de sesiones tras commit. Incorporar el perfil E2E con verificación del destino antes de habilitar HTTP, escucha en loopback y carga demo omitida. Entregar `iniciarEntornoE2E()` con el procedimiento P04 nativo y cierre de recursos. Verificar E03-CA-02 y el recorrido de E03-CA-04 a E03-CA-07. Mantener las pruebas RED y registrar los resultados por criterio.

### Evidencia GREEN — 2026-12-08

- Rama `feat/e03-implementacion`, base RED `19652e009d4135a57ebe379d8a4ebde58b5ae4e9`. Los tres archivos de casos E03 coinciden con el commit RED.
- El SDL de test y sus resolvers se componen únicamente en test. La autorización del ejecutor precede a la adquisición de la conexión. E03 y el banco HTTP comparten el verificador efectivo y la clave de reserva de P04.
- Reset y seed usan el mismo cliente durante cada transacción. Las cinco tablas se limpian en el orden de referencias. El seed restaura usuarios con bcrypt y reutiliza la inserción de catálogo. Cada commit confirmado invalida las sesiones del proceso.
- El entrypoint E2E verifica el destino antes de escuchar en loopback y omite la carga demo. El lanzador reutiliza el clúster nativo del banco RED y obtiene el puerto por IPC del entrypoint real. Se comprobó el cierre repetido y, en una verificación separada, se forzó la salida del hijo antes del anuncio del puerto mediante una precarga temporal. El helper rechazó el arranque y retiró el clúster y los temporales propios.

| Criterio | Aprobadas | Resultado comprobado |
| --- | ---: | --- |
| E03-CA-01 | 8 | SDL de test, firmas, validación de argumentos y ausencia de E03 fuera de test. |
| E03-CA-02 | 16 | Credencial, rechazo del destino y de permisos o inventario incompatibles, arranque en loopback sin carga demo y regresión del arranque ordinario. |
| E03-CA-03 | 1 | Reset repetible que conserva mesas y secuencias. |
| E03-CA-04 | 2 | Catálogo y cuentas reproducibles y pedido de referencia por $17.220. |
| E03-CA-05 | 3 | Rechazo de siembra fuera de orden, rollback de reset y seed y recuperación posterior. |
| E03-CA-06 | 3 | Revocación tras commit y conservación de sesiones ante rollback. |
| E03-CA-07 | 3 | Reserva, aislamiento entre clústeres y cierre repetible del entorno. |
| **Total** | **36** | **Cero fallos y cero omisiones.** |

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run codegen` dos veces y comprobar reproducibilidad de las dos salidas. Ejecutar `npm run typecheck` y verificar el caso de Codegen F01 sobre sus tipos comunes.
- [x] 3.2 Ejecutar las suites E03 y comprobar el descubrimiento de su proyecto dedicado en `npm test`. Ejecutar `npm test`, `npm run test:seguridad` y `npm run check:security` con destinos de prueba verificados. Confirmar las regresiones de transporte, límites, sesiones y autorización, así como el funcionamiento conjunto de F04, F06 y F08 tras el seed.
- [x] 3.3 Ejecutar el smoke Docker aislado, OpenSpec estricto y la comprobación del diff. Verificar y registrar el ciclo de vida de E03 en Linux. Documentar en el README el provisionamiento, el proceso hijo y el consumo del helper de inicio y cierre. La verificación en Windows queda a cargo de E05.

### Resultados integrados en Linux

Linux, Node.js 24.14.0, Vitest 4.1.12 y PostgreSQL 16.15. Se ejecutaron las suites con `TEST_DATABASE_URL` de un clúster descartable creado por `crearP04E03()`, y el proyecto E03 creó sus propios destinos. Se verificó la retirada de los directorios y procesos propios al final. El P04 habitual quedó fuera de las corridas.

| Comando | Resultado |
| --- | --- |
| `npm test -- e03- --reporter=json --outputFile=/tmp/e03-green-19652e0-focalizada.json` | 36 aprobadas en 3 archivos. |
| `npm test -- --reporter=json --outputFile=/tmp/e03-green-19652e0-integrada.json` | 459 aprobadas en 64 archivos, incluidas las 36 de E03 y la prueba F01 de reproducibilidad de Codegen. |
| `npm run test:seguridad -- --reporter=json --outputFile=/tmp/e03-green-19652e0-seguridad.json` | 258 aprobadas en 32 archivos. |
| `npm run codegen` dos veces y `npm run typecheck` | Correctos. Las dos salidas son reproducibles. Los tipos comunes coinciden con RED y los de test tienen SHA-256 `65adcef6c0531e53c1990ac281263b1da54eeeae5ab65cc8e8f582a22decb4d7`. |
| `npm test -- e03- f01-codegen` | Verificación final del conjunto E03 y F01 Codegen, 37 aprobadas. |
| `npm run check:security` | 37 de 37 controles críticos. Se mantienen las recomendaciones previas AUTH-13 y CFG-05. |
| `npm run test:smoke:docker` | 1 aprobada con puerto efímero y proyecto aislado. Se retiraron sus contenedores, red y volumen. |
| `openspec validate --all --strict` y `git diff --check` | 16 elementos válidos. Comprobación de espacios correcta. |

Las suites terminaron con cero fallos y cero omisiones. El README documenta los prerrequisitos y el contrato de inicio, preparación y cierre para el setup común. Queda pendiente verificar el ciclo de vida en Windows y acordar quién integra el setup Playwright de E04 y E05. La casilla 3.3 se conserva abierta por Windows.

## Cierre de E03 — 2026-12-08

El GREEN está registrado en `822999b`. La suite específica de E03 y la verificación final junto a Codegen de F01 confirman las mismas **36 pruebas de E03 aprobadas en Linux**, en tres archivos, con cero fallos y cero omisiones. Se usaron clústeres PostgreSQL 16.15 descartables propios. Se conservan la evidencia RED/GREEN y las demás verificaciones integradas registradas arriba.

## Workflow follow-up

- **Conrado, en E05**: verificar en Windows el ciclo completo del helper E03, incluido el arranque, el cierre repetido y la limpieza de su PostgreSQL 16 descartable. Windows queda pendiente. La evidencia de E03 corresponde a Linux.
- **Conrado, en E05**: incorporar y coordinar con E04 la única configuración Playwright compartida y el comando `test:e2e`, usando el contrato de preparación de E03 documentado en el README. La configuración y los recorridos de navegador pertenecen a E04 y E05.
