# Tareas S30

Las casillas corresponden a la implementación posterior a la revisión de la spec y a la integración de F06 (y, por F06, de F04 y F05). Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Registrar el RED real antes del código que lo resuelve; los rechazos de S27/S28 sobre la relación real pueden pasar desde el primer momento y se registran como regresión.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| S30-CA-01 | `S30-CA-01 anula cliente y Mesa.pedidos para anónimo y cliente, directo, con alias y en fragments, sin leer datos` | Resolvers con `executeOperation` |
| S30-CA-02 | `S30-CA-02 entrega cliente y pedidos de la mesa filtrados y paginados al personal` | Resolvers con `executeOperation` |
| S30-CA-03 | `S30-CA-03 rechaza 7 niveles y limit 51 sobre Mesa.pedidos antes de ejecutar` | Resolvers con `executeOperation` |
| S30-CA-04 | `S30-CA-04 devuelve datos públicos y errores por campo al anónimo y el detalle al mozo por POST /graphql` | HTTP con Supertest y PostgreSQL |
| S30-CA-05 | `S30-CA-05 soloPersonal autoriza antes de invocar el resolver interno` | Unitario |

## 1. Pruebas en rojo

- [ ] 1.1 Confirmar sobre `dev` actualizado que F04, F05 y F06 están integrados y revisar `exigirRol`, la lectura de pedidos de F05 (que incluya `cliente`) y la firma de `listar` de F06. Si algo difiere del diseño, corregir esta spec en un commit propio antes de los tests.
- [ ] 1.2 Escribir `tests/unit/s30-autorizacion-campo.test.ts` con S30-CA-05. Ejecutar y registrar el fallo real (`soloPersonal` inexistente).
- [ ] 1.3 Escribir `tests/resolvers/s30-autorizacion-campo.test.ts` con S30-CA-01 (tres variantes: directa, alias y fragment), S30-CA-02 y S30-CA-03, usando la fábrica, contextos de los cinco perfiles y servicios espiados. Afirmar `null`, código y `path` de cada error, campos públicos completos y cero lecturas de `listar` en los rechazos. Ejecutar y registrar el fallo real (campos inexistentes en el SDL) y, si corresponde, la regresión de S27/S28.
- [ ] 1.4 Escribir `tests/integration/s30-autorizacion-campo.test.ts` con S30-CA-04: dos pedidos de la mesa 4 en PostgreSQL de test, uno con contacto `Caro`; operación nombrada enviada sin cookie y con sesión de mozo. Afirmar que el cuerpo del anónimo no contiene `Caro` ni el ID del otro pedido. Ejecutar y registrar el fallo real.

## 2. Implementación en verde

- [ ] 2.1 Implementar `soloPersonal` y `ROLES_PERSONAL` en `src/graphql/autorizacion.ts`, sin `any`. Verificar que pasa `tests/unit/s30-autorizacion-campo.test.ts`.
- [ ] 2.2 Agregar la columna `cliente` a `obtener`, `listarParaPersonal`, `cambiarEstadoAtomico` y al `RETURNING` de `crearPedido`, con `cliente` opcional en `PedidoCabecera`. Agregar `Mesa.pedidos` y `Pedido.cliente` (anulables) al SDL, regenerar con `npm run codegen` e implementar los resolvers explícitos envueltos con `soloPersonal`, reutilizando `listar` de F06 y `leerPaginacion` de S28. Verificar que pasan las pruebas de resolvers e integración sin modificar las de la fase roja.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run codegen` (sin diferencias), `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales, incluidas las regresiones de F01, F04, F05, F06, S27, S28 y TP4.
- [ ] 3.2 Ejecutar `openspec validate s30-autorizacion-campo --strict` y `git diff --check`, y comparar los tests con el commit RED para confirmar que no se modificaron expectativas.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante.
- PR de implementación hacia `dev` con enlace a la spec, SHA RED/GREEN, CA cubiertos y resultados. Archivar con `openspec archive s30-autorizacion-campo`.
- Proponer al grupo agregar a `AGENTS.md` la regla: todo campo sensible se declara anulable y se envuelve con `soloPersonal` (o el rol que corresponda) en su propio resolver.
- F10 reemplaza el interior de `Mesa.pedidos` por un loader sin mover la autorización. C05 y C07 piden `cliente` solo desde pantallas de personal.
- Registrar la reflexión de la falla 30 en `SEGURIDAD-GRAPHQL.md` con estos tests como evidencia.
