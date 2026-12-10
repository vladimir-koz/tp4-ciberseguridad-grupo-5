# Tareas — C08 Retiro de REST legado

## 1. RED y regresiones sobre la base aprobada

- [ ] 1.1 Tras revisar e integrar la SPEC, registrar SHA base, rama, identidad P04, PostgreSQL, puertos y comandos. Levantar Chromium únicamente mediante E03/Playwright existentes. Usar uploads temporales propios y conservar servicios ajenos.
- [ ] 1.2 C08-CA-01. Probar con Supertest la tabla completa de rutas retiradas y sus métodos, con y sin sesión y, cuando corresponda, con token válido de ADMIN y origen propio. Verificar no escritura ni nueva cookie. Comprobar el SDL sin diagnóstico y la continuidad de salud, sitio, panel, barra, GraphQL y archivos estáticos. Verificar que la ruta definitiva conserva códigos, autorización, origen, token, límites y archivo válido servido.
- [ ] 1.3 C08-CA-02. Completar el mapeo por aserción de la matriz original de pruebas y la cobertura individual 1–32. Ejecutar los equivalentes ya existentes y escribir solo los casos que falten. Ejercer los casos migrados por GraphQL con datos aislados y comprobar valores y efectos del contrato, no solo un rechazo genérico.
- [ ] 1.4 C08-CA-02. Fijar casos positivos y negativos del checker para las fuentes que cambian, con fixtures estáticas, cobertura crítica comparable y código de salida. Descubrir los casos migrados en los proyectos Vitest destinados a seguridad.
- [ ] 1.5 Ejecutar RED con el legado montado. Registrar por criterio fallos efectivos, regresiones aprobadas y problemas de entorno. Fijar las expectativas nuevas y las regresiones de negocio/seguridad antes de modificar código productivo. Conservar los tests originales hasta acreditar el reemplazo.

## 2. GREEN

- [ ] 2.1 C08-CA-01. Retirar los mounts enumerados, el alias de imágenes y la emisión REST del token. Conservar salud, GraphQL y estáticos. Mantener el upload exclusivamente en su ruta definitiva con parser y guardas propios. Comprobar contratos, efectos y precedencia de rechazo.
- [ ] 2.2 C08-CA-02. Sustituir llamadas REST en fixtures y pruebas integradas por operaciones GraphQL equivalentes. Tras verificar cada reemplazo, retirar casos de convivencia, helpers obsoletos y archivos de pruebas duplicados. Registrar toda sustitución por aserción. Preservar escenarios existentes de sesión, autorización, CSP, E03, F10 y S25–S32.
- [ ] 2.3 C08-CA-02. Redirigir el checker a fuentes efectivas, conservando los 37 controles críticos y las dos recomendaciones. Eliminar código sin consumidores solo después de revisar referencias y probar que no afecta servicios ni validaciones reutilizadas.
- [ ] 2.4 Completar ambas pruebas focalizadas sin modificar expectativas RED para obtener un resultado favorable. Cualquier contradicción contractual requiere revisión de la SPEC antes de cambiar los tests.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar pruebas focalizadas, `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run check:security`, `npm run test:e2e`, `openspec validate --all --strict` y `git diff --check`. Verificar descubrimiento, resultados, limpieza y fallos de checker sobre fixtures negativos. Comprobar el healthcheck Docker en el proyecto aislado previsto cuando el entorno esté disponible, sin intervenir servicios existentes.
- [ ] 3.2 Comprobar el alcance final de puertos y rutas, la igualdad del SDL y Codegen, la lista de operaciones activas, las expectativas RED intactas y la cobertura de los 57 casos originales y fallas 1–32. Anotar comandos, conteos reales, pendientes y resultados por criterio.
- [ ] 3.3 Tras revisión de GREEN, archivar con evidencia y actualizar los propósitos transitorios de las especificaciones consolidadas. Dejar D03, D04, D05 y E06 en su flujo previsto.
