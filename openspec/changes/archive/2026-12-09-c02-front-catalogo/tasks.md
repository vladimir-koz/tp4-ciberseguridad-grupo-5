# Tareas C02 — Catálogo y carrito del sitio público

## 1. RED

- [x] 1.1 Registrar la SPEC revisada, el SHA base y la conformidad con la proyección aditiva `Producto.descripcion`. Verificar el entorno P04 si se ejecutan pruebas HTTP con PostgreSQL. Mantener el banco E03/E05 para recorridos de navegador.
- [x] 1.2 C02-CA-01 y C02-CA-06 · En `tests/unit/c02-catalogo-web.test.ts`, simular el catálogo GraphQL y accionar filtros y controles del carrito. Verificar el unitario derivado de la respuesta, la adición a la misma línea, subtotal, total y formato. Al restaurar, cubrir almacenamiento inaccesible, JSON inválido, un valor que no sea arreglo y un arreglo con líneas válidas e inválidas según los campos del diseño. Verificar que se conservan el orden y los valores de las líneas válidas, incluidos un ID numérico de REST y un precio fraccionario. Cubrir el cambio de filtro, la actualización del unitario al agregar de nuevo el mismo ID desde GraphQL, los controles de cantidad y eliminación, e intentar agregar un ID sin producto vigente.
- [x] 1.3 C02-CA-02 · En `tests/resolvers/c02-descripcion-producto.test.ts`, comprobar la proyección real del SDL con café, pastelería y descripción nula según el delta `specs/catalogo-graphql/spec.md`. En la suite web, comprobar la presentación literal de la descripción persistida y la tarjeta con descripción ausente.
- [x] 1.4 C02-CA-03 y C02-CA-04 · En la suite web, verificar las llamadas de C01 y sus variables, el selector de variedades activas y los tres filtros combinados con texto literal. Simular páginas llenas, cortas y vacías, cambios de filtro, repetición de IDs y el borde de `offset: 10000`. Comprobar que no se solicitan páginas fuera de rango y que el resumen distingue un resultado vacío de un conteo parcial.
- [x] 1.5 C02-CA-05 · Con promesas controladas y reloj falso, resolver éxitos y errores atrasados en orden inverso y durante el debounce. Cubrir fallo de red, error GraphQL con HTTP 200 y datos parciales, respuesta inválida y fallo de una página posterior. Verificar que no cambian las tarjetas válidas, sus datos, el resumen ni el carrito persistido y que una respuesta vigente posterior recupera la vista. Cubrir también el fallo independiente de variedades.
- [x] 1.6 C02-CA-07 · Reusar el DOM mínimo de C07 donde corresponda para verificar texto literal de tarjetas, opciones, búsqueda, carrito y mensajes. En `tests/integration/c02-catalogo-web.test.ts`, verificar desde la fábrica real la carga del módulo externo, las cabeceras CSP y las operaciones de catálogo sobre P04 preparado. Conservar las regresiones del envío y las reseñas REST con sus contratos vigentes.
- [x] 1.7 Ejecutar las suites nuevas sobre el SHA previo a GREEN. Registrar el resultado real por criterio, con las regresiones aprobadas y las causas de los fallos. Preservar las pruebas existentes. E04 conserva la aceptación completa en Chromium según el seguimiento de esta SPEC.

### Evidencia RED

- Rama `feat/c02-implementacion` con árbol limpio al inicio. SHA base `4b24d9bcfbbab657ee4aafc263c96d0bf9279386`, coincidente con la referencia local `origin/dev`. Ese commit integra el PR #71, con la SPEC en `e6e54c8`, incluida la ampliación aditiva y anulable `Producto.descripcion: String`.
- PostgreSQL 16.15 y P04 en `127.0.0.1:5434`. El destino de `.env.test` pasó `esDestinoP04` con el rol `origen_test_app`, la marca de pruebas y los permisos restringidos. La comprobación de solo lectura confirmó también la restricción de estados de F06 y la ausencia de permisos de escritura sobre `mesas`. Las suites HTTP usaron la reserva y limpieza de fixtures de `tests/setup-http.ts`.
- El banco web importa la entrada pública real con el DOM mínimo de C07 y simula `fetch` en la frontera de C01. El banco de resolvers usa el SDL común real y simula las filas que devuelve PostgreSQL. La suite HTTP usa Supertest y la fábrica real. E04 conserva la aceptación completa en Chromium con los fixtures compartidos.

```bash
npx --no-install vitest run --project unitarios --project resolvers tests/unit/c02-catalogo-web.test.ts tests/resolvers/c02-descripcion-producto.test.ts --reporter=verbose
npx --no-install vitest run --project http tests/integration/c02-catalogo-web.test.ts tests/pedidos.test.ts tests/integration/f07-resenas.test.ts --reporter=verbose
salida_c02=$(mktemp /tmp/c02-vitest.XXXXXX.json)
npx --no-install vitest run --project unitarios --project resolvers --project http \
tests/unit/c02-catalogo-web.test.ts tests/resolvers/c02-descripcion-producto.test.ts \
tests/integration/c02-catalogo-web.test.ts tests/pedidos.test.ts tests/integration/f07-resenas.test.ts \
--reporter=json --outputFile="$salida_c02"
npm run typecheck
openspec validate --all --strict
git diff --check
```

La ejecución final dio **19 fallos RED esperados y 9 regresiones aprobadas en los 28 casos nuevos**. Las suites existentes sumaron **35 aprobados** (`pedidos.test.ts` 5 de 5 y `f07-resenas.test.ts` 30 de 30), para un total de 44 aprobados y 19 fallidos en cinco archivos.

| Criterio | RED | Regresión aprobada | Causa observada |
| --- | ---: | ---: | --- |
| C02-CA-01 | 1 | 1 compartida con CA-03 | La tarjeta tomó $6.500 del REST simulado en lugar de $7.360 de GraphQL. El servidor real sí devolvió $7.360 para los filtros combinados. |
| C02-CA-02 | 3 | 0 | `Producto.descripcion` está ausente del SDL y la selección devolvió `GRAPHQL_VALIDATION_FAILED`. La tarjeta REST mostró las descripciones propias, pero generó un párrafo vacío para el nulo. |
| C02-CA-03 | 1 | 1 compartida con CA-01 | El sitio usó los orígenes fijos y la lectura REST. El GraphQL real ya aplica los filtros y devuelve solo los orígenes activos. |
| C02-CA-04 | 2 | 0 | Una única lectura REST sin `limit` dejó la lectura en desplazamiento cero. |
| C02-CA-05 | 7 | 1 | El menú publicó respuestas vencidas, incluso durante el debounce, y reemplazó la grilla ante errores. Tampoco consultó variedades ni una segunda página. Como todavía usa REST, los cuatro casos variantes de catálogo observaron la rama REST del banco y no alcanzaron las respuestas GraphQL simuladas. El primer error ya se distingue de una búsqueda vacía. |
| C02-CA-06 | 3 | 5 | Restauró líneas inválidas, conservó nombre y precio anteriores al agregar el mismo ID y permitió agregar un ID fuera de la vista vigente. Aprobaron el almacenamiento inaccesible o inválido, los controles de cantidad y el envío REST con enteros y CSRF. |
| C02-CA-07 | 2 | 2 | La opción dinámica faltó y la página sirvió la entrada como script clásico sin importar C01. Aprobaron CSP, archivos estáticos del mismo origen y el flujo REST de reseñas con CSRF. |

La primera ejecución de TypeScript falló porque faltaba `@playwright/test` en `node_modules`. Se recuperaron `@playwright/test`, `playwright` y `playwright-core` 1.65.2 con `npm pack --ignore-scripts` y se verificó el SHA-512 de cada paquete contra el lockfile antes de restaurarlo localmente. `npm run typecheck` aprobó al repetirlo. OpenSpec estricto aprobó **17 de 17**. `git diff --check` y la comprobación de espacios con `git diff --no-index --check` sobre los tres archivos de pruebas nuevos aprobaron.

## 2. GREEN

- [x] 2.1 Añadir la proyección revisada de descripción, tipar la columna anulable y ejecutar `npm run codegen` para regenerar `src/graphql/generated/resolvers-types.ts` y `src/graphql/generated/resolvers-test-types.ts`. Confirmar la nulabilidad en ambos archivos y que `resetear` y `sembrar` aparecen solo en el de test. Verificar C02-CA-02 y las suites F02/F03 con sus expectativas originales.
- [x] 2.2 Conectar la entrada modular del sitio a C01. Leer variedades, mapear filtros y recorrer páginas con vigencia por generación. Conservar la publicación conjunta de tarjetas y resumen y el manejo de fallos. Verificar C02-CA-03 a C02-CA-05.
- [x] 2.3 Validar las líneas recuperadas del carrito según el diseño y conectar las tarjetas válidas con el carrito persistido y el cálculo de subtotales de presentación. Preservar el DOM seguro, CSP y las funciones REST fuera del alcance. Verificar C02-CA-01, C02-CA-06 y C02-CA-07 con los casos de RED.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run codegen`, guardar una copia de cada salida de 2.1, repetir el comando sin cambiar las entradas y comparar ambas salidas byte a byte con sus copias. Registrar el resultado por archivo. Ejecutar las pruebas específicas de C02, `npm run typecheck` y `npm test`. Verificar F01, C01, F02, F03 y S28 sobre sus contratos actuales.
- [x] 3.2 Ejecutar `npm run test:seguridad`, `npm run check:security` y el `npm run test:e2e` existente para verificar E05 y el banco compartido. Usar los destinos de pruebas autorizados. Ejecutar `openspec validate --all --strict` y `git diff --check`. Registrar comandos, resultados y limitaciones.

### Evidencia GREEN y verificación integrada

La implementación partió del RED `f210951b8915ada055b8d1a0ef034305c250b0db` en `feat/c02-implementacion`. Los tres archivos de pruebas C02 coinciden byte a byte con ese commit. Se restauró el formato Markdown de este archivo conservando el contenido de la evidencia RED.

- `Producto.descripcion: String` proyecta el valor original de la fila, incluido `null`. El tipo persistido admite ese nulo. Codegen lo reflejó en ambas salidas y conservó `resetear` y `sembrar` solo en la de test.
- El menú usa `consultar` de C01 para las dos operaciones nombradas. Recorre páginas de 50 hasta la primera página corta o hasta `offset: 10000`, deduplica por ID en orden de aparición y publica grilla, índice y resumen juntos. El cambio de filtro invalida de inmediato la generación anterior, incluso durante el debounce. Cada lectura tiene su propio aviso y conserva el último resultado válido de su área.
- La restauración conserva las líneas válidas, los IDs numéricos anteriores y los precios fraccionarios guardados. Una nueva adición toma el precio GraphQL de la tarjeta vigente. El módulo conserva el renderizado como texto, la CSP y los recorridos REST de pedidos y reseñas.

```bash
npx --no-install vitest run --project unitarios --project resolvers --project http \
  tests/unit/c02-catalogo-web.test.ts tests/resolvers/c02-descripcion-producto.test.ts \
  tests/integration/c02-catalogo-web.test.ts
npx --no-install vitest run --project resolvers --project http \
  tests/resolvers/f02-catalogo.test.ts tests/integration/f02-regresiones-catalogo.test.ts \
  tests/resolvers/f03-precio.test.ts

c02_codegen=$(mktemp -d)
npm run codegen
cp src/graphql/generated/resolvers-types.ts src/graphql/generated/resolvers-test-types.ts "$c02_codegen/"
npm run codegen
cmp "$c02_codegen/resolvers-types.ts" src/graphql/generated/resolvers-types.ts
cmp "$c02_codegen/resolvers-test-types.ts" src/graphql/generated/resolvers-test-types.ts

npm run typecheck
npm test
npm run test:seguridad
npm run check:security
npx --no-install playwright install chromium
npm run test:e2e
openspec validate --all --strict
git diff --check
```

| Validación | Resultado observado |
| --- | --- |
| C02 | **28 de 28** en 3 archivos. 23 unitarios, 2 de resolvers y 3 HTTP. |
| F02 y F03 | **22 de 22** en 3 archivos, con las expectativas originales. |
| Codegen común | Idéntico byte a byte. SHA-256 `a083e11cffc315ed2585b228772f98cb00b82b5f70703f953403d1e6ddb2a181`. |
| Codegen de test | Idéntico byte a byte. SHA-256 `fccfd3623c4e56c13ac94271dc792e7547d85b1f98fc9e33b9fd1274dbfa695a`. |
| TypeScript | `npm run typecheck` aprobado. |
| Suite general | **487 de 487** en 67 archivos, incluidos F01, C01, F02, F03 y S28. |
| Suite de seguridad | **258 de 258** en 32 archivos. |
| Control estático | **37 de 37** controles críticos. Quedaron los avisos preexistentes `AUTH-13` y `CFG-05`. |
| E05 en Chromium | **2 de 2** con la configuración compartida. E04 conserva la aceptación completa del menú y el carrito en navegador. |
| OpenSpec y diff | **17 de 17** en modo estricto y `git diff --check` aprobado. |

Se verificó P04 en `127.0.0.1:5434` mediante `esDestinoP04`, con PostgreSQL 16.15, restricción F06 validada y rol operativo sin permisos de escritura sobre `mesas`. E03 y E05 usaron clústeres PostgreSQL 16 descartables con puertos loopback efímeros. Para ejecutar E05 se restauró el enlace de la CLI de Playwright en `node_modules/.bin` y se instaló Chromium 159.0.8154.6 con Playwright 1.65.2. Los manifiestos de dependencias y la configuración compartida conservaron sus versiones.

## Workflow follow-up

- E04 incorpora la aceptación completa de C02-CA-01 a su recorrido del cliente, reutilizando `playwright.config.ts`, el setup de E03 y `tests/e2e/fixtures.ts`. Antes de agregar el Espresso Mediano Colombia con los filtros combinados, leer `precio` por el fixture `api`; comparar la tarjeta, el carrito y el total. El envío por GraphQL se comprueba cuando C03 esté integrado.
