# Propuesta — C08 Retiro de REST legado

## Why

La consigna establece que las operaciones de negocio pasan a `POST /graphql`, con salud e imágenes como excepciones. La rama `dev` en `fb9c965` ya integra las pantallas migradas y E04. Mantener los routers temporales conserva superficies que el producto ya reemplazó, incluidas rutas de pedidos y reseñas con políticas diferentes de GraphQL.

## What Changes

- Retirar los routers REST de negocio, el token REST legado, el diagnóstico y el alias de subida. Conservar `GET /api/salud`, `POST /api/admin/imagenes` y los recursos estáticos.
- Migrar o acreditar el equivalente de cada aserción original del TP4 antes de retirar su cobertura REST, incluyendo los controles de seguridad y las dependencias de pruebas integradas.
- Adaptar el checker a rutas y defensas efectivas manteniendo los identificadores, la criticidad y la detección de regresiones.

## Capabilities

### Modified Capabilities

- `endpoint-graphql` y `panel-administrativo-web`: superficie final, recursos estáticos, transporte y excepción de imágenes.
- `autenticacion-graphql`, `limite-intentos-login`, `resenas-graphql` y `administracion-reportes`: retirar cláusulas de coexistencia y sustituir sus verificaciones por los contratos vigentes.
- `catalogo-carrito-web`, `envio-pedido-web`, `sesion-resenas-web`, `creacion-pedidos` y `preparacion-e2e`: retirar referencias normativas al transporte anterior y conservar resultados y protecciones.

## Impact

La fase futura afecta wiring de Express, routers, middleware REST existente, suites y checker. No cambia el SDL, Codegen, contratos GraphQL, sesiones, dominio, permisos de PostgreSQL, pantallas ni calendarios de otras tareas. No incorpora la SPEC de conformidad, correcciones A1–A8/A10 ni el trabajo de D03–D05/E06.
