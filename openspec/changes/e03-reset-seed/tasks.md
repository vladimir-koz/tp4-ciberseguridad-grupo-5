# Tareas E03 — Reset y siembra para pruebas E2E

## 1. RED

- [ ] 1.1 Registrar la revisión de la SPEC y el SHA base. Confirmar con E04 y E05 el contrato de ejecución y quién incorpora la única configuración Playwright y el comando `test:e2e`. Verificar los prerrequisitos del procedimiento Linux y Windows, incluidos PostgreSQL 16, binarios nativos y puerto aislado. El banco RED provisiona sus destinos descartables con los scripts P04 y verifica los permisos del rol operativo.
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

- [ ] 2.1 Componer SDL y resolvers test solo en ese entorno. Generar tipos comunes y de test con Codegen. Añadir la credencial de preparación y mantener el control de origen y el formato de errores. Verificar E03-CA-01 y el rechazo de credenciales de E03-CA-02 con la fábrica real.
- [ ] 2.2 Extraer y reutilizar el verificador P04, verificar esquema e inventario con el cliente de la transacción, cerrar la reserva y aplicar la limpieza DML en orden. Verificar el rechazo protegido, el reset repetible, el rollback y la contención de E03-CA-02, E03-CA-03, E03-CA-05 y E03-CA-07.
- [ ] 2.3 Sembrar catálogo y cuentas con el mismo cliente de transacción y activar la revocación de sesiones tras commit. Incorporar el perfil E2E con verificación del destino antes de habilitar HTTP, escucha en loopback y carga demo omitida. Entregar `iniciarEntornoE2E()` con el procedimiento P04 nativo y cierre de recursos. Verificar E03-CA-02 y el recorrido de E03-CA-04 a E03-CA-07. Mantener las pruebas RED y registrar los resultados por criterio.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run codegen` dos veces y comprobar reproducibilidad de las dos salidas. Ejecutar `npm run typecheck` y verificar el caso de Codegen F01 sobre sus tipos comunes.
- [ ] 3.2 Ejecutar las suites E03 y comprobar el descubrimiento de su proyecto dedicado en `npm test`. Ejecutar `npm test`, `npm run test:seguridad` y `npm run check:security` con destinos de prueba verificados. Confirmar las regresiones de transporte, límites, sesiones y autorización, así como el funcionamiento conjunto de F04, F06 y F08 tras el seed.
- [ ] 3.3 Ejecutar `npm run test:smoke:docker` en un proyecto aislado para comprobar el arranque ordinario con el SDL común. Registrar `openspec validate --all --strict`, `git diff --check`, comandos y resultados, y comprobar el ciclo de vida E03 en Linux y Windows, registrando el entorno y el resultado de cada ejecución. Documentar en el README el provisionamiento, el comando del proceso hijo, el inicio y cierre del helper y su consumo desde el setup Playwright compartido. Los recorridos y la configuración única de Playwright se prueban en E04 y E05.
