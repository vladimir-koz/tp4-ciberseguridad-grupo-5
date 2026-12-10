# Tareas E04 — Recorrido integral del cliente

## 1. Pruebas y ejecución inicial

- [x] 1.1 Registrar el PR de SPEC integrado y el SHA base. Comprobar Node, dependencias del lockfile, Chromium y binarios PostgreSQL 16. Usar la preparación E03 existente y sus puertos propios. Instalar Chromium mediante Playwright solo si falta, conservando las versiones del lockfile. Verificar la identidad de P04 por separado para las suites integradas que lo usan.
- [x] 1.2 Implementar E04-CA-01 en `tests/e2e/cliente.spec.ts` usando el fixture compartido. Cubrir filtros activos, respuesta GraphQL, precios, cambio de filtros, selección de Mesa 4 por ID, comprobante, vaciado y verificación de la persistencia con F05.
- [x] 1.3 Implementar E04-CA-02 con la línea local obsoleta, una comprobación previa de producto ausente por GraphQL y el rechazo real de F04. Verificar aviso, entrada preservada, controles y ausencia de reenvío al quitar la línea.
- [x] 1.4 Implementar E04-CA-03 con la cuenta E03, login, publicación, texto literal, lectura de la reseña y logout. Aplicar el fixture automático de errores en los tres recorridos para E04-CA-04.
- [x] 1.5 Ejecutar `npm run test:e2e -- --list` y `npm run test:e2e -- tests/e2e/cliente.spec.ts` sobre la base integrada. Registrar los resultados por CA, con comando, SHA, cantidad de casos y causa de cualquier fallo. Si pasan inicialmente, registrar cobertura de regresión. Distinguir fallos de entorno de incumplimientos funcionales y conservar la evidencia auténtica en el commit de pruebas.

### Evidencia de ejecución inicial

- SPEC integrada por PR #78 (`922ce38`). Base `fd1ba88e564140ef8bf60b7a7a95459aa25fa0b4` con C05 (#81) y C06 (#83). Linux, Node 24.14.0, PostgreSQL 16.16, Playwright 1.65.2 y Chromium 1255 instalado. Se usó el entorno descartable de E03, con un trabajador y el fixture de E05 para reset, seed, diagnóstico y cierre. P04 habitual se reservó para las suites integradas.
- `npm run test:e2e -- --list` descubrió seis casos en tres archivos. `npm run test:e2e -- tests/e2e/cliente.spec.ts` aprobó **3/3 en 10,0 s** en el primer intento. Los tres casos se registran como regresiones, sin cambios productivos.

| Criterio | Resultado inicial |
| --- | --- |
| E04-CA-01 | Aprobado (2,9 s). Precios de GraphQL, totales $14.720 y $17.220, ID real de Mesa 4, comprobante, orden y subtotales persistidos por F05, y carrito vacío. |
| E04-CA-02 | Aprobado (1,6 s). F04 respondió HTTP 200 y `BAD_USER_INPUT`. El sitio conservó la entrada y permitió quitar la línea sin reenviar. |
| E04-CA-03 | Aprobado (2,4 s). La reseña tuvo autor de sesión y texto literal. Tras el cierre, `yo` devolvió `null` con el contexto del navegador. |
| E04-CA-04 | Aprobado en los tres casos específicos mediante el fixture automático. La corrida compartida aporta la comprobación adicional de E05 y C06. |

## 2. GREEN y revisión de cobertura

- [x] 2.1 Confirmar que las pruebas usan el navegador y la API reales, con preparación y limpieza compartidas. Mantener las expectativas registradas en la ejecución inicial. Si la base ya cumple, no se requiere una corrección productiva. Si existe un fallo funcional que exige cambiar un contrato o la implementación propietaria, registrar el bloqueo para revisión de ese cambio.
- [x] 2.2 Revisar que la corrida pruebe el contrato público de F05 con el ID del comprobante y que los casos de rechazo y sesión observan respuestas y estados efectivos. Verificar la cobertura de E04-CA-04 y que las expectativas de E05 permanezcan intactas.

## 3. Verificación integrada y archivo

- [x] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run test:e2e`. Confirmar los casos específicos y los dos recorridos E05, junto con el cierre de recursos propios de E03. Registrar plataforma y resultados reales.
- [x] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Comparar las pruebas con el commit de la ejecución inicial y verificar que se conservan la configuración, el setup y las pruebas E05.
- [x] 3.3 Tras las verificaciones, archivar E04, preservar su Purpose y los cuatro CA, y conservar la evidencia de ejecución inicial e integrada en el cambio archivado.

### Verificación integrada

- Commit de pruebas y evidencia inicial `682c5f5307f32289d62f5799c649154e0eb12329`. Los casos usaron la API y PostgreSQL reales, sin sustituciones de respuesta. Se verificó F05 con el ID visible del comprobante, el rechazo real de F04 y el estado efectivo de sesión con las cookies del navegador. Al pasar en el primer intento, la implementación productiva quedó intacta.
- `npm run typecheck` aprobado. `npm test` **714/714** en 80 archivos. `npm run test:seguridad` **415/415** en 39 archivos. El banco HTTP verificó P04 antes de preparar sus datos. `npm run check:security` **37/37** controles críticos, con dos recomendaciones preexistentes.
- `npm run test:e2e` **6/6** en Chromium/Linux en 12,7 s (E04 3, E05 2, C06 1). CA-04 quedó aprobado en la corrida compartida. El setup terminó y se comprobó que no quedaron directorios descartables de E03 en `/tmp`. Windows conserva su seguimiento en E05.
- Se comprobaron las pruebas sin cambios respecto del commit inicial, y la configuración, setup, fixtures y casos de E05/C06 sin cambios respecto de la base. OpenSpec estricto **23/23** previo al archivado y `git diff --check` aprobados.
