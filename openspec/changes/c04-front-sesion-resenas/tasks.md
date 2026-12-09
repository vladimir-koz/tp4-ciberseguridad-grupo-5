# Tareas C04 — Sesión y reseñas del sitio público

## 1. RED

- [x] 1.1 Registrar el PR y SHA de SPEC revisada e integrada. Crear rama de implementación desde `dev` actualizado, verificar los contratos F07/F08 y comprobar la identidad efectiva de P04 antes de usar Supertest.
- [x] 1.2 C04-CA-01 a CA-03 · En `tests/unit/c04-sesion-resenas-web.test.ts` usar la entrada pública, el DOM mínimo compartido y `fetch` simulado. Cubrir `yo` vigente, nulo y fallido, login con credenciales originales, rechazos controlados y cierre verdadero o incierto. Verificar bloqueo simultáneo, borrado de contraseña, reconciliación con `yo`, borrador y listado público.
- [x] 1.3 C04-CA-04 · Comprobar la lectura sin sesión y nulos históricos, páginas de 20, orden, deduplicación, página corta y tope de `offset`. Simular error inicial y en continuación y comprobar que se conserva la última lista y se reintenta la página correspondiente.
- [x] 1.4 C04-CA-05 y CA-06 · Probar texto original en los bordes Unicode, blancos y puntaje, autor obtenido de F07 y publicación única. Simular vencimiento, rechazo de dominio, datos parciales con errores, respuesta inválida y red. Verificar borrador intacto, ausencia de reintento automático y recarga vigente tras éxito. Cubrir descarte de una página anterior tras publicar y recuperación de la lista.
- [x] 1.5 C04-CA-07 · Migrar solo los casos de convivencia de reseñas REST en `tests/unit/c02-catalogo-web.test.ts` y `tests/unit/c03-pedido-web.test.ts`. Conservar las demás aserciones y las regresiones HTTP REST de F07/F08. En `tests/integration/c04-sesion-resenas.test.ts` comprobar la página pública bajo CSP y el recorrido real de `yo`, login, alta con autor de sesión, lista pública y logout sobre P04.
- [x] 1.6 Ejecutar los casos de C04 y las regresiones relacionadas sobre la base previa a GREEN. Registrar comandos, fallos funcionales por criterio, aprobaciones previas y cualquier incidencia del banco. Fijar las pruebas y fixtures en el commit RED.

### Evidencia RED

- SPEC `f4b90758b13e0d21e55e4aea86a0a2b76a2236ad` integrada mediante PR #75. Base `982ba60c5bd447f30e542232cbe338e457a5c45a`, rama `feat/front-sesion-resenas`.
- P04 en `127.0.0.1:5434` confirmado por `esDestinoP04` y PostgreSQL 16.15. Se comprobaron permisos restringidos del rol operativo, el esquema de comentarios y la restricción de F06. Las pruebas HTTP reutilizan la preparación y limpieza de P04.
- Se extendió el fixture DOM compartido para representar los nuevos campos y se mantuvieron operativos los controles heredados durante RED. Las únicas expectativas anteriores que cambiaron pertenecen a los dos casos de reseñas REST en las suites de interfaz C02 y C03. Las pruebas de backend y las demás aserciones se compararon con la base y permanecen iguales.

```bash
npx --no-install vitest run --project unitarios --project http \
  c04- tests/unit/c02-catalogo-web.test.ts tests/unit/c03-pedido-web.test.ts f07-resenas f08-
npm run typecheck
openspec validate --all --strict
git diff --check
```

| Criterio | Fallos observados |
| --- | --- |
| C04-CA-01 | Dos casos web fallaron porque el formulario sigue disponible sin identidad confirmada y todavía acepta el autor manual. La comprobación HTTP compartida con CA-07 detectó la ausencia de acceso por POST y el campo de autor heredado. |
| C04-CA-02 | Siete fallaron porque la vista aún no consulta `yo` ni procesa el inicio de sesión, los rechazos de F08 o una confirmación incierta. |
| C04-CA-03 | Cuatro fallaron porque faltan el cierre en la vista, la reserva del intento y la relectura de identidad. |
| C04-CA-04 | Cuatro fallaron porque la vista lee el listado REST sin el control paginado, los casos nulos ni la recuperación de C01. |
| C04-CA-05 | Ocho fallaron porque el formulario conserva el envío REST y no ejecuta los controles ni la renovación previstos. |
| C04-CA-06 | Seis fallaron porque la vista no alcanza los errores GraphQL simulados ni recupera la sesión vencida. |
| C04-CA-07 | El caso web falló por el uso de REST y la ausencia de operaciones de sesión. El caso HTTP compartido se contó en CA-01. |

La corrida final dio **119 aprobadas y 35 fallidas en 154 casos**. C04 aportó 34 casos nuevos con 33 fallos RED y una regresión aprobada. La regresión HTTP de F07/F08 ejecutó con la misma cookie la identidad, el inicio, la publicación con autor de sesión, la lectura pública y el cierre, y verificó el rechazo al publicar después del cierre. También fallaron las dos expectativas de interfaz migradas de C02 y C03. Sus otras 42 pruebas y 76 pruebas de F07/F08 pasaron. TypeScript, OpenSpec estricto y el diff pasaron. Ningún fallo final fue de infraestructura.

## 2. GREEN

- [x] 2.1 Integrar los controles de acceso y publicar la identidad confirmada por F08 con C01. Implementar cierre, bloqueo de mutaciones concurrentes, estado de identidad incierta y relectura controlada. Verificar C04-CA-01 a CA-03.
- [x] 2.2 Migrar lista y alta a F07. Implementar lectura paginada, nulos históricos, renderizado literal y recuperación sin perder el borrador. Preservar contenido y resultado de catálogo, carrito y pedido. Verificar C04-CA-04 a CA-07.
- [x] 2.3 Revisar el diff contra la SPEC y los contratos F07/F08. Confirmar que todos los archivos de pruebas y fixtures fijados en el commit RED permanezcan idénticos.

## 3. Verificación integrada

- [x] 3.1 Ejecutar las pruebas específicas, regresiones de C02/C03/F07/F08 y `npm run typecheck` y `npm test`. Registrar descubrimiento de las suites, resultados y destinos.
- [x] 3.2 Ejecutar `npm run test:seguridad`, `npm run check:security`, `npm run test:e2e`, `openspec validate --all --strict` y `git diff --check`. Reutilizar P04 y el entorno descartable E03 con Playwright compartido. Registrar resultados y limitaciones reales.

### Evidencia GREEN e integrada

- RED publicado en `0802cc40275d254c63955aca0700accbc99e43b5`. Se compararon byte a byte los cuatro archivos de pruebas y el fixture de ese commit. El diff de GREEN en `tests/` quedó vacío. Las cinco operaciones nombradas del módulo nuevo validaron contra el SDL real. El backend, SDL, Codegen, dependencias y Playwright conservaron su contenido.
- El módulo público usa la sesión real con F08 y la cookie administrada por el servidor. Reconcilia resultados inciertos con `yo`, bloquea mutaciones simultáneas y conserva el borrador ante errores o vencimiento de sesión. F07 registra el autor efectivo. El texto se envía íntegro y el navegador lo representa como texto. Los nulos históricos se omiten en la representación y, si aparece un puntaje histórico fuera del rango de altas, se muestra su valor registrado.
- La lista pública aplica S28, conserva las últimas filas válidas y descarta páginas obsoletas al refrescar. Catálogo, carrito, comprobante de C03 y rutas REST de servidor conservaron su flujo. Para HTTP se reutilizó P04 verificado. E03 y E05 usaron instancias PostgreSQL 16 descartables con puertos propios.

```bash
npx --no-install vitest run --project unitarios --project resolvers --project http c04- c02- c03- f07- f08-
npm run typecheck
npm test
npm run test:seguridad
npm run check:security
npm run test:e2e
openspec validate --all --strict
git diff --check
git diff --exit-code 0802cc4 -- tests
```

| Verificación | Resultado observado |
| --- | --- |
| C04 | 34 de 34 casos en 2 archivos. Se cubrieron los siete criterios. |
| C04, C02, C03, F07 y F08 | 205 de 205 en 15 archivos. |
| TypeScript | Aprobado. |
| Suite general | 550 de 550 en 71 archivos. |
| Seguridad | 258 de 258 en 32 archivos. |
| Checklist estático | 37 de 37 controles críticos. Permanecen los avisos preexistentes `AUTH-13` y `CFG-05`. |
| E05 | 2 de 2 recorridos Chromium con Playwright compartido. |
| Navegador C04 | Comprobación puntual con Chromium en clúster descartable E03. Acceso de fixture, reseña de autor de sesión con texto literal y cierre correctos, sin errores de página, CSP ni solicitudes REST de reseñas o sesión. E04 conserva la aceptación integral. |
| OpenSpec y diff | 19 de 19 antes del archivo y `git diff --check` aprobado. |

## Workflow follow-up

- Publicar RED y GREEN como commits separados con `git ci-ia`. Archivar cuando las tareas estén verificadas, consolidar las especificaciones y publicar el archivo por separado. El PR de implementación hacia `dev` requiere revisión de otro integrante antes del merge commit.
- E04 conserva la aceptación integral en navegador con el banco existente. C06 conserva su propio seguimiento público y puede reutilizar el ID visible de C03 una vez integradas las dependencias.
