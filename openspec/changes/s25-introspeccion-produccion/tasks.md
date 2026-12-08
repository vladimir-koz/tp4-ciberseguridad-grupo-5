# Tareas de S25

| Criterio | Cobertura prevista |
| --- | --- |
| S25-CA-01 | `tests/resolvers/s25-introspeccion.test.ts` y `tests/integration/s25-introspeccion.test.ts`. Ambos campos en los tres modos, con resolver de dominio observado en el rechazo de producción. |
| S25-CA-02 | `tests/integration/s25-introspeccion.test.ts`. GET y HEAD públicos con Supertest, solicitud directa a la instancia de Apollo y POST válido de control. |
| S25-CA-03 | `tests/integration/s25-introspeccion.test.ts`. Consulta y mutación reales por POST JSON de producción, incluyendo `__typename`. |
| S25-CA-04 | `tests/integration/s25-introspeccion.test.ts` y regresiones S31. Mensaje público, código, extensiones y ausencia de eco. |
| S25-CA-05 | Descubrimiento de ambos archivos en los proyectos de `npm run test:seguridad`. |

## 1. RED

- [ ] 1.1 Confirmar revisión de S25 y versiones fijadas de Apollo y GraphQL. Confirmar F01, S27 y S31 integradas. Registrar el SHA, verificar el P04, PostgreSQL 16, rol restringido y puertos antes de las pruebas HTTP. Aislar los modos de la fábrica manteniendo el destino de pruebas.
- [ ] 1.2 Escribir S25-CA-01 y S25-CA-04. Probar por separado `__schema` y `__type` en desarrollo, test y producción. Afirmar los rechazos HTTP de producción, cero llamadas al resolver de dominio, ausencia de `data` y el contrato público de los dos errores. Probar consultas dentro de los límites para distinguir el rechazo nativo de introspección de uno de profundidad o costo.
- [ ] 1.3 Escribir S25-CA-02. Comprobar el contrato público GET/HEAD con `Accept: text/html` y un espía de paso a Apollo. Verificar además que la misma instancia de producción rechaza la entrega de HTML al pedir la landing directamente. Usar una cabecera de preflight en la comprobación directa para evitar un rechazo previo por CSRF. Afirmar un POST válido como control.
- [ ] 1.4 Escribir S25-CA-03. Comprobar `__typename` en una consulta de identidad autenticada y en una mutación de cierre. Verificar que el POST legítimo ejecuta los resolvers y que se conserva el resultado de la sesión.
- [ ] 1.5 Ejecutar los dos archivos en sus proyectos y verificar S25-CA-05 con el listado de ambos proyectos de seguridad, seguido de la ejecución filtrada. Registrar los resultados reales por criterio. Los comportamientos de introspección nativa y rechazo de GET/HEAD que ya pasen se documentan como regresiones. Completar RED antes de cambiar `src/app.ts`.

```sh
npm exec -- vitest run --project resolvers --project http \
  tests/resolvers/s25-introspeccion.test.ts tests/integration/s25-introspeccion.test.ts
npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql s25-
npm run test:seguridad -- s25-
```

## 2. GREEN

- [ ] 2.1 Configurar la opción nativa `introspection` y el plugin `ApolloServerPluginLandingPageDisabled()` de producción en la fábrica. Preservar la configuración de transporte, los límites y el formateador único. Reejecutar las pruebas RED con sus expectativas originales.
- [ ] 2.2 Registrar los resultados de S25-CA-01 a S25-CA-05. Confirmar que la disponibilidad de `__typename` y de consultas y mutaciones legítimas se verificó con el SDL real.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar descubrimiento de S25, regresiones de transporte F01 y S31, y casos de introspección en test de S27/S28. Registrar resultados y fallos reales.
- [ ] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Confirmar que no cambiaron el SDL, Codegen, las dependencias ni las especificaciones de Conrado.
