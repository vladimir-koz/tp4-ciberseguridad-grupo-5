# Tareas C06

Las casillas corresponden a la implementación posterior a la revisión de la spec. Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes de agregar `seguimiento.js` y los cambios de `index.html`.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso | Nivel |
|---|---|---|
| C06-CA-01 | `C06-CA-01 muestra el detalle público con una operación SeguirPedido` | Unitario |
| C06-CA-02 | `C06-CA-02 muestra retiro y estados con texto inerte` | Unitario |
| C06-CA-03 | `C06-CA-03 rechaza números inválidos sin consultar` | Unitario |
| C06-CA-04 | `C06-CA-04 muestra errores públicos y oculta el resultado anterior` | Unitario |
| C06-CA-05 | `C06-CA-05 descarta la respuesta de una consulta reemplazada` | Unitario |
| C06-CA-06 | `C06-CA-06 sigue el pedido del comprobante` | Unitario |
| C06-CA-07 | `C06-CA-07 sirve la página con CSP y la API acepta SeguirPedido` | HTTP con Supertest |
| C06-CA-08 | `C06-CA-08 el visitante sigue un pedido que avanza en la barra` | E2E con Playwright |

## 1. Pruebas en rojo

- [ ] 1.1 Escribir `tests/unit/c06-seguimiento-web.test.ts` con C06-CA-01 a C06-CA-06, importando `src/public/js/seguimiento.js` con `consultar` y DOM (`tests/fixtures/dom-minimo.ts`) inyectados. Ejecutar y registrar el fallo real (módulo inexistente).
- [ ] 1.2 Escribir `tests/integration/c06-seguimiento.test.ts` con C06-CA-07. Ejecutar y registrar el fallo real (módulo no servido y página sin la carga del módulo).
- [ ] 1.3 Escribir `tests/e2e/seguimiento.spec.ts` con C06-CA-08 usando los fixtures de `tests/e2e/fixtures.ts`. Ejecutar `npm run test:e2e` y registrar el fallo real (sección inexistente).

## 2. Implementación en verde

- [ ] 2.1 Implementar `src/public/js/seguimiento.js` (operación, validación del número, renderizado, controlador y arranque en la página real), sin `fetch` propio ni `innerHTML`. Verificar que pasa `tests/unit/c06-seguimiento-web.test.ts`.
- [ ] 2.2 Agregar a `src/public/index.html` la sección `#seguimiento`, el botón `#pedido-seguir`, el enlace de navegación y la carga del módulo, sin código en línea y sin tocar `app.js` ni `sesion-resenas.js`. Verificar que pasan `tests/integration/c06-seguimiento.test.ts` y `npm run test:e2e`.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run test:e2e`, y registrar los resultados reales.
- [ ] 3.2 Ejecutar `openspec validate c06-seguimiento-web --strict` y `git diff --check`, y comparar los tests con el commit RED.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante.
- PR de implementación hacia `dev` con enlace a la spec, SHA RED/GREEN y CA cubiertos. Archivar con `openspec archive c06-seguimiento-web`.
- C08 retira REST después de C06; el seguimiento ya usa solo GraphQL.
