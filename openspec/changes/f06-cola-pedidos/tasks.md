# Tareas F06

Las casillas corresponden a la implementación posterior a la revisión de la spec y a la integración de F05 (y de F08 para la prueba HTTP con login GraphQL). Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes del código que lo resuelve; si F04/F05 ya cumplen parte (por ejemplo, el mapa de estados), registrarlo como regresión.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| F06-CA-01 | `F06-CA-01 filtra por mesa y estado, pagina después de filtrar y ordena por llegada` | Integración con PostgreSQL |
| F06-CA-02 | `F06-CA-02 admite solo las cuatro transiciones válidas entre los cinco estados` | Unitario |
| F06-CA-03 | `F06-CA-03 ADMIN y BARISTA cambian el estado y un salto responde BAD_USER_INPUT` | Resolvers con `executeOperation` |
| F06-CA-04 | `F06-CA-04 rechaza anónimo, cliente y mozo sin escribir y responde NOT_FOUND al personal autorizado` | Resolvers con `executeOperation` |
| F06-CA-04, F06-CA-07 | `F06-CA-04 F06-CA-07 exigirRol distingue sesión ausente y rol insuficiente` | Unitario |
| F06-CA-05 | `F06-CA-05 acepta uno solo de dos cambios simultáneos incompatibles` | Integración con PostgreSQL |
| F06-CA-06 | `F06-CA-06 traduce los estados conocidos y rechaza los desconocidos` | Unitario |
| F06-CA-06 | `F06-CA-06 la migración restringe los estados y se detiene ante valores desconocidos` | Integración con PostgreSQL |
| F06-CA-07 | `F06-CA-07 reserva la lista de pedidos a ADMIN, BARISTA y MOZO` | Resolvers con `executeOperation` |
| F06-CA-08 | `F06-CA-08 una barista ve la cola y avanza un pedido por POST /graphql` | HTTP con Supertest y PostgreSQL |

## 1. Pruebas en rojo

- [x] 1.1 Confirmar sobre `dev` actualizado que F04, F05 y (para 1.5) F08 están integrados. Revisar el mecanismo de migraciones de F04, la lectura de `Pedido` de F05, el mapa de estados existente y si F07/F09 ya crearon un helper de roles. Si algo difiere del diseño, corregir esta spec en un commit propio antes de los tests.
- [x] 1.2 Escribir `tests/unit/f06-estados.test.ts` (F06-CA-02 con las 25 combinaciones y F06-CA-06 con el mapa en ambos sentidos) y `tests/unit/f06-autorizacion.test.ts` (`exigirRol`). Ejecutar y registrar el fallo real o la regresión de lo que ya exista.
- [x] 1.3 Escribir `tests/resolvers/f06-cola.test.ts` con F06-CA-03, F06-CA-04 y F06-CA-07: contextos de los cinco perfiles, servicios espiados, códigos y mensajes, y cero llamadas al servicio en los rechazos de autorización. Ejecutar y registrar el fallo real.
- [x] 1.4 Escribir en `tests/integration/f06-cola.test.ts` F06-CA-01 (incluido el texto de inyección SQL como variable) y F06-CA-05 (10 repeticiones con `Promise.all`), y en `tests/integration/f06-migracion-estados.test.ts` F06-CA-06 (migración en un clúster descartable por TCP local, con una base solo con estados conocidos y otra con un estado desconocido). Ejecutar y registrar el fallo real.
- [x] 1.5 Agregar a `tests/integration/f06-cola.test.ts` F06-CA-08 con sesión de barista (login GraphQL de F08, o REST si F08 no está integrado, registrando cuál). Ejecutar y registrar el fallo real.

## 2. Implementación en verde

- [x] 2.1 Implementar `src/services/estados-pedido.ts` (`origenPermitido`, `esTransicionValida`, `ErrorTransicionPedido`; el mapa es el de F04) y `src/graphql/autorizacion.ts` (`exigirRol`), sin `any`. Verificar que pasan los unitarios de F06.
- [x] 2.2 Implementar en `pedidos.service.ts` `listarParaPersonal` y `cambiarEstadoAtomico`, sin modificar `listar` ni `cambiarEstado` de REST. Verificar con F06-CA-01 y F06-CA-05 y con `npm run check:security` (SQL parametrizado).
- [x] 2.3 Agregar la migración `docker/migrations/002-f06-estados.sql` (relevamiento y `CHECK`) con su registro en `migraciones_origen`, su invocación en `docker/initdb/` y el script de actualización de la base de test, y verificar F06-CA-06 de integración. Confirmar que los tests REST de pedidos siguen en verde.
- [x] 2.4 Agregar `Query.pedidos` y `Mutation.cambiarEstadoPedido` al SDL, regenerar con `npm run codegen` e implementar los resolvers (autorización, Zod, servicio). Verificar que pasan las pruebas de resolvers e integración sin modificar las de la fase roja.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run codegen` (sin diferencias), `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales, incluidas las regresiones de F01, F04, F05, S27, S28 y TP4.
- [x] 3.2 Ejecutar `openspec validate f06-cola-pedidos --strict` y `git diff --check`, y comparar los tests con el commit RED para confirmar que no se modificaron expectativas.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante. Informar al grupo el hallazgo de las rutas REST de pedidos sin autorización.
- Acordar con Vladimir el orden de la lista para el panel (C05).
- PR de implementación hacia `dev` con enlace a la spec, SHA RED/GREEN, CA cubiertos y resultados. Archivar con `openspec archive f06-cola-pedidos`.
- S30 reutiliza `exigirRol` por campo; F10 mide la cola con loaders; C07 usa `ColaBarra` y `CambiarEstadoPedido`; E05 recorre el flujo hasta `LISTO`.
