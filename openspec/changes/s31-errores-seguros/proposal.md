# S31 — Errores seguros en GraphQL

## Why

La consigna exige desactivar en producción las sugerencias que revelan operaciones u otros nombres del esquema. P05 acordó activar la opción nativa de Apollo Server 4.13.0 junto con el formateador público de F01. Hoy F01 ya reemplaza los mensajes de validación y coerción por mensajes controlados y elimina los detalles internos, pero la fábrica de la aplicación todavía omite la opción de Apollo. S31 cubre ambas capas con criterios verificables.

## What Changes

- Activar `hideSchemaDetailsFromClientErrors` en la instancia real de Apollo cuando `config.nodeEnv === 'production'`.
- Verificar que las respuestas de producción omitan sugerencias de campos, argumentos y valores de enum, y que los errores de coerción omitan el eco de valores inválidos o sensibles.
- Conservar el formateador central de F01, la exclusión de trazas y los contratos vigentes de código, mensaje, estado HTTP, datos y nulabilidad.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `endpoint-graphql` incorpora requisitos de ocultamiento de detalles de esquema y cobertura de regresión del contrato público de errores.

## Impact

El cambio futuro afecta la configuración de Apollo en `src/app.ts` y la cobertura con Vitest. `src/graphql/seguridad.ts` conserva la responsabilidad sobre el formato público. El SDL, Codegen, dependencias, REST y los contratos de F01, F02, F03, F04, S27, S28, S29 y S32 se mantienen. La política de introspección y landing corresponde a S25. El límite de alias y los intentos de inicio de sesión corresponden a S26.
