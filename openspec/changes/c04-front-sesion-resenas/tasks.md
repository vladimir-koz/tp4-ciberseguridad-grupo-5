# Tareas C04 — Sesión y reseñas del sitio público

## 1. RED

- [ ] 1.1 Registrar el PR y SHA de SPEC revisada e integrada. Crear rama de implementación desde `dev` actualizado, verificar los contratos F07/F08 y comprobar la identidad efectiva de P04 antes de usar Supertest.
- [ ] 1.2 C04-CA-01 a CA-03 · En `tests/unit/c04-sesion-resenas-web.test.ts` usar la entrada pública, el DOM mínimo compartido y `fetch` simulado. Cubrir `yo` vigente, nulo y fallido, login con credenciales originales, rechazos controlados y cierre verdadero o incierto. Verificar bloqueo simultáneo, borrado de contraseña, reconciliación con `yo`, borrador y listado público.
- [ ] 1.3 C04-CA-04 · Comprobar la lectura sin sesión y nulos históricos, páginas de 20, orden, deduplicación, página corta y tope de `offset`. Simular error inicial y en continuación y comprobar que se conserva la última lista y se reintenta la página correspondiente.
- [ ] 1.4 C04-CA-05 y CA-06 · Probar texto original en los bordes Unicode, blancos y puntaje, autor obtenido de F07 y publicación única. Simular vencimiento, rechazo de dominio, datos parciales con errores, respuesta inválida y red. Verificar borrador intacto, ausencia de reintento automático y recarga vigente tras éxito. Cubrir descarte de una página anterior tras publicar y recuperación de la lista.
- [ ] 1.5 C04-CA-07 · Migrar solo los casos de convivencia de reseñas REST en `tests/unit/c02-catalogo-web.test.ts` y `tests/unit/c03-pedido-web.test.ts`. Conservar las demás aserciones y las regresiones HTTP REST de F07/F08. En `tests/integration/c04-sesion-resenas.test.ts` comprobar la página pública bajo CSP y el recorrido real de `yo`, login, alta con autor de sesión, lista pública y logout sobre P04.
- [ ] 1.6 Ejecutar los casos de C04 y las regresiones relacionadas sobre la base previa a GREEN. Registrar comandos, fallos funcionales por criterio, aprobaciones previas y cualquier incidencia del banco. Fijar las pruebas y fixtures en el commit RED.

## 2. GREEN

- [ ] 2.1 Integrar los controles de acceso y publicar la identidad confirmada por F08 con C01. Implementar cierre, bloqueo de mutaciones concurrentes, estado de identidad incierta y relectura controlada. Verificar C04-CA-01 a CA-03.
- [ ] 2.2 Migrar lista y alta a F07. Implementar lectura paginada, nulos históricos, renderizado literal y recuperación sin perder el borrador. Preservar contenido y resultado de catálogo, carrito y pedido. Verificar C04-CA-04 a CA-07.
- [ ] 2.3 Revisar el diff contra la SPEC y los contratos F07/F08. Confirmar que todos los archivos de pruebas y fixtures fijados en el commit RED permanezcan idénticos.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar las pruebas específicas, regresiones de C02/C03/F07/F08 y `npm run typecheck` y `npm test`. Registrar descubrimiento de las suites, resultados y destinos.
- [ ] 3.2 Ejecutar `npm run test:seguridad`, `npm run check:security`, `npm run test:e2e`, `openspec validate --all --strict` y `git diff --check`. Reutilizar P04 y el entorno descartable E03 con Playwright compartido. Registrar resultados y limitaciones reales.

## Workflow follow-up

- Publicar RED y GREEN como commits separados con `git ci-ia`. Archivar cuando las tareas estén verificadas, consolidar las especificaciones y publicar el archivo por separado. El PR de implementación hacia `dev` requiere revisión de otro integrante antes del merge commit.
- E04 conserva la aceptación integral en navegador con el banco existente. C06 conserva su propio seguimiento público y puede reutilizar el ID visible de C03 una vez integradas las dependencias.
