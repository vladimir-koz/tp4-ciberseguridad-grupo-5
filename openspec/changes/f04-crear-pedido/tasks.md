# Tareas F04

La ejecución futura sigue el orden de las secciones. Toda la batería RED, incluidas las pruebas del relevamiento y de la migración, debe escribirse y ejecutarse sobre la base integrada **antes del primer cambio GREEN** en la aplicación, el SDL, el esquema inicial, las migraciones o los permisos productivos. Las pruebas usan destinos P04 verificados. Las fixtures con DDL usan un rol separado y un destino descartable.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| F04-CA-01 | `F04-CA-01 crea el pedido de la mesa 4 por 17220 pesos enteros` | HTTP con Supertest y PostgreSQL |
| F04-CA-02 | `F04-CA-02 crea retiros confirmados con mesaId omitido o nulo` | Resolvers e integración PostgreSQL |
| F04-CA-03 | `F04-CA-03 valida cantidades enteras de 1 a 20` | Unitario Zod y resolvers |
| F04-CA-04 | `F04-CA-04 valida una lista de 1 a 20 ítems` | Unitario Zod y resolvers |
| F04-CA-05 | `F04-CA-05 rechaza referencias inválidas y busca la mesa por ID` | Resolvers e integración PostgreSQL |
| F04-CA-06 | `F04-CA-06 rechaza importes y estado enviados en la entrada` | HTTP con Supertest y unitario Zod |
| F04-CA-07 | `F04-CA-07 revierte cabecera e ítems ante un fallo parcial de escritura` | HTTP con Supertest y PostgreSQL |
| F04-CA-08 | `F04-CA-08 migra un TP4 poblado con permisos mínimos y conserva el legado` | Integración PostgreSQL y regresión REST |
| F04-CA-09 | `F04-CA-09 conserva el precio vendido ante edición y baja lógica` | Integración PostgreSQL |
| F04-CA-10 | `F04-CA-10 exige subtotales y total representables como Int` | Unitario de importes e integración PostgreSQL |
| F04-CA-11 | `F04-CA-11 rechaza origen ajeno y batching antes de crear` | HTTP con Supertest |
| F04-CA-12 | `F04-CA-12 informa incompatibilidades históricas y bloquea el refuerzo de fecha` | Integración con PostgreSQL |
| F04-CA-13 | `F04-CA-13 reutiliza la proyección pública y distingue mesas históricas pendientes` | Unitario de adaptadores y resolvers de campo |

## 1. Precondiciones

- [ ] 1.1 Confirmar las integraciones F02/F03, los contratos de F05/F06 en `dev`, el mecanismo exacto de precios y el inventario y mapeo aprobados de mesas. Acordar el destino autorizado y el formato del diagnóstico de compatibilidad. Verificar `openspec validate f04-crear-pedido --strict` y la revisión de la spec antes de iniciar el RED.

## 2. RED completo

- [ ] 2.1 Escribir y ejecutar F04-CA-08 y F04-CA-12 sobre fixtures aisladas que reproduzcan el TP4 previo. Preparar un escenario con fechas válidas para comprobar FK, índice, orden, permisos, backfill y conservación del texto, incluidos los retiros nuevos frente a históricos sin evidencia. Preparar otro con fechas nulas o no serializables, totales y subtotales fraccionarios o fuera de rango, estado desconocido y mesas sin resolver. Afirmar diagnóstico, preservación exacta y ausencia de cambios de esquema ante el bloqueo de fecha. Registrar el resultado inicial aunque el fallo sea la ausencia del mecanismo de migración.
- [ ] 2.2 Escribir y ejecutar F04-CA-03/04/06. Cubrir rechazos por coerción del SDL y bordes Zod, incluyendo campos extra y ausencia de escrituras en los rechazos. Registrar el resultado inicial.
- [ ] 2.3 Escribir y ejecutar F04-CA-01/02/05/11. Verificar el total numérico `17220`, el estado API y persistido, el retiro explícito y omitido, los IDs distintos del número de mesa y el rechazo antes del servicio en los casos de origen y batching. Registrar el resultado inicial.
- [ ] 2.4 Escribir y ejecutar F04-CA-07/09/10/13. Inducir un fallo al insertar un ítem posterior al primero. Afirmar el rollback y los snapshots tras una edición y baja. Probar `2147483647`, desbordamiento de subtotal y total, y subtotales fraccionarios cuya suma sea entera. Probar el mapa de estados y los resolvers compartidos con una cabecera de la forma que usa F06, el contacto ausente, ítems ordenados y un producto con baja lógica. Verificar que una mesa pendiente produce error y que un retiro confirmado devuelve `null`. Registrar los resultados iniciales.
- [ ] 2.5 Ejecutar la batería RED completa sobre la misma revisión de base y registrar SHA, entorno, comandos y primera evidencia de cada CA. Documentar como regresión las pruebas que ya pasan y explicar los fallos reales de las restantes. Verificar que todavía no hay cambios de producción y cerrar este paso antes de iniciar cualquier tarea GREEN.

## 3. GREEN de migración y alta

- [ ] 3.1 Implementar el relevamiento, la migración versionada y el esquema inicial equivalente. Separar los permisos de migración del rol operativo. Aplicar `NOT NULL` de fecha únicamente tras comprobar compatibilidad. Verificar F04-CA-08/12, el registro de versión después de confirmar y el rollback completo en la fixture con una fecha incompatible.
- [ ] 3.2 Incorporar el SDL, Codegen, validación con Zod, mapeo de errores y resolvers de campo que usa el alta. Reutilizar el mapa de estados y las interfaces de proyección acordadas. Verificar F04-CA-03/04/06/11/13 con las mismas expectativas del RED.
- [ ] 3.3 Implementar en el servicio de alta el cálculo exacto, validación de disponibilidad, persistencia transaccional y conservación del snapshot. Mantener la compatibilidad REST. Verificar F04-CA-01/02/05/07/08/09/10 con los mismos casos del RED y conservar el precio histórico aunque no sea representable en una lectura GraphQL.

## 4. Verificación integrada

- [ ] 4.1 Ejecutar `npm run codegen` y comprobar dos generaciones equivalentes. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Registrar F01/S27/S28/S29 y las regresiones TP4, incluido el ejemplo REST de $13.980.
- [ ] 4.2 Ejecutar `npm run test:smoke:docker` en un proyecto aislado para el esquema nuevo y verificar la ruta de actualización con F04-CA-08/12 sobre datos de prueba. Registrar por separado los bloqueos de historial que deban resolverse antes de habilitar las lecturas F05/F06.
- [ ] 4.3 Ejecutar `openspec validate f04-crear-pedido --strict` y `git diff --check`. Revisar cobertura de los trece CA, el registro RED anterior al GREEN y el alcance del diff.

## Workflow follow-up

- Compartir con los responsables de F05/F06 los resultados del relevamiento. Mantener sus contratos vigentes y resolver cualquier incompatibilidad real antes de declarar compatibles las lecturas afectadas.
