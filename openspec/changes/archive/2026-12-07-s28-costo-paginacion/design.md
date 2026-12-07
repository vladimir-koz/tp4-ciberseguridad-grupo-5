# Diseño S28

## Context

F01 (`ea00d4c`) construye `ApolloServer` en `src/app.ts::crearAplicacion` con `formatError` de `src/graphql/seguridad.ts`. S27 (spec `s27-limite-profundidad`, en revisión) agrega en ese mismo módulo `opcionesDeValidacion` con la regla de profundidad 6 y `maxRecursiveSelections: true`. El SDL actual no tiene listas; las listas paginadas llegan con F02, F06, F07, F09 y S30. La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/limites-consultas-graphql/spec.md).

Comportamiento verificado en `@apollo/server` 4.13.0 instalado (`src/requestPipeline.ts`, `src/errorNormalize.ts`):

- Un `GraphQLError` lanzado en `didResolveOperation` corta la petición antes de ejecutar y se responde con `sendErrorResponse`, que usa HTTP 500 salvo que el error traiga `extensions.http.status`. Apollo quita `extensions.http` antes de llamar a `formatError`.
- El `formatError` de F01 conserva código y mensaje de un `GraphQLError` sin `originalError` cuyo código está en su lista pública, que ya incluye `BAD_USER_INPUT` y `TOO_MANY_REQUESTS`.

## Goals / Non-Goals

**Goals**

- Un único contrato de paginación (constantes y esquema Zod) que usen el plugin de costo y los resolvers de listas.
- Estimación de costo pura y testeable en aislamiento, aplicada en la fábrica real antes de ejecutar.
- Presupuesto que admite las selecciones legítimas de la barra y de F10 y rechaza combinaciones abusivas de alias y listas anidadas.

**Non-Goals**

- Profundidad (S27), alias e intentos de login (S26), batching (S29), tamaño de body (S32) e introspección en producción (S25).
- Orden estable y filtrado previo a la página de cada lista: lo define y prueba cada funcionalidad (F02-CA-05, F06-CA-01). El contrato de 01 se mantiene: filtrar antes de paginar y desempatar por ID.
- Datos de navegación de página (totales, «hay más») para el catálogo y el panel, que quedan en F02/C02 y C05.
- Medir el costo real en SQL. La medición de consultas es de F10.

## Decisions

### Contrato de paginación (`src/graphql/validaciones/paginacion.ts`)

- Constantes `LIMIT_POR_DEFECTO = 20`, `LIMIT_MAXIMO = 50`, `OFFSET_MAXIMO = 10_000`.
- `esquemaPaginacion` con Zod: `limit` entero 1–50 y `offset` entero 0–10.000, ambos `nullish` con valor por defecto 20 y 0.
- `leerPaginacion(args): { limit: number; offset: number }` aplica el esquema y convierte un `ZodError` en `GraphQLError` con `BAD_USER_INPUT` y el mensaje «Los parámetros de paginación están fuera del rango permitido.», sin el valor recibido.
- Cada resolver de una lista paginada llama a `leerPaginacion` para obtener los valores efectivos. Los argumentos se llaman `limit` y `offset` en todas las listas (contrato de 01).

**Rechazar en lugar de recortar.** Recortar `limit: 500` a 50 en silencio ocultaría errores del cliente y haría que la respuesta no coincida con lo pedido. El rechazo es explícito y coherente con la validación de entrada del resto del contrato.

### Por qué un plugin en `didResolveOperation` y no una regla de validación

- El costo depende de variables (`limit: $n`) y de la operación seleccionada por `operationName`. Las reglas de validación solo ven el documento.
- Apollo guarda en caché los documentos ya validados por su texto: una regla que dependiera de variables daría resultados equivocados al reutilizar el documento con otras variables.
- En `didResolveOperation` el documento ya pasó la validación completa, incluida la profundidad de S27: no hay ciclos, fragments desconocidos ni campos inexistentes.

### Plugin de costo (`src/graphql/seguridad.ts`)

- Constante `COSTO_MAXIMO = 5000`.
- Función pura `calcularCosto({ esquema, documento, operacion, variables }): number`, independiente de Apollo para probarla en unitarios.
- `pluginLimiteDeCosto(): ApolloServerPlugin<ContextoGraphQL>` que en `requestDidStart → didResolveOperation`:
  1. Coacciona las variables con `getVariableValues` de `graphql`. Si la coerción falla, no decide: Apollo responde luego `BAD_USER_INPUT` con HTTP 400 (`status400ForVariableCoercionErrors` de F01).
  2. Recorre la operación seleccionada y, para cada campo con argumentos `limit` u `offset`, obtiene sus valores con `getArgumentValues` y los valida con `esquemaPaginacion`. Fuera de rango: lanza `BAD_USER_INPUT` con `extensions.http.status = 400`.
  3. Calcula el costo. Si supera `COSTO_MAXIMO`, lanza `GraphQLError('La consulta supera el costo máximo permitido.', { extensions: { code: 'TOO_MANY_REQUESTS', http: { status: 400 } } })`. El mensaje no incluye el costo ni el documento.
- La paginación se valida antes que el costo, para que `limit: 1000000` reciba `BAD_USER_INPUT` (corregible por el cliente) y no `TOO_MANY_REQUESTS`.
- `crearAplicacion` registra `plugins: [pluginLimiteDeCosto()]` junto con `...opcionesDeValidacion` de S27. Los tests de resolvers construyen su servidor controlado con los mismos objetos.

### Fórmula de costo

```
costo(campo)     = 1 + m(campo) × Σ costo(hijos)     (hoja: 1)
m(campo)         = limit efectivo si el campo es lista con argumento limit
                 = 20 (LIMIT_POR_DEFECTO) si es lista sin argumento limit
                 = 1 si no es lista
costo(operación) = Σ costo(campos raíz)
```

- `__typename` vale 0. Los alias cuentan por separado. Fragments nombrados e inline se expanden con el tipo de su condición. Las directivas `@skip`/`@include` se ignoran (estimación estática y conservadora).
- Las listas sin paginar (`Pedido.items`, `variedades`, `reportePorOrigen`, `__schema.types`) usan 20: es el máximo de ítems de un pedido nuevo y una cota razonable del resto. Los pedidos históricos con más de 20 ítems siguen pendientes en 01; si se pagina `items`, su `limit` pasa a regir el factor.
- Los campos de introspección siguen la misma regla. Con S27 la profundidad está acotada a 6 y `limit` a 50, así que el cálculo es finito y entra en un `number` sin pérdida relevante. Se puede cortar el recorrido apenas se supera el presupuesto.
- Memoización por fragment nombrado dentro de una petición, como en S27.

### Valores de referencia

| Selección | Costo | Resultado |
|---|---:|---|
| Barra C07: `pendientes: pedidos(estado: PENDIENTE)` y `enPreparacion: pedidos(estado: EN_PREPARACION)`, cada uno `{ id estado creadoEn mesa { numero } items { cantidad producto { nombre } } }` con página por defecto | 2 × 1.321 = **2.642** | Acepta |
| F10: `pedidos(limit: 20) { id estado total creadoEn mesa { numero } items { cantidad subtotal producto { nombre precio variedad { nombre } } } }` | **2.941** | Acepta |
| Introspección de S27-CA-06: `__schema { types { fields { type { ofType { name } } } } }` | **1.222** | Acepta |
| Introspección de S28-CA-06: `__schema { types { fields { args { type { name } } } } }` | **16.422** | Rechaza |
| La barra con `limit: 50` por estado | 2 × 3.301 = 6.602 | Rechaza: la barra pide hasta 20 por estado |

Detalle de F10: `variedad { nombre }` = 2; `producto` = 1 + (1 + 1 + 2) = 5; `items` = 1 + 20 × (1 + 1 + 5) = 141; `mesa` = 2; cada pedido = 1 + 1 + 1 + 1 + 2 + 141 = 147; `pedidos` = 1 + 20 × 147 = 2.941.

### Errores

| Situación | HTTP | `extensions.code` | Mensaje visible |
|---|---:|---|---|
| `limit` u `offset` fuera de rango | 400 | `BAD_USER_INPUT` | «Los parámetros de paginación están fuera del rango permitido.» |
| Costo estimado > 5.000 | 400 | `TOO_MANY_REQUESTS` | «La consulta supera el costo máximo permitido.» |

**HTTP 400 y no 429.** El rechazo no depende de la frecuencia de peticiones sino de la forma de una petición, igual que los demás rechazos previos a la ejecución (validación, profundidad). El código `TOO_MANY_REQUESTS` es el que fija la consigna para el exceso de costo. El 429 queda para el límite de intentos de S26 si el grupo lo decide allí.

### Zod

`zod@4.1.12` es el candidato de P05. Si F02 o F04 lo incorporan antes, S28 usa esa versión. Si S28 es el primero, lo agrega fijado en `package.json` y lockfile, coordinado con Vladimir.

### Estrategia de pruebas

| CA | Archivo | Nivel | Notas |
|---|---|---|---|
| S28-CA-01, 03 | `tests/unit/s28-costo.test.ts` | Unitario | `calcularCosto` sobre el esquema controlado. Valores esperados calculados a mano y documentados en el test. |
| S28-CA-04 | `tests/unit/s28-paginacion.test.ts` | Unitario | `leerPaginacion` con `test.each` sobre los bordes. |
| S28-CA-02, 05 | `tests/resolvers/s28-costo.test.ts` | Resolvers | `ApolloServer` controlado con `...opcionesDeValidacion` y `plugins: [pluginLimiteDeCosto()]`, resolvers espía y `executeOperation`. Afirma `http.status` 400. |
| S28-CA-06 | `tests/integration/s28-costo.test.ts` | Integración HTTP | `crearAplicacion()` + Supertest, mismo origen y JSON. |

El esquema controlado reutiliza `tests/fixtures/s27-esquema.ts` de S27 y le agrega argumentos `limit`/`offset` y `estado` a las listas, sin alterar las operaciones de S27. Los archivos siguen la selección de suites de S27 (prefijo `s28-`) y las reglas de portabilidad (sin symlinks, sin `execFile` sobre `npm`, sin señales POSIX).

## Risks / Trade-offs

- [El presupuesto 5.000 y el factor 20 son estimaciones, no costo medido] → Los valores de referencia muestran el margen de las selecciones legítimas. F10 mide el SQL real y, si hace falta ajustar, se cambia la spec en un commit propio antes que los tests.
- [S28-CA-06 depende de que la introspección esté habilitada en test] → Mismo criterio que S27: si S25 la deshabilita en test, se reemplaza por una lista real (F02 o S30) en un commit de spec.
- [Un cliente legítimo podría superar el presupuesto con un panel muy combinado] → C05 verifica su operación combinada contra `calcularCosto`. Las pantallas piden solo los campos necesarios, como exige la consigna.
- [Doble validación de paginación (plugin y resolver)] → Comparten `esquemaPaginacion`, así que no pueden divergir. El plugin rechaza antes de ejecutar y el resolver solo obtiene los valores efectivos.
- [Conflictos en `seguridad.ts` y `app.ts` con S26, S27 y S31] → Integración secuencial después de S27. S28 agrega exportaciones sin modificar `formatError`.

## Migration Plan

Sin migración de datos ni cambios de SDL. Revertir el cambio quita el plugin y la lectura común; las listas que la usen vuelven a necesitar sus propios valores por defecto. Debe integrarse antes de F04, F09 y de las listas anidadas de S30.

## Open Questions

- Si las selecciones reales de F02, F06 o C05 resultan más caras de lo previsto, ajustar el factor de listas sin paginar o el presupuesto en la spec antes de modificar tests.
