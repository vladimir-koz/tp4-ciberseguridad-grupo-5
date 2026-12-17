# Diseño S27

## Context

F01 (PR #23, `ea00d4c`) dejó la fábrica `src/app.ts::crearAplicacion`, que construye `ApolloServer` con `csrfPrevention`, batching desactivado y `formatError` de `src/graphql/seguridad.ts`, sin reglas de validación propias. El SDL actual solo expone `yo { usuario }`, cuya profundidad máxima válida es 2. Las relaciones recursivas del dominio (`Pedido.mesa`, `Mesa.pedidos`) llegan con F05 y S30. La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/limites-consultas-graphql/spec.md).

Comportamiento verificado en `@apollo/server` 4.13.0 instalado:

- `ValidationError` (`src/internalErrorClasses.ts`) envuelve cada error de validación con `extensions.code = GRAPHQL_VALIDATION_FAILED` y HTTP 400. El código lo fija Apollo, aunque la regla emita otro.
- Con `maxRecursiveSelections` activo, `requestPipeline` valida primero con `specifiedRules` más la regla de selecciones recursivas y ejecuta `validationRules` propias en una segunda pasada solo si la primera no tuvo errores.
- El `formatError` de F01 conserva `GRAPHQL_VALIDATION_FAILED` y reemplaza el mensaje por «El documento GraphQL no es válido para el esquema.».

## Goals / Non-Goals

**Goals**

- Una regla de profundidad propia, pura y probada en aislamiento, registrada en la fábrica real.
- Una única fuente de configuración de validación compartida por la aplicación y los tests de resolvers.
- Costo de validación acotado frente a fragments cíclicos o reutilizados.

**Non-Goals**

- Límite de alias e intentos de login (S26), costo y paginación (S28), tamaño de body (S32), batching (S29) e introspección en producción (S25).
- Cambiar `formatError` o los mensajes de errores de protocolo, que pertenecen a F01 y S31.
- Agregar tipos o relaciones al SDL. La regresión sobre la relación real se suma en S30.

## Decisions

### Métrica de profundidad

Profundidad de un campo = 1 + máxima profundidad de los campos de su subselección; un campo hoja vale 1. La profundidad de una operación es la máxima de sus campos raíz. Fragments nombrados e inline se expanden y no suman niveles. `__typename` vale 0 en cualquier nivel. Los alias no cambian nada. Las directivas `@skip`/`@include` se ignoran y la profundidad se calcula de forma estática (criterio conservador). Se valida el documento completo: si cualquier operación supera el límite, se rechaza todo el documento, como hace GraphQL con el resto de las reglas de validación.

Ejemplo de borde con el esquema controlado de las pruebas:

```graphql
# 6 niveles: pedido(1) mesa(2) pedidos(3) mesa(4) pedidos(5) id(6) → se acepta
query Seis { pedido(id: "1") { mesa { pedidos { mesa { pedidos { id } } } } } }

# 7 niveles: … pedidos(5) mesa(6) id(7) → se rechaza
query Siete { pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }
```

**Alternativa descartada: `graphql-depth-limit`.** La consigna lo cita como ejemplo, pero su conteo ignora los campos hoja (`{ a { b } }` vale 1 y no 2), lo que desplaza el borde 6/7 respecto de la métrica acordada en P05 («raíz como nivel 1»). Además suma una dependencia sin mantenimiento reciente. Una regla propia de pocas líneas sobre `graphql` 16 deja la métrica explícita y testeable.

**Introspección.** Los campos de introspección (`__schema`, `__type`) cuentan como cualquier otro. F01 rechaza GET con 405, así que no hay Sandbox que necesite introspección profunda, y Codegen lee el archivo SDL. S25 decide si la introspección existe en cada entorno.

### Ubicación y API en `src/graphql/seguridad.ts`

- `PROFUNDIDAD_MAXIMA = 6`.
- `limiteDeProfundidad(maximo: number): ValidationRule`. En `OperationDefinition` calcula la profundidad y, si excede, llama a `context.reportError(new GraphQLError('La consulta supera la profundidad máxima permitida.', { nodes: [operacion] }))`. El mensaje no incluye el documento ni nombres de campos.
- `opcionesDeValidacion = { validationRules: [limiteDeProfundidad(PROFUNDIDAD_MAXIMA)], maxRecursiveSelections: true }`, objeto tipado como subconjunto de `ApolloServerOptions`.
- `crearAplicacion` expande `...opcionesDeValidacion` en la configuración de `ApolloServer`. Los tests de resolvers construyen su servidor controlado con el mismo objeto, de modo que prueban la configuración real y no una copia.

S26 y S28 agregarán sus reglas al mismo arreglo `validationRules`. Por eso se exporta un único objeto de opciones y no reglas sueltas cableadas en `app.ts`.

### Costo acotado y fragments

- **Memoización por fragment.** La profundidad de un fragment nombrado no depende de dónde se inserta, así que se calcula una vez por nombre dentro de cada validación. Esto evita el recorrido exponencial de fragments reutilizados en cadena.
- **Defensa contra ciclos.** La regla lleva el conjunto de fragments en curso; un spread hacia un fragment que ya está en la pila vale 0 y no se recorre. En producción `NoFragmentCyclesRule` rechaza el ciclo en la primera pasada y la regla nunca lo ve, gracias a `maxRecursiveSelections`. La defensa propia existe para los tests unitarios, que ejecutan todas las reglas en una sola pasada, y para no depender del orden de Apollo.
- **Fragments desconocidos.** Un spread hacia un fragment inexistente vale 0. `KnownFragmentNamesRule` ya lo rechaza.
- **`maxRecursiveSelections: true`.** Activa el tope de selecciones recursivas de Apollo y, como efecto buscado, hace que las reglas propias corran solo sobre documentos que ya pasaron las reglas estándar (sin ciclos ni campos desconocidos).

### Errores

| Situación | HTTP | `extensions.code` | Mensaje visible |
|---|---:|---|---|
| Documento con profundidad > 6 | 400 | `GRAPHQL_VALIDATION_FAILED` | El que fija `formatError` de F01 para ese código: «El documento GraphQL no es válido para el esquema.» |

No se crea un código nuevo y no se modifica `formatError`. El mensaje específico de la regla se verifica en los unitarios (S27-CA-01 a 04), donde se observa el `GraphQLError` original. En resolvers e HTTP, que el rechazo se deba a la profundidad se demuestra con el par 6/7: la misma consulta con un nivel menos se ejecuta. Si el grupo decide en S31 exponer el mensaje específico, se cambia `formatError` en ese cambio sin tocar esta regla.

### Estrategia de pruebas

| CA | Archivo | Nivel | Notas |
|---|---|---|---|
| S27-CA-01, 02, 03, 04, 07 | `tests/unit/s27-profundidad.test.ts` | Unitario | `buildSchema` + `parse` + `validate(esquema, documento, [...specifiedRules, limiteDeProfundidad(6)])`. Sin Apollo ni PostgreSQL. |
| S27-CA-05 | `tests/resolvers/s27-profundidad.test.ts` | Resolvers | `ApolloServer` controlado con `...opcionesDeValidacion`, resolver espía y `executeOperation`. Sin PostgreSQL. |
| S27-CA-06 | `tests/integration/s27-profundidad.test.ts` | Integración HTTP | `crearAplicacion()` + Supertest, mismo origen y JSON, como F01-CA-01. Usa el banco HTTP de P04. |

El esquema controlado y las selecciones de la barra y F10 viven en `tests/fixtures/s27-esquema.ts`, que replica los tipos del contrato compartido de P05 sin importarlos del SDL real (todavía no existen).

**Selección de suites.** Hoy `test:seguridad` solo incluye `tests/seguridad*.test.ts`. Propuesta, a acordar con Vladimir porque S29/S32 necesitan lo mismo:

- Proyecto `seguridad` de `vitest.config.mts`: sumar `tests/integration/s2[5-9]-*.test.ts` y `tests/integration/s3[0-2]-*.test.ts`.
- Nuevo proyecto `seguridad-graphql`, sin el setup HTTP, con `tests/{unit,resolvers}/s2[5-9]-*.test.ts` y `tests/{unit,resolvers}/s3[0-2]-*.test.ts`.
- Script: `"test:seguridad": "vitest run --project seguridad --project seguridad-graphql"`.

Los casos se ejecutan desde `npm test` (por su carpeta) y desde `npm run test:seguridad` (por el prefijo), como prevé la matriz. Si S29 o S32 incorporan antes una selección equivalente, S27 la reutiliza y no se duplica.

**Portabilidad.** Las pruebas nuevas no usan symlinks, ni `execFile` sobre `npm`, ni señales POSIX, para correr igual en Linux y Windows.

## Risks / Trade-offs

- [S27-CA-06 depende de que la introspección esté habilitada en el entorno de test] → S25 debe mantenerla en dev/test. Si cambia, se reemplaza la consulta de introspección por la relación real de S30 en un commit de spec propio.
- [El cliente recibe un mensaje genérico y no sabe que el motivo es la profundidad] → El límite es público (documentado en README y `SEGURIDAD-GRAPHQL.md`) y las consultas del front son constantes que no se acercan al límite. Un mensaje específico se puede habilitar en S31.
- [Conflictos de edición en `seguridad.ts` y `app.ts` con S26, S28 y S31] → PR cortos e integración secuencial. S27 agrega exportaciones nuevas sin modificar `formatError`.
- [Rechazar el documento completo por una operación no seleccionada] → Es consistente con el resto de las reglas de validación de GraphQL y evita que un documento abusivo se reutilice cambiando `operationName`.
- [Cambio de selección de suites compartido] → Se acuerda con Vladimir antes del commit RED.

## Migration Plan

Sin migración de datos ni cambios de SDL. El despliegue es la nueva imagen. Revertir el cambio elimina la regla y deja el endpoint como en F01. El límite debe estar integrado antes de que S30 agregue `Mesa.pedidos`.
