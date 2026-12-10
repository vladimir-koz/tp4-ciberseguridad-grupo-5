# Tareas — C08 Retiro de REST legado

## 1. RED y regresiones sobre la base aprobada

- [x] 1.1 Tras revisar e integrar la SPEC, registrar SHA base, rama, identidad P04, PostgreSQL, puertos y comandos. Levantar Chromium únicamente mediante E03/Playwright existentes. Usar uploads temporales propios y conservar servicios ajenos.
- [x] 1.2 C08-CA-01. Probar con Supertest la tabla completa de rutas retiradas y sus métodos, con y sin sesión y, cuando corresponda, con token válido de ADMIN y origen propio. Verificar no escritura ni nueva cookie. Comprobar el SDL sin diagnóstico y la continuidad de salud, sitio, panel, barra, GraphQL y archivos estáticos. Verificar que la ruta definitiva conserva códigos, autorización, origen, token, límites y archivo válido servido.
- [x] 1.3 C08-CA-02. Completar el mapeo por aserción de la matriz original de pruebas y la cobertura individual 1–32. Ejecutar los equivalentes ya existentes y escribir solo los casos que falten. Ejercer los casos migrados por GraphQL con datos aislados y comprobar valores y efectos del contrato, no solo un rechazo genérico.
- [x] 1.4 C08-CA-02. Fijar casos positivos y negativos del checker para las fuentes que cambian, con fixtures estáticas, cobertura crítica comparable y código de salida. Descubrir los casos migrados en los proyectos Vitest destinados a seguridad.
- [x] 1.5 Ejecutar RED con el legado montado. Registrar por criterio fallos efectivos, regresiones aprobadas y problemas de entorno. Fijar las expectativas nuevas y las regresiones de negocio/seguridad antes de modificar código productivo. Conservar los tests originales hasta acreditar el reemplazo.

### Evidencia RED

- SPEC aprobada en PR #85. Base de `feat/retirar-rest` `dbbe80153bd2224eadfaf609a169e99ef49fd218`. Linux, Node 24.14.0, PostgreSQL 16.16 y Chromium instalado. Se comprobó la escucha de P04 en `127.0.0.1:5434`; el banco HTTP verifica el destino antes de tocar datos y limpia el directorio de uploads propio. E2E usa E03 descartable.
- `npm test -- --reporter=dot --reporter=json --outputFile.json=/tmp/c08-red/final-general.json`: **727 aprobados, 34 fallidos, 761 totales**, en 83 archivos. Pasaron todos los 714 casos anteriores. La selección inicial sirvió para verificar el banco. La corrida final incluye las variantes de los casos originales y referencias válidas para las rutas de detalle.
- `npm run test:seguridad -- --reporter=dot --reporter=json --outputFile.json=/tmp/c08-red/final-seguridad.json`: **428 aprobados, 34 fallidos, 462 totales**, en 42 archivos. Pasaron los 415 casos anteriores. Los 34 fallos nuevos coinciden con la suite general.
- `vitest list --project seguridad --project seguridad-graphql c08`: **47 casos nuevos**, en los tres archivos previstos. La opción preliminar `--list` sobre el comando `vitest run` no está soportada por esta versión; se usó el subcomando `list`.
- `npm run typecheck`, checker actual **37/37 críticos** (dos recomendaciones preexistentes), Chromium por `npm run test:e2e` **6/6**, OpenSpec estricto **24/24** y `git diff --check` aprobados.

| Criterio | Regresiones aprobadas | Fallos RED reales |
| --- | --- | --- |
| C08-CA-01 | 2. Salud, sitio, panel, barra, GraphQL, SDL sin diagnóstico y subida definitiva protegida con CSP. | 28. Las rutas legadas continúan montadas; devuelven resultados o rechazos de los handlers/guardas existentes en lugar de 404. Hubo cookies emitidas o limpiadas y cambios en BD o archivos en los casos válidos de escritura. Los cambios se limitaron al banco P04 y sus uploads temporales. |
| C08-CA-02 | 11. Diez recorridos GraphQL de equivalencia y el checker base. El [inventario](evidencia-equivalencia.md) vincula las 57 aserciones fuente con casos de negocio y seguridad vigentes. Las pruebas originales siguen activas; la sustitución definitiva de sus dependencias REST corresponde a GREEN. | 6. El checker no detecta los cinco cambios estáticos en CSRF-01, AUTH-04, AUTH-14, CFG-03 y CFG-04; además falla su comprobación positiva cuando en la copia temporal se quita el router de diagnóstico. |

## 2. GREEN

- [ ] 2.1 C08-CA-01. Retirar los mounts enumerados, el alias de imágenes y la emisión REST del token. Conservar salud, GraphQL y estáticos. Mantener el upload exclusivamente en su ruta definitiva con parser y guardas propios. Comprobar contratos, efectos y precedencia de rechazo.
- [ ] 2.2 C08-CA-02. Sustituir llamadas REST en fixtures y pruebas integradas por operaciones GraphQL equivalentes. Tras verificar cada reemplazo, retirar casos de convivencia, helpers obsoletos y archivos de pruebas duplicados. Registrar toda sustitución por aserción. Preservar escenarios existentes de sesión, autorización, CSP, E03, F10 y S25–S32.
- [ ] 2.3 C08-CA-02. Redirigir el checker a fuentes efectivas, conservando los 37 controles críticos y las dos recomendaciones. Eliminar código sin consumidores solo después de revisar referencias y probar que no afecta servicios ni validaciones reutilizadas.
- [ ] 2.4 Completar ambas pruebas focalizadas sin modificar expectativas RED para obtener un resultado favorable. Cualquier contradicción contractual requiere revisión de la SPEC antes de cambiar los tests.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar pruebas focalizadas, `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run check:security`, `npm run test:e2e`, `openspec validate --all --strict` y `git diff --check`. Verificar descubrimiento, resultados, limpieza y fallos de checker sobre fixtures negativos. Comprobar el healthcheck Docker en el proyecto aislado previsto cuando el entorno esté disponible, sin intervenir servicios existentes.
- [ ] 3.2 Comprobar el alcance final de puertos y rutas, la igualdad del SDL y Codegen, la lista de operaciones activas, las expectativas RED intactas y la cobertura de los 57 casos originales y fallas 1–32. Anotar comandos, conteos reales, pendientes y resultados por criterio.
- [ ] 3.3 Tras revisión de GREEN, archivar con evidencia y actualizar los propósitos transitorios de las especificaciones consolidadas. Dejar D03, D04, D05 y E06 en su flujo previsto.
