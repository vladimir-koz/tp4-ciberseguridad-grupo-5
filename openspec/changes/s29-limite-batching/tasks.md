# Tareas S29

Agregar la cobertura después de la revisión de la especificación. Cada caso debe llevar el identificador literal del CA en el nombre. Ejecutar los casos contra la base integrada antes de cambiar la aplicación y registrar el SHA, el comando y el resultado real. Los casos que ya pasen se registran como regresiones. Si un caso válido falla, conservar la evidencia y corregir únicamente el incumplimiento.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| S29-CA-01 | `S29-CA-01 rechaza arreglos JSON antes de llegar a Apollo` | HTTP con Supertest |
| S29-CA-02 | `S29-CA-02 ejecuta solo la operación elegida por operationName` | HTTP con Supertest |

## 1. Regresión del transporte GraphQL

- [ ] 1.1 Agregar `tests/integration/s29-batching.test.ts` usando la fábrica real y el destino P04. Para S29-CA-01 parametrizar arreglos de cero, una y dos entradas con operaciones de lectura nombradas y válidas. Enviar JSON dentro del límite desde el mismo origen y afirmar HTTP 400, el objeto de error exacto y cero llamadas al método HTTP de Apollo. Cerrar la fábrica y restaurar el espía. Ejecutar el caso y registrar su primer resultado.
- [ ] 1.2 Agregar S29-CA-02 al mismo archivo. Enviar un objeto JSON con dos operaciones nombradas de lectura con distintas claves de respuesta y seleccionar la segunda con `operationName`. Afirmar HTTP 200, una llamada a Apollo, la respuesta exacta de la operación elegida y ausencia de errores. Ejecutar el caso y registrar su primer resultado.

## 2. Verificación integrada

- [ ] 2.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Registrar los resultados, confirmar que las dos suites incluyen S29 y conservar la cobertura existente de F01, S27, S28 y TP4.
- [ ] 2.2 Ejecutar `openspec validate s29-limite-batching --strict` y `git diff --check`. Revisar el diff de aplicación, SDL, dependencias y configuración de Vitest. Si todos los criterios pasaron sobre la base existente, el cambio de implementación se limita a la cobertura planificada.

## Workflow follow-up

- Revisar el delta de `endpoint-graphql` antes de iniciar la fase de implementación. La evidencia de S29 enlaza cada CA con su primera ejecución real y con el resultado de las suites, para la reflexión de la falla 29 en D05.
