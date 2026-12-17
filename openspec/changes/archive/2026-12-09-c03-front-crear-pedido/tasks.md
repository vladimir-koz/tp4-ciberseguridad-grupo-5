# Tareas C03 — Envío de pedidos del sitio público

## 1. RED

- [x] 1.1 Registrar el PR y el SHA de la SPEC aprobada por otro integrante, incluida la firma aditiva de `Query.mesas`. Crear la rama de implementación desde `dev` actualizado y verificar los permisos, esquema y destino P04.
- [x] 1.2 C03-CA-02 · En `tests/integration/c03-mesas.test.ts` usar la fábrica real y la preparación P04 para comprobar el inventario habilitado, ID distinto del número, orden, páginas y límites S28. Probar `UNAUTHENTICATED` por campo al seleccionar `Mesa.pedidos` sin sesión, conservando `id` y `numero`. Si hace falta una mesa deshabilitada, reutilizar la fixture P04 existente.
- [x] 1.3 C03-CA-01, CA-03 y CA-04 · En `tests/unit/c03-pedido-web.test.ts` importar la entrada pública real, reutilizar el DOM mínimo de C07 y simular `fetch` como en C02. Comprobar el contrato de ambas operaciones, la selección devuelta de mesas, retiro, contacto opcional, ambos formatos de ID y los bordes de cantidades y lista. Contrastar la estimación del carrito con la confirmación de $17.220, el ID mostrado, la modalidad y el vaciado solo después del éxito.
- [x] 1.4 C03-CA-05 · Con promesas controladas, enviar dos veces y accionar el carrito durante un intento. Simular un rechazo de dominio, datos parciales con errores, respuesta inválida y fallo de red. Verificar envío único, liberación de controles, conservación de datos y ausencia de reintento automático.
- [x] 1.5 C03-CA-06 · Migrar exclusivamente el caso unitario C02-CA-06 que exige el envío REST desde el formulario, según el delta del carrito. Mantener el caso de reseñas REST y las demás expectativas de C02. Conservar las pruebas del contrato servidor REST de `tests/pedidos.test.ts`. Verificar carga del módulo bajo CSP y mensajes como texto.
- [x] 1.6 Ejecutar RED sobre el código de `dev` previo a GREEN. Registrar los fallos funcionales por criterio y las regresiones aprobadas. Registrar los archivos de pruebas que quedarán fijados antes de implementar.

### Evidencia RED

- SPEC `ee4f27f` integrada mediante el PR #73. Base `826db6e19260c743065f707dee077c3d7953d851`, rama `feat/front-crear-pedido`. La confirmación de la integración del PR permitió iniciar RED con el contrato aditivo de `mesas`.
- P04 verificado en `127.0.0.1:5434` con `esDestinoP04` y PostgreSQL 16.15. El rol operativo tiene lectura sobre `mesas` y carece de permisos de escritura. Se verificaron la mesa habilitada con ID distinto del número, una mesa deshabilitada y la restricción F06. Supertest usó los fixtures y la limpieza reservada de P04.
- Se extrajo el adaptador DOM de C02 a un fixture reutilizable sobre el DOM mínimo de C07. Se sustituyó únicamente la expectativa del envío web REST de C02-CA-06 por la entrada F04. Los otros casos C02 conservan sus expectativas y la suite de servidor pedidos REST sigue vigente.

```bash
npx --no-install vitest run --project unitarios --project http \
  tests/unit/c03-pedido-web.test.ts tests/integration/c03-mesas.test.ts \
  tests/unit/c02-catalogo-web.test.ts tests/pedidos.test.ts
npm run typecheck
openspec validate --all --strict
git diff --check
```

| Criterio | Fallos RED de C03 | Regresiones nuevas aprobadas | Resultado observado |
| --- | ---: | ---: | --- |
| C03-CA-01 | 1 | 1 | El contrato F04 real ya confirma $17.220 en P04. La interfaz REST ignora esa respuesta GraphQL y no publica el ID del comprobante. |
| C03-CA-02 | 6 | 0 | `Query.mesas` no figura en el SDL base. La validación de Apollo rechaza tanto la lectura y selección S30 como las peticiones paginadas antes de evaluar los argumentos. |
| C03-CA-03 | 8 | 0 | No hubo mutación C01. El cliente REST reenvió entradas que C03 debe rechazar antes de enviar y no distinguió ID de mesa, retiro ni variables de F04. |
| C03-CA-04 | 4 | 0 | El formulario usa texto libre, sin lectura dinámica de mesas ni conservación de una selección inválida para corregirla. |
| C03-CA-05 | 7 | 0 | El cliente REST carece de reserva del intento y consume su éxito simulado. Las ramas GraphQL simuladas de rechazo, respuesta incierta y red quedan sin ejecutar hasta GREEN. |
| C03-CA-06 | 1 | 1 | Aprobó el módulo servido desde el mismo origen bajo CSP. El aviso GraphQL de la interfaz quedó sin alcanzar; el flujo de reseñas REST pasó en C02. |

Total final **29 aprobadas y 28 fallidas** en 57 casos. De los casos nuevos C03, 2 fueron regresiones aprobadas y 27 fallos RED. La prueba migrada de C02-CA-06 también falló. Pasaron las otras 22 de C02 y las 5 de pedidos REST. Una corrida de preparación detectó que faltaba exportar el selector de clases del fixture compartido. Se corrigió la referencia en el banco y la última corrida y TypeScript se ejecutaron sin ese error.

## 2. GREEN

- [x] 2.1 Incorporar `Query.mesas` con `Mesa` y el servicio de lectura parametrizado. Reutilizar S28, S30 y F04. Regenerar ambas salidas Codegen y comprobar que la composición de test conserva sus mutaciones exclusivas.
- [x] 2.2 Migrar el selector y formulario de pedidos con C01. Enviar solo las variables válidas, reservar el intento antes de llamar a la mutación, conservar el estado ante errores y mostrar el comprobante a partir del resultado confirmado. Preservar C02 y las reseñas REST.
- [x] 2.3 Revisar el diff de producción frente a los criterios y comprobar byte a byte que los casos del commit RED, incluidas las expectativas migradas de C02, se mantienen durante GREEN.

## 3. Verificación integrada

- [x] 3.1 Ejecutar las pruebas específicas y las regresiones de C02, F04, S28, S30 y pedidos REST correspondientes. Ejecutar Codegen dos veces y comparar ambas salidas, luego `npm run typecheck` y `npm test`.
- [x] 3.2 Ejecutar `npm run test:seguridad`, `npm run check:security`, `npm run test:e2e`, `openspec validate --all --strict` y `git diff --check`. Usar P04 verificado y la configuración compartida Playwright y E03/E05. Registrar comandos, resultados y limitaciones reales.

### Evidencia GREEN e integrada

- RED `6a1ab59e0f53aaf2e6c102d1250ce316dbae9932` publicado en `origin/feat/front-crear-pedido`. Los tres archivos de pruebas del commit y el fixture `dom-menu.ts` se compararon byte a byte con RED. El diff de GREEN sobre `tests/` quedó vacío.
- `Query.mesas` reutiliza la lectura SQL acotada de PostgreSQL, la paginación S28 y la protección por campo de `Mesa.pedidos` de S30. El formulario usa las variables de F04, conserva las líneas válidas de C02 y muestra el ID, modalidad y total confirmados en el comprobante. Un rechazo no reintenta la mutación. Si cambia el inventario y la selección deja de ser válida, el usuario debe elegir de forma explícita antes de volver a enviar.
- Se verificó P04 con PostgreSQL 16.15 y el rol operativo para HTTP. E03 y E05 reutilizaron PostgreSQL 16 descartable con puertos loopback efímeros. En una verificación puntual con Chromium sobre otro entorno descartable de E03, la opción Mesa 4 usó el ID GraphQL y la opción de retiro usó el valor vacío, sin errores de página ni CSP. La aceptación completa de la compra en navegador sigue en E04.

```bash
npx --no-install vitest run --project unitarios --project resolvers --project http \
  c03- c02- f04- s28- s30- tests/pedidos.test.ts
c03_codegen=$(mktemp -d)
npm run codegen
cp src/graphql/generated/resolvers-types.ts src/graphql/generated/resolvers-test-types.ts "$c03_codegen/"
npm run codegen
cmp "$c03_codegen/resolvers-types.ts" src/graphql/generated/resolvers-types.ts
cmp "$c03_codegen/resolvers-test-types.ts" src/graphql/generated/resolvers-test-types.ts
npm run typecheck
npm test
npm run test:seguridad
npm run check:security
npm run test:e2e
openspec validate --all --strict
git diff --check
git diff --exit-code 6a1ab59 -- tests
```

| Verificación | Resultado observado |
| --- | --- |
| Pruebas C03 | 29 de 29, en 2 archivos. Aprobados los seis criterios. |
| Selección C03, C02, F04, S28, S30 y pedidos REST | 123 de 123 en 17 archivos. |
| Codegen común | Idéntico byte a byte. SHA-256 `77ece525a576c24ac8e0f1dd68788ab8904541054e2da6680b6be1fd1b603558`. |
| Codegen de test | Idéntico byte a byte. SHA-256 `89206785bb28f8212b84a05339bdb05cefc86ca3600f2f0741e2be102b357403`. `resetear` y `sembrar` permanecen exclusivos de test. |
| TypeScript | Aprobado. |
| Suite general | 516 de 516 en 69 archivos. |
| Seguridad | 258 de 258 en 32 archivos. |
| Checklist estático | 37 de 37 críticos. Permanecen los avisos previos `AUTH-13` y `CFG-05`. |
| E05 en Chromium | 2 de 2 con la configuración Playwright compartida. |
| OpenSpec y diff | OpenSpec 18 de 18 en modo estricto antes del archivo. `git diff --check` aprobado. |

## Workflow follow-up

- Publicar RED y GREEN como commits separados con `git ci-ia`. Con las tareas completas, archivar OpenSpec, validar las especificaciones consolidadas y publicar el archivo como commit separado. El PR de implementación hacia `dev` requiere revisión de otro integrante y merge commit. Registrar la integración fuera del repositorio.
- E04 incorpora el recorrido completo de cliente para C03-CA-01 y reutiliza la configuración y fixtures existentes. C06 podrá tomar el ID público confirmado desde la vista y conserva su propio contrato de lectura.
