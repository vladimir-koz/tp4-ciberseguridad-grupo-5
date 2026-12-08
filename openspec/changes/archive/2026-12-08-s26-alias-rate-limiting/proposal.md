# S26 — Límite de alias e intentos de inicio de sesión

## Why

La consigna requiere limitar los alias y contar cada intento de inicio de sesión aunque una operación GraphQL pueda invocar varios campos. El login REST ya protege el presupuesto de cinco intentos fallidos por IP en quince minutos, pero su contador pertenece al middleware de esa ruta. F08 necesita usar la misma política y el mismo estado durante la coexistencia de REST y GraphQL.

## What Changes

- Aplicar el límite ratificado de cinco alias por operación seleccionada. El exceso responde HTTP 400 antes de ejecutar resolvers.
- Compartir una instancia por proceso con un presupuesto de cinco fallos por IP cada quince minutos. Reservar una plaza por intento admitido, liberar los éxitos y limpiar las entradas vencidas sin pendientes aunque la IP permanezca inactiva.
- Mantener HTTP 429, mensajes y cabeceras `RateLimit-*` vigentes en REST, con `Retry-After` únicamente en el bloqueo. En GraphQL el agotamiento es un error de ejecución `TOO_MANY_REQUESTS` sin forzar HTTP 429.
- Probar el límite estructural con el SDL de producción y los intentos compartidos con un esquema aislado. Contar solo las invocaciones ejecutadas. F08 define la nulabilidad de su mutación real e integra la autenticación, la sesión y sus regresiones.

## Capabilities

### New Capabilities

- `limite-intentos-login` define el presupuesto compartido, la reserva y finalización por intento y la compatibilidad REST.

### Modified Capabilities

- `limites-consultas-graphql` incorpora el límite estructural de alias sobre la operación seleccionada.

## Impact

La futura implementación reutiliza `src/graphql/seguridad.ts`, la configuración Apollo, `ContextoGraphQL.req`, el login REST y `usuarios.service.ts::autenticar`. El alcance es la instancia actual de Express, con un presupuesto compartido por proceso. La política de proxy debe quedar acordada antes de un despliegue detrás de intermediarios. La propuesta conserva el SDL, la autenticación GraphQL a cargo de F08 y los controles S27, S28, S29, S31 y S32. No requiere nuevas dependencias.
