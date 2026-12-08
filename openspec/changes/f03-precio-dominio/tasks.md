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
- [ ] 2.1 `precioEnCentavos`, SDL, resolvers de `precio` y `precioMax`, y Codegen
## 3. Verificación
- [ ] 3.1 typecheck, npm test, test:seguridad, check:security

## Pendiente de F04
F03-CA-03 (subtotal histórico) se verificará al integrar F04. No se da por cumplido en F03.
