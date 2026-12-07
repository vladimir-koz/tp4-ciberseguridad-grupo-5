# Tareas C01

Escribir y ejecutar toda la batería RED antes de agregar el módulo. Vincular cada caso a su CA, registrar el SHA, el comando y el fallo real, y registrar como regresiones los comportamientos que ya pasen. Mantener las expectativas de la especificación aprobada en GREEN.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| C01-CA-01 | `C01-CA-01 normaliza errores con HTTP 200 y fallos de red sin perder estado` | Unitario |
| C01-CA-02 | `C01-CA-02 envía un POST con operación nombrada, variables y credenciales del mismo origen` | Unitario |
| C01-CA-03 | `C01-CA-03 devuelve datos válidos y conserva datos parciales con errores` | Unitario |
| C01-CA-04 | `C01-CA-04 conserva errores GraphQL en HTTP 400 y normaliza los rechazos HTTP` | Unitario |
| C01-CA-05 | `C01-CA-05 controla respuestas inválidas y oculta detalles privados` | Unitario |
| C01-CA-06 | `C01-CA-06 rechaza descriptores y variables inválidos antes de fetch` | Unitario |
| C01-CA-07 | `C01-CA-07 exporta solo consultar y carga sin DOM ni efectos` | Unitario y revisión de CSP |

## 1. RED

- [x] 1.1 Crear `tests/unit/c01-cliente-graphql.test.ts` con el contrato esperado e importar el módulo JavaScript real desde Vitest. Simular `fetch` con `vi.stubGlobal`, restaurar los globals y usar respuestas `Response` nativas. Cubrir C01-CA-02 y C01-CA-06 con las opciones HTTP exactas, documento fijo, variables omitidas y entradas inválidas, incluido un ciclo. Afirmar una solicitud por llamada válida y cero para los rechazos locales.
- [x] 1.2 Agregar C01-CA-01/03 con GraphQL HTTP 200, dos errores de campo ordenados, una respuesta válida con campo nulo y una promesa de red rechazada. Usar un consumidor de prueba con estado previo y una propiedad `textContent` para afirmar que el mensaje público se conserva como texto y el estado solo se actualiza al aceptar el resultado.
- [x] 1.3 Agregar C01-CA-04/05 con errores GraphQL HTTP 400 de S27/S28, el 413 de S32, un fallo HTTP con HTML, ambos tipos de medio JSON admitidos y respuestas exitosas con cuerpo ilegible o forma inválida. Comprobar códigos, estado, precedencia y descarte de extensiones privadas. Agregar C01-CA-07 mediante una importación en entorno Node sin DOM y afirmar que solo se exporta `consultar` y que la importación no invoca `fetch`.
- [x] 1.4 Ejecutar la suite C01 completa en el proyecto `unitarios` sobre la base integrada previa al módulo. Registrar la evidencia inicial por criterio y completar RED antes de agregar el módulo cliente.

### Evidencia RED del 7 de diciembre de 2026

Base `3d951730fa034db14c046ad65bf3d2f71e272281` en `feat/c01-implementacion`, con Node `v24.14.0` y Vitest `4.1.12`.

```sh
git rev-parse HEAD
test ! -e src/public/js/graphql.js
npm exec -- vitest run --project unitarios tests/unit/c01-cliente-graphql.test.ts --reporter=verbose
```

La comprobación previa confirmó que el módulo aún no existía. Vitest ejecutó un archivo con siete casos y terminó con código `1`, con siete fallos y ningún caso aprobado. Cada caso intentó importar el módulo real desde su propio cuerpo y obtuvo `ERR_MODULE_NOT_FOUND` para `../../src/public/js/graphql.js` antes de llegar a las aserciones. Esta ejecución no acreditó regresiones.

| Criterio | Resultado observado | Comportamiento pendiente de verificar |
| --- | --- | --- |
| C01-CA-01 | Falló con `ERR_MODULE_NOT_FOUND` | Error GraphQL en HTTP 200, fallo de red, mensaje literal y conservación del estado. |
| C01-CA-02 | Falló con `ERR_MODULE_NOT_FOUND` | POST con credenciales del mismo origen, documento intacto y variables separadas. |
| C01-CA-03 | Falló con `ERR_MODULE_NOT_FOUND` | Éxito con campo nulo y datos parciales con errores de campo en orden. |
| C01-CA-04 | Falló con `ERR_MODULE_NOT_FOUND` | Errores GraphQL en HTTP 400 y normalización de HTTP 413 y 503. |
| C01-CA-05 | Falló con `ERR_MODULE_NOT_FOUND` | Rechazo de respuestas inválidas y descarte de detalles internos. |
| C01-CA-06 | Falló con `ERR_MODULE_NOT_FOUND` | Rechazo local de entradas inválidas sin llamar a `fetch`. |
| C01-CA-07 | Falló con `ERR_MODULE_NOT_FOUND` | Exportación única e importación en Node sin DOM ni llamadas a `fetch`. |

## 2. GREEN

- [x] 2.1 Incorporar `src/public/js/graphql.js` con la única exportación `consultar`, el envío y la normalización definidos en el diseño. Verificar los siete CA con la misma suite del RED. Mantener las pantallas, los clientes REST, el esquema y las dependencias en su configuración vigente.

### Evidencia GREEN del 7 de diciembre de 2026

Base de implementación `b44fbccad8c160aaef98b6d7f4444dd371b2baa4`, con el RED ya registrado. Con Node `v24.14.0` y Vitest `4.1.12`, `npm exec -- vitest run --project unitarios tests/unit/c01-cliente-graphql.test.ts --reporter=verbose` terminó con código `0`. Pasaron los siete casos originales, de C01-CA-01 a C01-CA-07.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Registrar resultados reales y comprobar la selección de los siete CA de C01 en el proyecto `unitarios` y la continuidad de F01, S27, S28, S29, S32 y TP4.
- [x] 3.2 Revisar que el montaje de estáticos sirve `/js/graphql.js` desde el mismo origen bajo `script-src 'self'` y `connect-src 'self'`. Comprobar la exportación ESM, la ausencia de código inline o evaluación dinámica y que `index.html`, `admin.html` y sus scripts REST no cambiaron. Ejecutar `openspec validate c01-cliente-graphql --strict` y `git diff --check` y registrar la evidencia.

### Evidencia integrada del 7 de diciembre de 2026

Antes de las suites HTTP, `ss -ltn` mostró listeners activos en `5050`, `5432`, `5433`, `5434` y `8080`. `pg_isready -h 127.0.0.1 -p 5434` confirmó la disponibilidad de P04 y se comprobó la apertura y el cierre de un puerto efímero en loopback. La consulta de solo lectura de `tests/setup-http.ts` confirmó PostgreSQL `16.15`, la base `origen_test`, el rol restringido `origen_test_app` y la marca de pruebas. Se usaron la base dedicada y puertos HTTP efímeros. Al finalizar, los listeners preexistentes y P04 seguían disponibles.

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Código `0`. |
| `npm test` | Código `0`. Pasaron 117 pruebas en 20 archivos. |
| `npm run test:seguridad` | Código `0`. Pasaron 86 pruebas en 12 archivos. |
| `npm run check:security` | Código `0`. Pasaron 37 de 37 controles críticos. Quedaron dos avisos recomendados del TP4, `AUTH-13` y `CFG-05`. |
| `npm exec -- vitest list --filesOnly` | Confirmó la selección de C01 en `unitarios` y de F01, S27, S28, S29, S32 y TP4 en los proyectos correspondientes. |
| `node --check src/public/js/graphql.js` | Código `0`. |
| `openspec validate c01-cliente-graphql --strict` | Código `0`. Cambio válido. |
| `git diff --check` | Código `0`. |

La fábrica real de Express, en un puerto efímero de loopback, entregó HTTP 200 para `/index.html`, `/admin.html` y `/js/graphql.js` con `script-src 'self'` y `connect-src 'self'`. El módulo se sirvió como `application/javascript; charset=UTF-8` y su cuerpo coincidió con el archivo local. Las pantallas siguieron cargando sus scripts externos REST. Se verificó que el módulo carece de evaluación dinámica y que Node, mediante `node --input-type=module` y sin el cargador `tsx`, detecta `consultar` como única exportación ESM. Node informó `MODULE_TYPELESS_PACKAGE_JSON` y completó la importación con código `0`.

La comparación con `HEAD` confirmó que las pruebas, pantallas, scripts REST, SDL, dependencias y configuración se conservaron íntegramente.

## Workflow follow-up

- C02–C07 importan el cliente desde el mismo origen al migrar sus recorridos. Las validaciones del carrito, el panel y el refresco de barra con pantallas reales corresponden a esos cambios.
