# Tareas de S26

| Criterio | Cobertura prevista |
| --- | --- |
| S26-CA-01 | `tests/unit/s26-alias.test.ts`. Bordes cinco y seis, fragments, niveles anidados, reutilización, directivas, alias de `__typename` y operación seleccionada. |
| S26-CA-02 | `tests/unit/s26-intentos-login.test.ts`. Fallos, éxitos, independencia por IP, expiración y limpieza de entradas inactivas con reloj y programador controlados. |
| S26-CA-03 | `tests/resolvers/s26-alias.test.ts` y `tests/integration/s26-alias.test.ts`. Instancias con la configuración real y espías. Verificar HTTP, error público y ausencia de resolvers y reservas. |
| S26-CA-04 | `tests/unit/s26-intentos-login.test.ts`. Barreras para reservas concurrentes, excepción, finalización tardía y liquidación única. |
| S26-CA-05 | `tests/integration/s26-intentos-login.test.ts`. Ruta REST real y Apollo de pruebas con la misma instancia de cuota. Alternancia, bloqueos y ejecución serial observada con variantes sintéticas anulable y no anulable. |
| S26-CA-06 | `tests/integration/s26-intentos-login.test.ts`. Contrato REST, cabeceras estándar de límite, `Retry-After` solo en 429 y regresiones vigentes de autenticación y fuerza bruta. |
| S26-CA-07 | `tests/integration/s26-alias.test.ts` y suites vigentes de F01, S27, S28, S29, S31 y S32. |

## 1. RED

- [ ] 1.1 Anotar el SHA inicial. Usar las decisiones ratificadas de límite y rechazo y el alcance de `req.ip` para el despliegue directo. Verificar P04, PostgreSQL 16, el rol restringido y los puertos antes de las pruebas HTTP.
- [ ] 1.2 Escribir CA-01 y CA-03. Cubrir fragments nombrados e inline, expansión repetida bajo selecciones distintas, directivas, anidación y documentos con varias operaciones. En el esquema controlado demostrar cero llamadas de resolvers, reservas y autenticador al rechazar. En la fábrica real probar el HTTP, el código y el mensaje con el SDL vigente. Afirmar el resultado válido de CA-07 y conservar los casos existentes de transporte.
- [ ] 1.3 Escribir CA-02 y CA-04 con reloj, programador y promesas controladas. Afirmar el borde de quince minutos, el quinto fallo, la liberación por éxito, la independencia por IP y la última plaza concurrente. Verificar limpieza de IP inactiva sin otra solicitud, cancelación del programador al cerrar, conservación de pendientes al vencer y finalizaciones tardías sin dobles efectos.
- [ ] 1.4 Escribir CA-05 y CA-06 con el login REST real y un esquema de prueba que invoque el adaptador GraphQL compartido. Observar reservas y autenticaciones en ambas direcciones de alternancia. Ejercitar la variante sintética anulable y la propagación de nulos en la no anulable, con cero reservas para los campos posteriores que GraphQL no ejecutó. Verificar los cuatro estados REST, las cabeceras `RateLimit-*`, los segundos de reinicio, `Retry-After` solo en el bloqueo, sesión y rechazos anteriores al login.
- [ ] 1.5 Ejecutar los casos nuevos y los de REST ya existentes sobre el mismo SHA antes de modificar producción. Registrar comandos, resultados y causa real por criterio. Clasificar lo que ya pasa como regresión. Cerrar RED antes de iniciar GREEN.

```sh
npm exec -- vitest run --project unitarios --project resolvers --project http \
  tests/unit/s26-alias.test.ts tests/unit/s26-intentos-login.test.ts \
  tests/resolvers/s26-alias.test.ts tests/integration/s26-alias.test.ts \
  tests/integration/s26-intentos-login.test.ts tests/auth.test.ts
npm exec -- vitest run --project seguridad \
  tests/seguridad-fuerza-bruta.test.ts tests/seguridad-login.test.ts
```

## 2. GREEN

- [ ] 2.1 Integrar la medición acotada en la fase de operación seleccionada. Mantener S27, la ruta de coerción, la paginación y el costo de S28, y el formateador de S31. Verificar CA-01, CA-03 y CA-07.
- [ ] 2.2 Implementar la instancia compartida por proceso, el reloj controlable, las reservas por IP y la limpieza automática sin retener recursos que impidan el cierre. Adaptar el login REST y proveer el adaptador GraphQL para F08. Preservar credenciales, respuestas públicas, cabeceras, sesiones y CSRF. Verificar CA-02, CA-04, CA-05 y CA-06.
- [ ] 2.3 Reejecutar los comandos RED con las mismas expectativas y registrar resultados por criterio. Confirmar que el SDL de producción conserva sus operaciones y que el único resolver sintético permanece en el banco de pruebas.

## 3. Verificación integrada

- [ ] 3.1 Verificar que el listado de Vitest para los proyectos de `npm run test:seguridad` incluye los cinco archivos nuevos de S26, dos en `seguridad` y tres en `seguridad-graphql`. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar la ejecución de S26 y las regresiones F01, S27–S29, S31, S32 y de login REST. Registrar resultados y fallos observados.
- [ ] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Documentar para F08 el adaptador, la política por IP, el código de bloqueo y el límite de lo verificado con el esquema controlado.

```sh
npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql s26-
```
