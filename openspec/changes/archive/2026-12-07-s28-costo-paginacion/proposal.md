# S28 — Costo de operaciones y paginación GraphQL

## Why

La falla 28 de la consigna describe operaciones con listas enormes o muchos campos caros en una sola petición. Con profundidad válida (S27), alias repetidos o listas anidadas con `limit` grande todavía multiplican el trabajo del servidor y de PostgreSQL. Las listas paginadas llegan con F02 (catálogo), F06 (cola), F07 (reseñas), F09 (usuarios) y S30 (`Mesa.pedidos`), y F04 y F09 dependen de este cambio. El presupuesto y los rangos de paginación tienen que estar acordados e integrados antes de esas listas.

## What Changes

- Fijar el contrato común de paginación para toda lista con argumentos `limit` y `offset`, raíz o anidada: `limit` entero de 1 a 50 con valor por defecto 20, `offset` entero de 0 a 10.000 con valor por defecto 0. Fuera de rango, la operación se rechaza con `BAD_USER_INPUT` antes de ejecutar.
- Calcular antes de ejecutar el costo estimado de la operación seleccionada, con sus variables y valores por defecto, ponderando cada lista por su cardinalidad. Si supera el presupuesto de 5.000, rechazar con `TOO_MANY_REQUESTS` y HTTP 400 sin ejecutar resolvers.
- Garantizar que las selecciones legítimas previstas (cola de la barra y consulta de 20 pedidos de F10) quedan dentro del presupuesto.
- Ofrecer a los resolvers de listas una lectura común de `limit`/`offset` con los mismos rangos y valores por defecto.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `limites-consultas-graphql`: suma los requisitos de costo por operación y rangos de paginación. La capacidad la introduce S27 (`s27-limite-profundidad`); este cambio se archiva después de S27.

## Impact

- Código: `src/graphql/seguridad.ts` (plugin de costo y constantes), nuevo `src/graphql/validaciones/paginacion.ts` (esquema Zod y lectura común) y `src/app.ts::crearAplicacion` (registro del plugin). Si F02 ya está integrado, el resolver de `productos` pasa a usar la lectura común.
- Contrato compartido: los valores de paginación y el presupuesto de costo quedan fijados para F02, F06, F07, F09, S30, F10 y los clientes C02, C05 y C07. La barra pide como máximo 20 pedidos por estado.
- Errores: no se crean códigos nuevos. `TOO_MANY_REQUESTS` y `BAD_USER_INPUT` ya figuran en el contrato y en `formatError` de F01.
- Pruebas: unitarios, resolvers e integración HTTP de S28, incluidos en `npm test` y en `npm run test:seguridad` mediante la selección de suites propuesta en S27.
- Dependencias: ninguna nueva. Se usan `graphql` 16.15.0, `@apollo/server` 4.13.0 y `zod`, que se incorpora con la primera funcionalidad que lo necesite (F02 o este cambio, lo que se integre antes).
- Coordinación: depende de S27 integrado (comparte `seguridad.ts` y la selección de suites) y, para la regresión sobre una lista real, de F02. S26 y S31 también editan `seguridad.ts`.
