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

Al cierre del RED quedaron pendientes las correcciones y su verificación en GREEN.

## GREEN de las regresiones del 8 de diciembre de 2026

El worktree `tp4-f02-regresiones` de `feat/catalogo-graphql` estaba limpio y tenía el RED registrado en `16d8b341116500967d9222b5b1ff5ae65b33ef5f`. Todas las pruebas de ese commit, incluidas las siete regresiones y los seis casos originales, conservaron su contenido.

- `src/catalogo.ts` incorpora `precioEnCentavos`. Convierte los coeficientes decimales a enteros desde su representación textual, verifica el rango seguro de los coeficientes, gramos, costo y suma, y usa `calcularPrecio` con los coeficientes en centavos. Un importe incompatible se rechaza antes de devolver un valor aproximado.
- `src/services/catalogo.service.ts` y `src/graphql/resolvers/Query.ts` usan el precio exacto para comparar con `precioMax` en centavos antes de seleccionar la página. Preservan el orden por tipo, variedad e ID. REST conserva sus comodines y variedades históricas. GraphQL mantiene la búsqueda literal y las variedades de productos activos.
- `src/db.ts` agrega `LIMIT` y `OFFSET` como parámetros en la lectura GraphQL sin `precioMax`. El adaptador enlaza la página por separado, preservando la lista de filtros en la interfaz del servicio. Se verificaron los enlaces de una página explícita y de los valores predeterminados `20/0` con un espía del cliente `pg`.
- `openspec/specs/catalogo-graphql/spec.md` incorpora el propósito de la especificación consolidada. Los requisitos y escenarios mantienen su texto aprobado.

Antes de las pruebas HTTP se confirmó el destino P04 con `.env.test`, PostgreSQL `16.15`, la base `origen_test`, su marca y el rol restringido `origen_test_app` en `127.0.0.1:5434`. Las suites usaron puertos efímeros. También se comprobaron los 20 precios del catálogo TP4 y 10 casos de precisión y rango, incluidos el máximo entero seguro y el desbordamiento de un cálculo intermedio.

En la primera iteración, las siete pruebas de integración pasaron, pero F02-CA-02 y F02-CA-04 detectaron que se habían agregado los valores de paginación a la lista de parámetros de filtro. `check:security` también confundió una llamada de expresión regular con ejecución de comandos. La implementación final movió el enlace de página al adaptador PostgreSQL y usó `String.match` para validar el decimal. Las pruebas y los controles de seguridad conservaron sus expectativas.

| Comando sobre el GREEN final | Resultado |
| --- | --- |
| `npm exec -- vitest run --project http tests/integration/f02-regresiones-catalogo.test.ts --reporter=verbose` | Código `0`, 7 aprobadas y 0 fallidas. |
| `npm exec -- vitest run --project resolvers tests/resolvers/f02-catalogo.test.ts --reporter=verbose` | Código `0`, 6 aprobadas y 0 fallidas. |
| `npm run codegen` | Código `0`. El archivo generado coincide byte por byte con el versionado. |
| `npm run typecheck` | Código `0`. |
| `npm test` | Código `0`, 130 aprobadas y 0 fallidas en 22 archivos. |
| `npm run test:seguridad` | Código `0`, 86 aprobadas y 0 fallidas en 12 archivos. |
| `npm run check:security` | Código `0`, 37 de 37 controles críticos. Quedaron los dos avisos recomendados previos `AUTH-13` y `CFG-05`. |
| `openspec validate --all --strict` | Código `0`, 10 elementos aprobados y 0 fallidos. |
| `git diff --check` | Código `0`. |

`Producto.precio` y su conversión a pesos enteros corresponden a F03. `precioEnCentavos` queda disponible para esa integración. Las consultas con `precioMax` siguen leyendo los candidatos que cumplen los demás filtros para evaluar el precio en el dominio antes de paginar.
