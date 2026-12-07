# Tareas S27

Las casillas corresponden a la implementación posterior a la revisión de la spec. Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes del código que lo resuelve. Si un caso ya pasa con el comportamiento de F01 (por ejemplo, la aceptación de 6 niveles), registrarlo como regresión con su resultado real.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| S27-CA-01 | `S27-CA-01 acepta 6 niveles y rechaza 7 con selecciones directas` | Unitario |
| S27-CA-02 | `S27-CA-02 aplica el borde 6/7 sobre los campos efectivos de fragments nombrados e inline` | Unitario |
| S27-CA-03 | `S27-CA-03 cuenta la rama más profunda sin que alias ni __typename alteren el límite y rechaza el documento con una operación excedida` | Unitario |
| S27-CA-04 | `S27-CA-04 termina en tiempo acotado ante fragments cíclicos o reutilizados` | Unitario |
| S27-CA-05 | `S27-CA-05 rechaza 7 niveles con GRAPHQL_VALIDATION_FAILED sin ejecutar el resolver y ejecuta 6 niveles` | Resolvers con `executeOperation` |
| S27-CA-06 | `S27-CA-06 responde 400 a la introspección de 7 niveles y 200 a la de 6 en POST /graphql` | HTTP con Supertest |
| S27-CA-07 | `S27-CA-07 acepta las selecciones de la cola de la barra y de F10` | Unitario |

## 1. Pruebas en rojo

- [ ] 1.1 Acordar con Vladimir la selección de suites del diseño (proyecto `seguridad-graphql`, patrones `s2[5-9]`/`s3[0-2]` y script `test:seguridad`) y aplicarla en `vitest.config.mts` y `package.json`. Verificar con `npx vitest list --project seguridad-graphql` y `npx vitest list --project seguridad` que los archivos de S27 aparecen una vez creados.
- [x] 1.2 Crear `tests/fixtures/s27-esquema.ts` con el SDL recursivo controlado (`Query.pedido`, `Query.pedidos`, `Pedido`, `Mesa`, `ItemPedido`, `Producto`, `Variedad`), las operaciones de borde 6/7 del diseño y las selecciones de la barra y F10. Verificar que `buildSchema` y `validate` con `specifiedRules` aceptan todas las operaciones válidas del fixture.
- [x] 1.3 Escribir `tests/unit/s27-profundidad.test.ts` con S27-CA-01, 02, 03, 04 y 07, usando `validate(esquema, documento, [...specifiedRules, limiteDeProfundidad(PROFUNDIDAD_MAXIMA)])` y afirmando el mensaje de la regla, la ausencia de eco del documento y, en CA-04, la ausencia de excepciones y un tiempo de validación acotado. Ejecutar `npx vitest run tests/unit/s27-profundidad.test.ts` y registrar el fallo real (exportaciones inexistentes en `seguridad.ts`).
- [x] 1.4 Escribir `tests/resolvers/s27-profundidad.test.ts` con S27-CA-05: `ApolloServer` con el esquema del fixture y `...opcionesDeValidacion`, resolver espía de `pedido`, `executeOperation` de las operaciones de 7 y 6 niveles. Afirmar código `GRAPHQL_VALIDATION_FAILED`, ausencia de `data` y cero llamadas en el primer caso, y `data` presente en el segundo. Ejecutar y registrar el fallo real.
- [x] 1.5 Escribir `tests/integration/s27-profundidad.test.ts` con S27-CA-06 sobre `crearAplicacion()` y Supertest, con origen y `Content-Type` válidos como F01-CA-01. Afirmar HTTP 400, `GRAPHQL_VALIDATION_FAILED`, mensaje sin eco de la consulta y sin `data` para 7 niveles, y HTTP 200 con `data` para 6. Ejecutar y registrar el fallo real del caso de 7 niveles (hoy responde 200) y la regresión del caso de 6.

## 2. Implementación en verde

- [ ] 2.1 Implementar en `src/graphql/seguridad.ts` `PROFUNDIDAD_MAXIMA` y `limiteDeProfundidad` con la métrica, la memoización por fragment y la defensa contra ciclos del diseño, sin `any`. Verificar que `npx vitest run tests/unit/s27-profundidad.test.ts` pasa completo.
- [ ] 2.2 Exportar `opcionesDeValidacion` (`validationRules` y `maxRecursiveSelections: true`) y expandirlo en la configuración de `ApolloServer` de `src/app.ts::crearAplicacion`. Verificar que pasan `tests/resolvers/s27-profundidad.test.ts` y `tests/integration/s27-profundidad.test.ts`, sin modificar las pruebas de la fase roja.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run codegen` y confirmar que no hay diferencias en `src/graphql/generated/`. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales, incluidas las regresiones de F01 y TP4.
- [ ] 3.2 Ejecutar `openspec validate s27-limite-profundidad --strict` y `git diff --check`, y comparar los tests con el commit RED para confirmar que no se modificaron expectativas.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante antes del commit RED.
- PR de implementación hacia `dev` con enlace a la spec, SHA RED/GREEN, CA cubiertos y resultados. Archivar con `openspec archive s27-limite-profundidad` una vez integrado.
- S30 agrega la regresión de S27 sobre la relación real `pedido { mesa { pedidos { … } } }` del SDL al incorporar `Mesa.pedidos`.
- S26, S28 y S31 suman sus reglas a `opcionesDeValidacion` y coordinan de forma secuencial sus cambios en `seguridad.ts`.
- Registrar la reflexión de la falla 27 en `SEGURIDAD-GRAPHQL.md` (D05) con estos tests como evidencia.
