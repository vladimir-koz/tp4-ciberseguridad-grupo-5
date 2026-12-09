# Tareas E04 — Recorrido integral del cliente

## 1. Pruebas y ejecución inicial

- [ ] 1.1 Registrar el PR de SPEC integrado y el SHA base. Comprobar Node, dependencias del lockfile, Chromium y binarios PostgreSQL 16. Usar la preparación E03 existente y sus puertos propios. Instalar Chromium mediante Playwright solo si falta, conservando las versiones del lockfile. Verificar la identidad de P04 por separado para las suites integradas que lo usan.
- [ ] 1.2 Implementar E04-CA-01 en `tests/e2e/cliente.spec.ts` usando el fixture compartido. Cubrir filtros activos, respuesta GraphQL, precios, cambio de filtros, selección de Mesa 4 por ID, comprobante, vaciado y verificación de la persistencia con F05.
- [ ] 1.3 Implementar E04-CA-02 con la línea local obsoleta, una comprobación previa de producto ausente por GraphQL y el rechazo real de F04. Verificar aviso, entrada preservada, controles y ausencia de reenvío al quitar la línea.
- [ ] 1.4 Implementar E04-CA-03 con la cuenta E03, login, publicación, texto literal, lectura de la reseña y logout. Aplicar el fixture automático de errores en los tres recorridos para E04-CA-04.
- [ ] 1.5 Ejecutar `npm run test:e2e -- --list` y `npm run test:e2e -- tests/e2e/cliente.spec.ts` sobre la base integrada. Registrar los resultados por CA, con comando, SHA, cantidad de casos y causa de cualquier fallo. Si pasan inicialmente, registrar cobertura de regresión. Distinguir fallos de entorno de incumplimientos funcionales y conservar la evidencia auténtica en el commit de pruebas.

## 2. GREEN y revisión de cobertura

- [ ] 2.1 Confirmar que las pruebas usan el navegador y la API reales, con preparación y limpieza compartidas. Mantener las expectativas registradas en la ejecución inicial. Si la base ya cumple, no se requiere una corrección productiva. Si existe un fallo funcional que exige cambiar un contrato o la implementación propietaria, registrar el bloqueo para revisión de ese cambio.
- [ ] 2.2 Revisar que la corrida pruebe el contrato público de F05 con el ID del comprobante y que los casos de rechazo y sesión observan respuestas y estados efectivos. Verificar la cobertura de E04-CA-04 y que las expectativas de E05 permanezcan intactas.

## 3. Verificación integrada y archivo

- [ ] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run test:e2e`. Confirmar los casos específicos y los dos recorridos E05, junto con el cierre de recursos propios de E03. Registrar plataforma y resultados reales.
- [ ] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Comparar las pruebas con el commit de la ejecución inicial y verificar que se conservan la configuración, el setup y las pruebas E05.
- [ ] 3.3 Tras las verificaciones, archivar E04, preservar su Purpose y los cuatro CA, y conservar la evidencia de ejecución inicial e integrada en el cambio archivado.
