# F01 — Endpoint GraphQL

## Why

La migración de Cafetería Origen necesita una entrada GraphQL tipada que pueda validarse sobre la aplicación Express del TP4. F01 establece esa entrada y permite integrar las funcionalidades en cambios posteriores mientras el sitio y el panel siguen usando REST.

## What Changes

- Montar Apollo Server 4 sobre Express 4 para `POST /graphql` con JSON y sesión del TP4.
- Incorporar un SDL inicial con la consulta de solo lectura `yo`, que reutiliza la sesión emitida por REST.
- Generar tipos TypeScript de esquema y resolvers con Codegen. Definir el arranque, el cierre y las pruebas de la nueva entrada.
- Mantener las rutas REST, los estáticos y sus controles de seguridad durante la transición. F08 incorpora después las mutaciones de sesión y C08 retira el legado.

## Capabilities

### New Capabilities

- `endpoint-graphql` — transporte GraphQL, lectura inicial de sesión, errores públicos y coexistencia con Express.

### Modified Capabilities

Ninguna capacidad OpenSpec preexistente.

## Impact

La futura implementación afecta la composición de la aplicación, el entrypoint, el SDL, el contexto, el formateo de errores, TypeScript y el manifiesto con su lockfile. La rama parte de `b550237`, que ya integra la infraestructura de pruebas P04. La propuesta usa los contratos compartidos de P05. No requiere migración de PostgreSQL ni cambios de interfaz.
