## 1. Rojo
- [x] 1.1 `tests/resolvers/f02-catalogo.test.ts` con F02-CA-01 a 06
## 2. Verde
- [x] 2.1 SDL, mappers y Codegen (CA-01)
- [x] 2.2 Servicio y resolvers (CA-02 a 06)
## 3. Verificación
- [x] 3.1 typecheck, npm test, test:seguridad, check:security

## Evidencia de la revisión del PR #45

El PR parte de `4d60a54674b5ac56c6e63be5ba93b44aa97fc6bd` (`origin/dev`). Los commits originales son `80ed24dd14a59a9f4cc3165d756919f79f256176` (RED), `8ede182d98787bea17e09470c0671d64596e4a05` (GREEN) y `fe9bd0f949e9240120730f147c13f10a72fc98ea` (archivado). Jano Rodriguez figura como autor de los tres y RED y GREEN conservan el tráiler `Co-Authored-By: Claude <noreply@anthropic.com>`.

El 8 de diciembre de 2026, con Node `v24.14.0` y Vitest `4.1.12`, la revisión ejecutó `npm exec -- vitest run --project resolvers tests/resolvers/f02-catalogo.test.ts --reporter=verbose` en dos worktrees. En `80ed24d` salió con código `1`. La única suite falló durante la importación estática de `src/graphql/resolvers/Producto.ts` con `ERR_MODULE_NOT_FOUND` y se ejecutaron cero casos. En `fe9bd0f` salieron aprobados los seis criterios y el comando terminó con código `0`. La suite y su fixture son idénticos entre ambos SHA. Tampoco hay diferencias de código, pruebas ni configuración de Codegen entre el commit GREEN y el de archivado.

| Verificación de la revisión en `fe9bd0f` | Resultado |
| --- | --- |
| `npm run typecheck` | Código `0`. |
| `npm test -- --reporter=default` | Código `0`, 123 aprobadas y 0 fallidas. |
| `npm run test:seguridad -- --reporter=default` | Código `0`, 86 aprobadas y 0 fallidas. |
| `npm run check:security` | Código `0`, 37 de 37 controles críticos cubiertos y dos avisos recomendados. |
| `npm run codegen` dos veces en copia temporal | Ambas salidas coincidieron entre sí y con el archivo versionado. SHA-256 `ab56b2b6524dcd90a2c9f488a644a680bf3b28aea71676cbaa23d42896d77542`. |
| `git diff --check` y `git diff --check origin/dev...HEAD` | Código `0`. |
| `openspec validate --all --strict` | 9 aprobados y 1 fallo en `catalogo-graphql` por `Purpose` provisional. La misma validación en `origin/dev` aprobó 10 de 10. |

## RED de las regresiones del 8 de diciembre de 2026

Base `fe9bd0f949e9240120730f147c13f10a72fc98ea` en el worktree de `feat/catalogo-graphql`. Las expectativas provienen de F02-CA-01/04/05, F01-CA-06 y S28. La comprobación exacta de `precioMax` retoma el fixture de F03-CA-05 sobre la lista de F02. Acotar las filas leídas en SQL se verifica como corrección interna, conservando la página de S28. El `Purpose` provisional se detecta con el validador de OpenSpec. Estos ajustes conservan los contratos aprobados.

`ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434` confirmaron los servicios preexistentes. Se verificó la configuración local `.env.test` de P04, PostgreSQL `16.15`, el rol restringido `origen_test_app`, la base `origen_test` y su marca de pruebas. La suite usó el setup HTTP vigente y puertos efímeros.

```sh
npm exec -- vitest run --project http tests/integration/f02-regresiones-catalogo.test.ts --reporter=verbose
npm run typecheck
openspec validate --all --strict
```

La corrida definitiva de Vitest salió con código `1`, con 4 fallos de aserción y 3 regresiones aprobadas. `typecheck` salió con código `0`. La validación estricta de OpenSpec salió con código `1`, con 9 elementos aprobados y el fallo esperado por el `Purpose` provisional en `openspec/specs/catalogo-graphql/spec.md`.

| Criterio y caso | Resultado real | Motivo |
| --- | --- | --- |
| F02-CA-05 · Precio exacto en el tope y página posterior al filtro | RED. Se recibió `[]` para `precioMax: 7`, `limit: 1` y `offset: 1`. | El producto de 100 g a $0,07 vale $7,00 en PostgreSQL y el cálculo en coma flotante obtiene `7.000000000000001`. Se excluye antes de seleccionar la segunda coincidencia. |
| F02-CA-05 · Precio un centavo por encima | Regresión aprobada. $7,01 queda fuera con tope $7 y entra con tope $8. | Se conserva la comparación estricta frente a un importe superior. |
| F01-CA-06 · Variedades REST con productos solo inactivos | RED. REST devolvió Brasil y Colombia. Faltó Etiopía. | La consulta compartida de variedades agrega `activo = true`, lo cual cambia el listado REST. |
| F02-CA-01 · Variedades activas en GraphQL | Regresión aprobada. GraphQL devolvió Brasil y Colombia. | La variante solo inactiva queda fuera como prevé F02. |
| F01-CA-06 · Comodines de búsqueda REST | RED. `Texto A_` devolvió una coincidencia y `total: 1`, en lugar de las dos coincidencias del TP4. | El servicio compartido escapa `_` también para REST. |
| F02-CA-04 · Búsqueda literal en GraphQL | Regresión aprobada. `Texto A_` devolvió solo el nombre literal. | GraphQL conserva el escape de comodines requerido. |
| F02-CA-05 y S28 · Página sin `precioMax` | RED. GraphQL devolvió el producto correcto, pero PostgreSQL retornó 2 filas para `limit: 1`, `offset: 1`. | El resolver recorta la lista en memoria después de que PostgreSQL entrega todas las coincidencias. |

Las correcciones y el GREEN de estas regresiones quedan pendientes.
