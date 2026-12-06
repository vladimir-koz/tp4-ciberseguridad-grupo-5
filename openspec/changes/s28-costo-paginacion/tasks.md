# Tareas S28

Las casillas corresponden a la implementación posterior a la revisión de la spec y a la integración de S27. Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes del código que lo resuelve. Si un caso ya pasa con el comportamiento previo (por ejemplo, la aceptación de una operación dentro del presupuesto), registrarlo como regresión con su resultado real.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| S28-CA-01 | `S28-CA-01 pondera el costo por cardinalidad con alias, fragments, variables y valores por defecto` | Unitario |
| S28-CA-02 | `S28-CA-02 rechaza el costo excedido con TOO_MANY_REQUESTS sin ejecutar y ejecuta la versión dentro del presupuesto` | Resolvers con `executeOperation` |
| S28-CA-03 | `S28-CA-03 mantiene la cola de la barra y la consulta de F10 dentro del presupuesto` | Unitario |
| S28-CA-04 | `S28-CA-04 aplica valores por defecto y bordes de limit y offset` | Unitario |
| S28-CA-05 | `S28-CA-05 rechaza paginación fuera de rango en listas anidadas con BAD_USER_INPUT sin ejecutar` | Resolvers con `executeOperation` |
| S28-CA-06 | `S28-CA-06 responde 400 TOO_MANY_REQUESTS a la introspección costosa y 200 a la de S27 en POST /graphql` | HTTP con Supertest |

## 1. Pruebas en rojo

- [ ] 1.1 Confirmar sobre `dev` actualizado que S27 está integrado (regla de profundidad, `opcionesDeValidacion` y selección de suites) y que `zod` está disponible; si no lo está, agregar `zod@4.1.12` fijado coordinando el lockfile con Vladimir. Verificar con `npm ls zod graphql @apollo/server`.
- [ ] 1.2 Extender `tests/fixtures/s27-esquema.ts` con argumentos `estado`, `limit` y `offset` en `Query.pedidos` y `Mesa.pedidos`, y con las operaciones de la barra, F10 y costo excedido del diseño, sin modificar las operaciones de S27. Verificar que `npx vitest run tests/unit/s27-profundidad.test.ts` sigue pasando y que `validate` con `specifiedRules` acepta las operaciones nuevas.
- [ ] 1.3 Escribir `tests/unit/s28-paginacion.test.ts` con S28-CA-04 parametrizado con `test.each` sobre los bordes de la spec, afirmando valores efectivos, código `BAD_USER_INPUT` y ausencia del valor en el mensaje. Ejecutar y registrar el fallo real (módulo `validaciones/paginacion.ts` inexistente).
- [ ] 1.4 Escribir `tests/unit/s28-costo.test.ts` con S28-CA-01 y S28-CA-03 sobre `calcularCosto`, con los valores esperados calculados a mano (incluidos 2.642 de la barra, 2.941 de F10 y la selección por `operationName`). Ejecutar y registrar el fallo real.
- [ ] 1.5 Escribir `tests/resolvers/s28-costo.test.ts` con S28-CA-02 y S28-CA-05: `ApolloServer` con el esquema del fixture, `...opcionesDeValidacion`, `plugins: [pluginLimiteDeCosto()]` y resolvers espía. Afirmar código, `http.status` 400, ausencia de `data` y cero llamadas en los rechazos, y `data` en la versión dentro del presupuesto. Ejecutar y registrar el fallo real.
- [ ] 1.6 Escribir `tests/integration/s28-costo.test.ts` con S28-CA-06 sobre `crearAplicacion()` y Supertest, como F01-CA-01. Afirmar HTTP 400, `TOO_MANY_REQUESTS`, mensaje sin eco ni costo y sin `data` para la introspección de 16.422, y HTTP 200 con `data` para la de 1.222. Ejecutar y registrar el fallo real del caso costoso (hoy responde 200) y la regresión del otro.

## 2. Implementación en verde

- [ ] 2.1 Implementar `src/graphql/validaciones/paginacion.ts` (constantes, `esquemaPaginacion` y `leerPaginacion` con conversión a `BAD_USER_INPUT`), sin `any`. Verificar que `npx vitest run tests/unit/s28-paginacion.test.ts` pasa.
- [ ] 2.2 Implementar en `src/graphql/seguridad.ts` `COSTO_MAXIMO` y `calcularCosto` con la fórmula, la cardinalidad por `limit` efectivo o 20, `__typename` en 0, alias, fragments memoizados y corte temprano. Verificar que `npx vitest run tests/unit/s28-costo.test.ts` pasa.
- [ ] 2.3 Implementar `pluginLimiteDeCosto` (coerción de variables, validación de paginación antes del costo, errores con `extensions.http.status` 400) y registrarlo en `src/app.ts::crearAplicacion`. Verificar que pasan `tests/resolvers/s28-costo.test.ts` y `tests/integration/s28-costo.test.ts` sin modificar las pruebas de la fase roja.
- [ ] 2.4 Si F02 ya está integrado, hacer que el resolver de `productos` use `leerPaginacion` y agregar a la prueba de resolvers de S28 una regresión con `productos(limit: 51)` que responda `BAD_USER_INPUT`. Si F02 no está integrado, dejar esta tarea para la regresión de F02 y registrarlo en el PR.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run codegen` y confirmar que no hay diferencias en `src/graphql/generated/`. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales, incluidas las regresiones de F01, S27 y TP4.
- [ ] 3.2 Ejecutar `openspec validate s28-costo-paginacion --strict` y `git diff --check`, y comparar los tests con el commit RED para confirmar que no se modificaron expectativas.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante. El acuerdo grupal sobre `limit` 20/50, `offset` 10.000, presupuesto 5.000 y HTTP 400 queda registrado en esa revisión.
- PR de implementación hacia `dev` después de S27 (y de F02 para la tarea 2.4), con enlace a la spec, SHA RED/GREEN, CA cubiertos y resultados. Archivar con `openspec archive s28-costo-paginacion` después de archivar S27.
- F02, F06, F07, F09 y S30 usan `leerPaginacion` en sus listas. C02, C05 y C07 respetan los rangos; C07 pide hasta 20 pedidos por estado.
- F10 reutiliza la operación de 20 pedidos de este cambio en su medición SQL; E05 ejercita la de la barra.
- Registrar la reflexión de la falla 28 en `SEGURIDAD-GRAPHQL.md` (D05) con estos tests como evidencia.
