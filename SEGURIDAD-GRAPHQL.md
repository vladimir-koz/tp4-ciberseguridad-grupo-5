# Seguridad GraphQL: fallas 25 a 32

Base revisada: `dev` en `c2e1734` (10/12/2026).

**Sobre la observación:** en las fallas 25, 26, 29, 31 y 32 se observó el comportamiento ya corregido; no se registró el estado previo, así que la explicación de esos riesgos es teórica. Las fallas 27, 28 y 30 indican su propia evidencia.

| Falla | Tema | Estado |
|---|---|---|
| 25 | Introspección en producción | Integrada |
| 26 | Abuso de alias | Integrada |
| 27 | Consultas profundas | Integrada |
| 28 | Consultas costosas | Integrada |
| 29 | Batching | Integrada |
| 30 | Autorización por campo | Integrada |
| 31 | Mensajes que filtran el esquema | Integrada |
| 32 | Tamaño de petición | Integrada |

## 25. Introspección abierta en producción

- **Qué es:** cualquiera puede pedir el esquema completo y conocer tipos, campos y operaciones.
- **Cómo se observó:** el 08/12/2026, en localhost con `NODE_ENV=production` y desde la consola del navegador, `{ __schema { queryType { name } } }` respondió HTTP 400 `GRAPHQL_VALIDATION_FAILED`, sin datos del esquema.
- **Cómo se corrigió:** en `src/app.ts`, `introspection` queda desactivada cuando el entorno es de producción y se agrega `ApolloServerPluginLandingPageDisabled`. Fuera de producción sigue disponible para desarrollar.
- **Test:** `tests/integration/s25-introspeccion.test.ts` y `tests/resolvers/s25-introspeccion.test.ts`.
- **Trazabilidad:** spec PR #55; PR #56; rojo `e594297`, verde `0f9c62b`.
- **En un proyecto real:** además de desactivarla, publicaríamos el esquema solo en un registro interno. Ocultarlo no reemplaza la autorización.

## 26. Abuso de alias

- **Qué es:** con alias, una sola petición repite el mismo campo muchas veces, por ejemplo varios intentos de login.
- **Cómo se observó:** el 08/12/2026, en localhost, una consulta con seis alias respondió HTTP 400 `TOO_MANY_REQUESTS`. Con la mutation `login` y datos incorrectos, los primeros cinco intentos respondieron `UNAUTHENTICATED` y el sexto y séptimo `TOO_MANY_REQUESTS` (HTTP 200, con el error en `errors`).
- **Cómo se corrigió:** máximo 5 alias por operación seleccionada, contando fragments (`contarAlias`), con HTTP 400 `TOO_MANY_REQUESTS`. Además, la mutation `login` consume un presupuesto de 5 fallos cada 15 minutos por IP (`src/services/limite-intentos-login.ts`). Hasta C08 ese presupuesto se compartía con el login REST; desde que C08 retiró REST (#86) solo aplica a GraphQL.
- **Test:** `tests/integration/s26-alias.test.ts`, `tests/integration/s26-intentos-login.test.ts` y `tests/integration/f08-autenticacion.test.ts` (F08-CA-06, intentos alcanzados por GraphQL).
- **Trazabilidad:** S26: PR #51, rojo `7c7f8c7`, verde `c10215b`. Login GraphQL (F08): PR #53, rojo `483c7d0`, verde `feb1fbb`.
- **En un proyecto real:** guardaríamos los intentos en un almacén compartido, para que el límite valga entre varias instancias y reinicios, y combinaríamos IP y cuenta.

## 27. Consultas profundas

- **Qué es:** consultas muy anidadas (por ejemplo `pedido { mesa { pedidos { mesa { … } } } }`) que multiplican el trabajo del servidor y de la base.
- **Cómo se observó:** en el commit rojo `51b13a0`, S27-CA-06 envió por `POST /graphql` a la app local una consulta válida de 7 niveles (introspección, la única relación profunda del SDL en ese momento) y recibió HTTP 200 con datos. Al implementar la regla se midió además su costo de validación: con 24 fragments encadenados que se incluyen dos veces cada uno, una versión sin memoización tardó 1,7 s y la final, 16 ms.
- **Cómo se corrigió:** regla de validación propia con profundidad máxima 6 (`limiteDeProfundidad`): el campo raíz es el nivel 1, expande fragments, `__typename` no suma, memoiza cada fragment y corta la medición al pasar el límite. Se registra con `maxRecursiveSelections: true`, así Apollo la ejecuta solo sobre documentos que ya pasaron las reglas estándar (sin ciclos). El rechazo es HTTP 400 con `GRAPHQL_VALIDATION_FAILED`, antes de ejecutar resolvers.
- **Test:** `tests/integration/s27-profundidad.test.ts` (S27-CA-06), unitarios y resolvers `s27-profundidad` (borde 6/7, fragments, alias, ciclos y fragments reutilizados) y la regresión sobre la relación real `Mesa.pedidos` en S30-CA-03.
- **Trazabilidad:** spec PR #24; PR #28; rojo `51b13a0`, verde `0da8f0b`.
- **En un proyecto real:** ajustaríamos el máximo según las consultas reales del front o permitiríamos solo consultas registradas.

## 28. Consultas costosas

- **Qué es:** una consulta poco profunda puede pedir listas grandes y ser muy cara.
- **Cómo se observó:** en el commit rojo `900de08`, S28-CA-06 envió a la app local una consulta de profundidad 6 y costo estimado 16.422 (listas de introspección anidadas) y recibió HTTP 200 con datos. Los costos de referencia del front quedan muy por debajo del presupuesto: la cola de la barra cuesta 2.642 y la lectura de 20 pedidos con detalle de F10, 2.941.
- **Cómo se corrigió:** presupuesto de 5.000 por operación (`pluginLimiteDeCosto`, en `didResolveOperation`, sobre la operación seleccionada con sus variables). Cada campo vale 1 más el costo de su subselección por su cardinalidad (`limit`, o 20 si la lista no se pagina). La paginación se valida antes que el costo: `limit` de 1 a 50 (20 por defecto) y `offset` hasta 10.000, con `BAD_USER_INPUT`. El exceso de costo responde `TOO_MANY_REQUESTS` con HTTP 400, sin ejecutar.
- **Test:** `tests/integration/s28-costo.test.ts` (S28-CA-06), unitarios `s28-costo` y `s28-paginacion` y resolvers `s28-costo`.
- **Trazabilidad:** spec PR #27; PR #30; rojo `900de08`, verde `2d91879`.
- **Relacionado (F10):** el costo acota cuánto se pide, pero no cuántas consultas SQL hace el servidor. Sin DataLoader, la lectura de 20 pedidos con ítems, productos y mesas ejecutaba 101 consultas; con F10 son 4 (`tests/integration/f10-n-mas-uno.test.ts`, PR #61).
- **En un proyecto real:** asignaríamos pesos por campo según mediciones y sumaríamos un presupuesto por cliente en el tiempo.

## 29. Batching sin límite

- **Qué es:** enviar un arreglo de operaciones en una sola petición para eludir límites por petición.
- **Cómo se observó:** el 08/12/2026, en localhost, un arreglo con dos operaciones respondió HTTP 400 `Solicitud JSON inválida.`
- **Cómo se corrigió:** `allowBatchedHttpRequests: false` en `src/app.ts`, y `src/graphql/http.ts` rechaza el arreglo con HTTP 400 antes de llegar a Apollo.
- **Test:** `tests/integration/s29-batching.test.ts` (S29-CA-01, 02).
- **Trazabilidad:** PR #35; `62909fb`. Es un test de regresión: el control ya estaba activo, por eso no hay commit rojo.
- **En un proyecto real:** si hiciera falta batching, lo limitaríamos a pocas operaciones y aplicaríamos los presupuestos a la suma.

## 30. Autorización por campo ausente

- **Qué es:** proteger solo la operación permite llegar a datos sensibles a través de relaciones: desde el seguimiento público `pedido(id)` se podría navegar a `mesa { pedidos }` y al contacto de otros clientes.
- **Cómo se observó:** en el TP4, `GET /api/pedidos/:id` es público y devuelve el contacto del cliente: el caso TP4 «GET /api/pedidos/:id devuelve el pedido con sus items» lo comprueba sin sesión. Al revisar el código para F06 se encontró además que `GET /api/pedidos` y `PATCH /api/pedidos/:id/estado` no exigen sesión ni rol (hallazgo informado al grupo; C08 retiró esas rutas en el PR #86). En GraphQL, S30-CA-04 envía como anónimo y como mozo la misma consulta con `cliente` y `mesa { pedidos }`.
- **Cómo se corrigió:** `Mesa.pedidos` y `Pedido.cliente` se agregaron anulables y con el control de rol dentro de su propio resolver (`soloPersonal`), antes de leer la base. Un anónimo recibe `null` con `UNAUTHENTICATED` en esos campos y conserva los datos públicos; un cliente recibe `FORBIDDEN`; ADMIN, BARISTA y MOZO ven los datos. El resolver de `Pedido.cliente` es explícito: sin él, el resolver por defecto devolvería el contacto a cualquiera. Los loaders de F10 no deciden permisos: la carga ocurre después del control.
- **Test:** `tests/integration/s30-autorizacion-campo.test.ts` (S30-CA-04: el anónimo no ve el contacto ni otros pedidos de la mesa), resolvers `s30-autorizacion-campo` (acceso directo, con alias y en fragments) y unitario de `soloPersonal`.
- **Trazabilidad:** spec PR #36 y correcciones `977d227` y `ba225e4`; PR #60; rojo `4cae51d`, verde `a82b734`.
- **En un proyecto real:** el seguimiento usaría un código no adivinable en lugar del ID secuencial, centralizaríamos las reglas de acceso por campo (por ejemplo, con directivas revisadas) y auditaríamos los accesos a datos de contacto.

## 31. Mensajes que filtran el esquema

- **Qué es:** los errores sugieren nombres de campos o muestran detalles internos.
- **Cómo se observó:** el 08/12/2026, en localhost en modo producción, al pedir el campo inexistente `productoz` la respuesta fue HTTP 400 `GRAPHQL_VALIDATION_FAILED` con un mensaje genérico, sin sugerir `productos`.
- **Cómo se corrigió:** `hideSchemaDetailsFromClientErrors` en producción, sin stacktraces, y `formatError` reemplaza los mensajes de validación e internos por textos fijos.
- **Test:** `tests/integration/s31-errores-seguros.test.ts` (S31-CA-02, 03) y `tests/unit/s31-errores-seguros.test.ts`.
- **Trazabilidad:** PR #49; rojo `a5fa5fd`, verde `99ae3ce`.
- **En un proyecto real:** registraríamos el error completo en el servidor con un identificador y devolveríamos solo ese identificador.

## 32. Tamaño de petición sin límite

- **Qué es:** cuerpos enormes consumen memoria y CPU antes de validar la consulta.
- **Cómo se observó:** el 08/12/2026, en localhost, un cuerpo con 110.000 caracteres de relleno respondió HTTP 413 `La solicitud supera el límite de tamaño.`
- **Cómo se corrigió:** parser propio de `/graphql` con límite de 102400 bytes (100 KiB); responde HTTP 413.
- **Test:** `tests/integration/s32-tamano-peticion.test.ts` (S32-CA-01 a 04).
- **Trazabilidad:** PR #40; rojo `d6ee2df`, verde `291d7e6`.
- **En un proyecto real:** limitaríamos también en el proxy de entrada, antes de que la petición llegue a la aplicación.

## Verificación

Ejecutada por Claude en un entorno Linux, con un usuario sin privilegios, sobre `c2e1734`:

- `npm test`: 706/706 en 79 archivos.
- `npm run test:seguridad`: 448/448.
- `npm run check:security`: 37/37 controles críticos, con los avisos recomendados `AUTH-13` y `CFG-05`.
- `npm run typecheck`: sin errores.

Una ejecución anterior sobre `a116889` mostró fallas en pruebas de migración. Se debían, al menos en `f04-migracion`, a que ese entorno corría como root e `initdb` no lo permite; con un usuario sin privilegios desaparecieron.

Observación manual en localhost (fallas 25, 26, 29, 31 y 32): realizada por Jano el 08/12/2026 con la aplicación en Docker y modo producción.