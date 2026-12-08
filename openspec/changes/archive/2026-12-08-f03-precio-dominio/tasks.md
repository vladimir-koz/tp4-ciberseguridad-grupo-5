## 1. Rojo
- [x] 1.1 `tests/unit/f03-precio.test.ts` (F03-CA-01) y `tests/resolvers/f03-precio.test.ts` (CA-02, CA-04, CA-05)

### Evidencia RED del 8 de diciembre de 2026

Base `5bf19cf629ad82772e283f7849bfc7e63e037270` en `feat/f03-implementacion`, con F02 integrada, Node `v24.14.0` y Vitest `4.1.12`. `precioEnCentavos` ya convierte los coeficientes decimales, reutiliza `calcularPrecio` y comprueba el rango entero seguro. `precioMax` ya compara contra ese resultado. El SDL todavía carece del campo `Producto.precio`.

`ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434` confirmaron los puertos y la disponibilidad de PostgreSQL. Se comprobó con una consulta de solo lectura que `.env.test` apunta a PostgreSQL `16.15`, base `origen_test`, rol restringido `origen_test_app` y marca válida de P04. Se abrió y cerró un puerto efímero de loopback. Los unitarios usaron el dominio real. Los casos de resolución usaron `executeOperation` con el SDL y los resolvers reales, y una base simulada mediante el fixture de F02.

```sh
npm exec -- vitest run --project unitarios --project resolvers tests/unit/f03-precio.test.ts tests/resolvers/f03-precio.test.ts --reporter=verbose
npm run typecheck
```

Vitest terminó con código `1`, con seis casos aprobados y ocho fallidos en dos archivos. `typecheck` terminó con código `0`. Los ocho fallos se produjeron durante la validación del documento por ausencia de `Producto.precio`, con código `GRAPHQL_VALIDATION_FAILED` y mensaje «El documento GraphQL no es válido para el esquema.». Las respuestas de ese campo todavía quedan por verificar cuando se pueda ejecutar el resolver.

| Criterio | Resultado observado |
| --- | --- |
| F03-CA-01 | **1 regresión aprobada.** Los 20 nombres e importes coincidieron con los valores del TP4 y con `calcularPrecio`, incluidos 736.000 centavos para el espresso mediano Colombia. |
| F03-CA-02 | **1 fallo RED.** La selección exclusiva de `precio` fue rechazada en la validación del SDL antes de devolver `7360`. |
| F03-CA-04, dominio | **4 regresiones aprobadas.** Se conservaron los 701 centavos del importe fraccionario, se admitió `Number.MAX_SAFE_INTEGER` y se rechazaron el desbordamiento del costo y el de la suma. |
| F03-CA-04, GraphQL | **6 fallos RED.** La validación del SDL impidió ejecutar los dos límites de `Int` y los cuatro rechazos previstos con `INTERNAL_SERVER_ERROR` para fracción, un peso por encima, un peso por debajo o desbordamiento del costo. |
| F03-CA-05 | **1 regresión aprobada y 1 fallo RED.** `precioMax: 7` incluyó el producto de 100 g a $0,07 y excluyó el de $7,01. Al agregar `precio` a la selección, la validación del SDL rechazó la operación antes de devolver `7`. |

## 2. Verde
- [x] 2.1 `precioEnCentavos`, SDL, resolvers de `precio` y `precioMax`, y Codegen

### Evidencia GREEN del 8 de diciembre de 2026

La rama `feat/f03-implementacion` estaba limpia sobre el commit RED `020b2bd6e10aa9deb81d0955f0864c00a4994df2`. `Producto.precio: Int!` reutiliza `precioEnCentavos`, igual que `precioMax`. El resolver comprueba en centavos que el importe sea entero en pesos y que esté dentro de los límites de GraphQL `Int` antes de dividir por 100. El formateador de F01 convierte los importes incompatibles y los desbordamientos del dominio en `INTERNAL_SERVER_ERROR` genérico. La nulabilidad del SDL determina la propagación del error.

| Comando | Resultado |
| --- | --- |
| `npm run codegen` | Código `0`. Regeneró los tipos de `Producto` y su resolver. |
| `npm exec -- vitest run --project unitarios --project resolvers tests/unit/f03-precio.test.ts tests/resolvers/f03-precio.test.ts --reporter=verbose` | Código `0`. 14 aprobadas, incluidas las 8 que fallaban en RED. |
| `npm exec -- vitest run --project resolvers tests/resolvers/f02-catalogo.test.ts` | Código `0`. 6 aprobadas. |
| `npm exec -- vitest run --project http tests/integration/f02-regresiones-catalogo.test.ts` | Código `0`. 7 aprobadas. |

Las pruebas existentes y las 14 pruebas del RED se conservaron byte por byte. Las regresiones confirman `7360` para el espresso mediano Colombia, ambos límites de `Int`, la propagación de nulos y el precio `7` para el producto de 100 g a $0,07 admitido por `precioMax: 7`.

## 3. Verificación
- [x] 3.1 typecheck, npm test, test:seguridad, check:security

Antes de las suites HTTP se verificaron los puertos y el destino `.env.test` de P04. PostgreSQL `16.15` respondió en `127.0.0.1:5434` con la base `origen_test`, su marca de pruebas y el rol restringido `origen_test_app`. Se comprobó un puerto efímero de loopback y se usaron puertos efímeros para las pruebas HTTP.

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Código `0`. |
| `npm test` | Código `0`. 144 aprobadas y 0 fallidas en 24 archivos. |
| `npm run test:seguridad` | Código `0`. 86 aprobadas y 0 fallidas en 12 archivos. |
| `npm run check:security` | Código `0`. 37 de 37 controles críticos aprobados. Quedaron los avisos previos `AUTH-13` y `CFG-05`. |
| `openspec validate --all --strict` | Código `0`. 10 elementos aprobados y 0 fallidos. |
| `git diff --check` | Código `0`. |

## Pendiente de F04
F03-CA-03 (subtotal histórico) se verificará al integrar F04. No se da por cumplido en F03.
