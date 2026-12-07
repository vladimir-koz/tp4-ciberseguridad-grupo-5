# Tareas S29

Agregar la cobertura después de la revisión de la especificación. Cada caso debe llevar el identificador literal del CA en el nombre. Ejecutar los casos contra la base integrada antes de cambiar la aplicación y registrar el SHA, el comando y el resultado real. Los casos que ya pasen se registran como regresiones. Si un caso válido falla, conservar la evidencia y corregir únicamente el incumplimiento.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| S29-CA-01 | `S29-CA-01 rechaza arreglos JSON antes de llegar a Apollo` | HTTP con Supertest |
| S29-CA-02 | `S29-CA-02 ejecuta solo la operación elegida por operationName` | HTTP con Supertest |

## 1. Regresión del transporte GraphQL

- [x] 1.1 Agregar `tests/integration/s29-batching.test.ts` usando la fábrica real y el destino P04. Para S29-CA-01 parametrizar arreglos de cero, una y dos entradas con operaciones de lectura nombradas y válidas. Enviar JSON dentro del límite desde el mismo origen y afirmar HTTP 400, el objeto de error exacto y cero llamadas al método HTTP de Apollo. Cerrar la fábrica y restaurar el espía. Ejecutar el caso y registrar su primer resultado.
- [x] 1.2 Agregar S29-CA-02 al mismo archivo. Enviar un objeto JSON con dos operaciones nombradas de lectura con distintas claves de respuesta y seleccionar la segunda con `operationName`. Afirmar HTTP 200, una llamada a Apollo, la respuesta exacta de la operación elegida y ausencia de errores. Ejecutar el caso y registrar su primer resultado.

### Primera corrida sobre la implementación existente

Base `960196d`, con Node `v24.14.0` y PostgreSQL 16 dedicado de P04. Comando ejecutado el 7 de diciembre de 2026.

```sh
npm exec -- vitest run --project http tests/integration/s29-batching.test.ts --reporter=verbose
```

| Criterio | Resultado inicial |
| --- | --- |
| S29-CA-01 | Regresión, 3/3. Arreglos de 0, 1 y 2 entradas. Cada uno devolvió HTTP 400, `{"error":"Solicitud JSON inválida."}` y cero llamadas a Apollo. |
| S29-CA-02 | Regresión, 1/1. HTTP 200, una llamada a Apollo y cuerpo exacto `{"data":{"segunda":null}}`. |

## 2. Verificación integrada

- [x] 2.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Registrar los resultados, confirmar que las dos suites incluyen S29 y conservar la cobertura existente de F01, S27, S28 y TP4.
- [x] 2.2 Ejecutar `openspec validate s29-limite-batching --strict` y `git diff --check`. Revisar el diff de aplicación, SDL, dependencias y configuración de Vitest. Si todos los criterios pasaron sobre la base existente, el cambio de implementación se limita a la cobertura planificada.

### Resultados de verificación

- `npm run typecheck` pasó.
- `npm test -- --reporter=verbose` pasó con 96/96 pruebas. Los cuatro casos de S29 corrieron en el proyecto `http`.
- `npm run test:seguridad -- --reporter=verbose` pasó con 72/72 pruebas. Los cuatro casos de S29 corrieron en el proyecto `seguridad`.
- `npm run check:security` confirmó 37/37 controles críticos. El checklist sigue señalando las recomendaciones `AUTH-13` y `CFG-05`.
- `openspec validate s29-limite-batching --strict` y `git diff --check` pasaron. El diff se limita a las pruebas de S29 y este registro.

## Workflow follow-up

- Revisar el delta de `endpoint-graphql` antes de iniciar la fase de implementación. La evidencia de S29 enlaza cada CA con su primera ejecución real y con el resultado de las suites, para la reflexión de la falla 29 en D05.
