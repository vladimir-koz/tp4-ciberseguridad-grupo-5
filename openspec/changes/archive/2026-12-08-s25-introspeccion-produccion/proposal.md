# S25 — Introspección GraphQL en producción

## Why

La consigna limita la introspección al entorno de desarrollo y pruebas. P05 también exige desactivar la landing de Apollo en producción. Apollo Server 4.13.0 ya bloquea la introspección con su entorno productivo por defecto, pero instala una landing predeterminada. El router de F01 rechaza GET antes de Apollo, por lo que una respuesta HTTP 405 por sí sola no acredita que el servidor haya desactivado esa landing.

## What Changes

- Configurar explícitamente la opción nativa `introspection` en la fábrica de Apollo según `config.nodeEnv`. Producción bloquea `__schema` y `__type`. Desarrollo y pruebas conservan la introspección. `__typename` sigue disponible.
- Activar en producción `ApolloServerPluginLandingPageDisabled()` y verificar su efecto en el Apollo real, además de conservar la respuesta pública de Express para GET.
- Verificar consultas y mutaciones válidas por POST JSON, el formato de errores F01/S31 y la compatibilidad con S27.
- Incluir las pruebas nuevas en `npm run test:seguridad` mediante los patrones vigentes de Vitest.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `endpoint-graphql` incorpora la política de introspección por entorno y la desactivación de la landing de Apollo en producción.

## Impact

El cambio futuro se limita a las opciones y plugins de Apollo en `src/app.ts` y a la cobertura de pruebas. Reutiliza `src/config.ts`, el transporte POST de F01 y el formateador vigente. El SDL, Codegen, las dependencias y las especificaciones de Conrado se conservan.
