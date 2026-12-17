# Tareas F05

Las casillas corresponden a la implementación posterior a la revisión de la spec y a la integración de F04. Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes del código que lo resuelve. Si F04 ya cumple parte del contrato (por ejemplo, la traducción de estados), registrar esos casos como regresión con su resultado real.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| F05-CA-01 | `F05-CA-01 devuelve a un anónimo estado, mesa, ítems, total y fecha del pedido` | Resolvers con `executeOperation` |
| F05-CA-02 | `F05-CA-02 valida el formato del ID de pedido` | Unitario |
| F05-CA-02 | `F05-CA-02 responde BAD_USER_INPUT sin leer la base y NOT_FOUND para un ID inexistente` | Resolvers con `executeOperation` |
| F05-CA-03 | `F05-CA-03 devuelve mesa nula para un pedido para retirar` | Resolvers con `executeOperation` |
| F05-CA-04 | `F05-CA-04 conserva precios de venta, productos dados de baja y orden de los ítems` | HTTP con Supertest y PostgreSQL |
| F05-CA-05 | `F05-CA-05 traduce los cinco estados persistidos del TP4` | Unitario |
| F05-CA-06 | `F05-CA-06 sigue un pedido por POST /graphql sin sesión` | HTTP con Supertest y PostgreSQL |

## 1. Pruebas en rojo

- [x] 1.1 Confirmar sobre `dev` actualizado que F04 está integrado y revisar su spec: nombres de tipos, servicio de creación, lectura de mesas, mapa de estados y contrato de dinero. Si algo difiere de este diseño, corregir esta spec en un commit propio antes de escribir tests. Verificar con `openspec validate f05-seguimiento-pedido --strict`.
- [x] 1.2 Escribir `tests/unit/f05-seguimiento.test.ts` con F05-CA-02 (bordes del ID con `test.each`) y F05-CA-05 (cinco estados). Ejecutar y registrar el fallo real o, si F04 ya provee el mapa, la regresión.
- [x] 1.3 Escribir `tests/resolvers/f05-seguimiento.test.ts` con F05-CA-01, F05-CA-02 y F05-CA-03 usando la fábrica, contexto anónimo y servicios espiados con filas de fixture (precios unitarios 7.360 y 2.500). Afirmar datos, códigos, `data.pedido: null`, mensajes sin el ID y cero lecturas con IDs mal formados. Ejecutar y registrar el fallo real.
- [x] 1.4 Escribir `tests/integration/f05-seguimiento.test.ts` con F05-CA-04 y F05-CA-06 sobre PostgreSQL de test: crear el pedido con el servicio de F04, editar un precio, dar de baja un producto y consultar con la operación `SeguirPedido` por `POST /graphql` sin cookie. Ejecutar y registrar el fallo real.

## 2. Implementación en verde

- [x] 2.1 Implementar `src/graphql/validaciones/pedidos.ts` (`esquemaIdPedido`) y, si F04 no lo dejó, el mapa de estados compartido. Verificar que `npx vitest run tests/unit/f05-seguimiento.test.ts` pasa.
- [x] 2.2 Agregar en `src/services/pedidos.service.ts` las lecturas `obtener(id)` y `listarItems(pedidoId)` con columnas explícitas, parámetros y `ORDER BY id`, sin modificar `obtenerConItems`. Verificar con `npm run check:security` que siguen parametrizadas.
- [x] 2.3 Agregar `pedido(id: ID!): Pedido` al SDL, regenerar con `npm run codegen` e implementar `Query.pedido` y los resolvers de campo que falten (`items`, `subtotal`, `producto`, `mesa`, `estado`, `total`, `creadoEn`) sin `any`. Verificar que pasan `tests/resolvers/f05-seguimiento.test.ts` y `tests/integration/f05-seguimiento.test.ts` sin modificar las pruebas de la fase roja.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run codegen` (sin diferencias), `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales, incluidas las regresiones de F01, S27, S28, F04 y TP4.
- [x] 3.2 Ejecutar `openspec validate f05-seguimiento-pedido --strict` y `git diff --check`, y comparar los tests con el commit RED para confirmar que no se modificaron expectativas.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante. Coordinar con Vladimir el reparto de tipos y resolvers con F04.
- PR de implementación hacia `dev` con enlace a la spec, SHA RED/GREEN, CA cubiertos y resultados. Archivar con `openspec archive f05-seguimiento-pedido` después de integrar.
- S30 agrega `Pedido.cliente` y `Mesa.pedidos` con autorización por campo y la aserción de contacto migrada del caso TP4.
- F10 reemplaza las lecturas por campo por loaders y mide SQL con `SeguirPedido` y la consulta de 20 pedidos.
- C06 usa la operación `SeguirPedido` desde `graphql.js`.
