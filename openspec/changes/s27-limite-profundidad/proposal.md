# S27 — Límite de profundidad de consultas GraphQL

## Why

La falla 27 de la consigna describe consultas anidadas como `pedido { mesa { pedidos { mesa { pedidos … } } } }` que multiplican resoluciones y agotan la base. El endpoint de F01 todavía no limita la profundidad, y las relaciones recursivas `Pedido.mesa` y `Mesa.pedidos` llegan con F05 y S30. El límite tiene que estar activo antes de que esas relaciones existan, para que ningún commit exponga un esquema recursivo sin protección.

## What Changes

- Rechazar antes de ejecutar cualquier documento GraphQL cuya profundidad de campos supere 6 niveles, contando el campo raíz como nivel 1 y expandiendo fragments nombrados e inline.
- Mantener la aceptación de documentos de hasta 6 niveles, incluidas las selecciones previstas para la cola de la barra (C07) y la consulta de 20 pedidos de F10.
- Informar el rechazo como error de validación GraphQL estándar (HTTP 400, `GRAPHQL_VALIDATION_FAILED`) con mensaje público en castellano, sin eco del documento y sin ejecutar resolvers.
- Asegurar que la validación termine en tiempo acotado ante fragments cíclicos o reutilizados.
- Incorporar las pruebas de S27 a `npm test` y a `npm run test:seguridad` sin requerir PostgreSQL para los niveles unitario y de resolvers.

## Capabilities

### New Capabilities

- `limites-consultas-graphql`: límites estructurales que el servidor aplica a cada documento GraphQL antes de ejecutarlo. S27 aporta la profundidad. S26 (alias) y S28 (costo y paginación) pueden sumar sus requisitos a esta misma capacidad.

### Modified Capabilities

Ninguna. `endpoint-graphql` conserva sus requisitos: el rechazo de S27 usa el formato de errores de validación que F01 ya define.

## Impact

- Código: `src/graphql/seguridad.ts` (regla y opciones de validación) y `src/app.ts::crearAplicacion` (registro en Apollo). Sin cambios en el SDL, Codegen, servicios ni base de datos.
- Pruebas: nuevos casos unitarios, de resolvers e integración HTTP para S27, más la selección de suites en `vitest.config.mts` y el script `test:seguridad` de `package.json`, a coordinar con Vladimir (S29/S32 necesitan la misma selección).
- Dependencias: ninguna nueva. Se usa `graphql` 16.15.0 y la opción `maxRecursiveSelections` de `@apollo/server` 4.13.0, ya fijados por F01.
- Coordinación: `seguridad.ts` también lo modifican S26, S28 y S31. Los PR que lo tocan se integran de forma secuencial. S30 agrega la regresión sobre la relación real `Pedido.mesa → Mesa.pedidos`.
