# Tareas F10

Las casillas corresponden a la implementación posterior a la revisión de la spec y a la integración de S30 (y, por S30, de F04, F05 y F06). Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes del código que lo resuelve, incluidos los conteos de consultas sin loaders.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| F10-CA-01 | `F10-CA-01 la misma selección de 1 y 20 pedidos ejecuta la misma cantidad de consultas, como máximo 4` | HTTP con Supertest y PostgreSQL |
| F10-CA-02 | `F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos` | Unitario |
| F10-CA-03 | `F10-CA-03 cada petición usa loaders propios y la autorización precede a la carga` | Resolvers con `executeOperation` |
| F10-CA-04 | `F10-CA-04 solo se invocan los loaders de los campos seleccionados` | Resolvers con `executeOperation` |
| F10-CA-05 | `F10-CA-05 los pedidos de las mesas de una lista se cargan en una consulta con su página` | HTTP con Supertest y PostgreSQL |

## 1. Pruebas en rojo

- [ ] 1.1 Confirmar sobre `dev` actualizado que S30, F06, F05 y F04 están integrados; revisar el servicio de mesas de F04 y los resolvers de `Pedido`, `ItemPedido` y `Mesa`. Si algo difiere del diseño, corregir esta spec en un commit propio antes de los tests. Agregar `dataloader@2.2.3` fijado (coordinando el lockfile) y verificar con `npm ls dataloader`.
- [ ] 1.2 Escribir `tests/unit/f10-loaders.test.ts` con F10-CA-02 sobre las funciones de lote exportadas, con lecturas simuladas. Ejecutar y registrar el fallo real (`loaders.ts` inexistente).
- [ ] 1.3 Escribir `tests/resolvers/f10-loaders.test.ts` con F10-CA-03 y F10-CA-04, usando contextos con `loaders` propios y loaders espiados. Las pruebas anteriores con contextos armados a mano no se modifican: `loadersDe` crea los loaders si faltan. Ejecutar y registrar el fallo real.
- [ ] 1.4 Escribir `tests/integration/f10-n-mas-uno.test.ts` con F10-CA-01 y F10-CA-05: 20 pedidos en 5 mesas con 3 ítems cada uno y un producto dado de baja; conteo con `vi.spyOn(pool, 'query')`. Ejecutar y registrar el fallo real con los conteos observados (por ejemplo 6 contra 101).

## 2. Implementación en verde

- [ ] 2.1 Agregar las lecturas por lote parametrizadas (`listarItemsDePedidos`, `obtenerPorIds` de catálogo, `referenciasDePedidos` de mesas, `listarPorMesas` con función de ventana). Verificar con `npm run check:security` que siguen parametrizadas.
- [ ] 2.2 Implementar `src/graphql/loaders.ts` (`crearLoaders` y funciones de lote exportadas) y sumar `loaders` a `ContextoGraphQL` y `crearContexto`, con `loadersDe` para contextos sin loaders, sin `any`. Verificar que pasa `tests/unit/f10-loaders.test.ts`.
- [ ] 2.3 Cambiar los resolvers de `Pedido.items`, `ItemPedido.producto`, `Pedido.mesa` y `Mesa.pedidos` para usar los loaders, dejando `soloPersonal` antes de la carga. Verificar que pasan las pruebas de resolvers e integración de F10 sin modificar las de la fase roja, y registrar los conteos finales.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run codegen` (sin diferencias), `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales, incluidas las regresiones de F05, F06, S30, S27, S28 y TP4.
- [ ] 3.2 Ejecutar `openspec validate f10-dataloader-pedidos --strict` y `git diff --check`, y comparar los tests con el commit RED para confirmar que no se modificaron expectativas.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante.
- PR de implementación hacia `dev` con enlace a la spec, SHA RED/GREEN, CA cubiertos, conteos antes y después, y resultados. Archivar con `openspec archive f10-dataloader-pedidos`.
- Pasar los conteos a D03 (`REST-VS-GRAPHQL.md`) junto con la medición de DevTools.
- C07 y E05 usan la cola ya agrupada.
