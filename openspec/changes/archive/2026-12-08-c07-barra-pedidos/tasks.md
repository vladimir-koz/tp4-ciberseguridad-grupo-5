# Tareas C07

Las casillas corresponden a la implementación posterior a la revisión de la spec. Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes de agregar `barra.js` y `barra.html`.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| C07-CA-01 | `C07-CA-01 pide la cola en una operación por ciclo de 10 s sin superponer consultas` | Unitario |
| C07-CA-02 | `C07-CA-02 ofrece solo las acciones de las transiciones válidas` | Unitario |
| C07-CA-03 | `C07-CA-03 muestra mesa, retiro e ítems como texto inerte` | Unitario |
| C07-CA-04 | `C07-CA-04 envía el cambio en variables, refresca y conserva la cola ante un rechazo` | Unitario |
| C07-CA-05 | `C07-CA-05 maneja acceso, rol sin permiso, cierre y sesión vencida` | Unitario |
| C07-CA-06 | `C07-CA-06 sirve la página con CSP y un módulo sin fetch, innerHTML ni interpolación` | HTTP con Supertest |

## 1. Pruebas en rojo

- [x] 1.1 Crear `tests/fixtures/dom-minimo.ts` con un documento y elementos simulados (creación, `textContent`, hijos, `replaceChildren`, atributos, `hidden`, `dataset`, `addEventListener` y disparo de eventos). Verificar que el typecheck pasa.
- [x] 1.2 Escribir `tests/unit/c07-barra.test.ts` con C07-CA-01 a C07-CA-05, importando `src/public/js/barra.js` con `consultar`, temporizador y DOM inyectados. Ejecutar y registrar el fallo real (módulo inexistente).
- [x] 1.3 Escribir `tests/integration/c07-barra.test.ts` con C07-CA-06. Ejecutar y registrar el fallo real (404 de la página y del módulo).

## 2. Implementación en verde

- [x] 2.1 Implementar `src/public/js/barra.js` (operaciones, `accionesPara`, `renderizarCola`, `crearBarra` y la conexión al DOM real), sin `fetch` propio ni `innerHTML`. Verificar que pasa `tests/unit/c07-barra.test.ts`.
- [x] 2.2 Crear `src/public/barra.html` sin scripts ni manejadores en línea, cargando el módulo. Verificar que pasa `tests/integration/c07-barra.test.ts`.
- [ ] 2.3 Verificación manual: levantar la app, abrir `/barra.html`, ingresar como barista, ver la cola, avanzar un pedido y comprobar el refresco; revisar la consola del navegador sin errores de CSP. Registrar el resultado en el PR.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales.
- [x] 3.2 Ejecutar `openspec validate c07-barra-pedidos --strict` y `git diff --check`, y comparar los tests con el commit RED.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante.
- PR de implementación hacia `dev` con enlace a la spec, SHA RED/GREEN, CA cubiertos y la verificación manual. Archivar con `openspec archive c07-barra-pedidos`.
- E05 recorre la barra con Playwright después de E03 (reset y seed de test).
