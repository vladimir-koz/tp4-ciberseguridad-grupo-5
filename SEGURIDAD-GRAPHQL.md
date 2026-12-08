# Seguridad GraphQL: fallas 25 a 32

Base revisada: `dev` en `129acde` (08/12/2026).

**Sobre la observación:** no se registró cómo se comportaba cada falla antes de corregirla. La explicación de cada riesgo es teórica; solo se informa como observado lo que figura en la sección de verificación.

| Falla | Tema | Estado |
|---|---|---|
| 25 | Introspección en producción | Pendiente |
| 26 | Abuso de alias | Parcial: falta el login GraphQL (F08) |
| 27 | Consultas profundas | Integrada |
| 28 | Consultas costosas | Integrada |
| 29 | Batching | Integrada |
| 30 | Autorización por campo | Pendiente (solo spec) |
| 31 | Mensajes que filtran el esquema | Integrada |
| 32 | Tamaño de petición | Integrada |

## 25. Introspección abierta en producción

- **Qué es:** cualquiera puede pedir el esquema completo y conocer tipos, campos y operaciones.
- **Cómo se observó:** PENDIENTE.
- **Cómo se corrigió:** PENDIENTE (S25). Apollo desactiva la introspección por defecto con `NODE_ENV=production`, pero el proyecto todavía no lo configura ni lo prueba de forma explícita.
- **Test:** PENDIENTE.
- **En un proyecto real:** además de desactivarla, publicaríamos el esquema solo en un registro interno. Ocultarlo no reemplaza la autorización.

## 26. Abuso de alias

- **Qué es:** con alias, una sola petición repite el mismo campo muchas veces, por ejemplo varios intentos de login.
- **Cómo se observó:** PENDIENTE: observación manual.
- **Cómo se corrigió:** máximo 5 alias por operación seleccionada, contando fragments (`contarAlias`, en `src/graphql/seguridad.ts`). El rechazo es HTTP 400 `TOO_MANY_REQUESTS`. El presupuesto de 5 fallos cada 15 minutos está en `src/services/limite-intentos-login.ts`.
- **Pendiente:** conectar ese presupuesto a la mutation de login (F08) y probarlo con el login real.
- **Test:** `tests/integration/s26-alias.test.ts` (S26-CA-01, 03, 07) y `tests/integration/s26-intentos-login.test.ts` (S26-CA-05, 06).
- **Trazabilidad:** PR #51; rojo `7c7f8c7`, verde `c10215b`.
- **En un proyecto real:** guardaríamos los intentos en un almacén compartido, para que el límite valga entre varias instancias y reinicios, y combinaríamos IP y cuenta.

## 27. Consultas profundas

- **Qué es:** consultas muy anidadas que multiplican el trabajo del servidor.
- **Cómo se observó:** PENDIENTE: observación manual.
- **Cómo se corrigió:** regla de validación con profundidad máxima 6 (`limiteDeProfundidad`). Expande fragments y rechaza antes de ejecutar.
- **Test:** `tests/integration/s27-profundidad.test.ts` (S27-CA-06), además de pruebas unitarias y de resolvers `s27-profundidad`.
- **Trazabilidad:** PR #28; rojo `51b13a0`, verde `0da8f0b`.
- **Pendiente:** regresión sobre las relaciones reales al integrar S30.
- **En un proyecto real:** ajustaríamos el máximo según las consultas reales del front o permitiríamos solo consultas registradas.

## 28. Consultas costosas

- **Qué es:** una consulta poco profunda puede pedir listas grandes y ser muy cara.
- **Cómo se observó:** PENDIENTE: observación manual.
- **Cómo se corrigió:** presupuesto de 5000 por operación (`pluginLimiteDeCosto`) y paginación validada, con 20 por defecto y 50 como máximo.
- **Test:** `tests/integration/s28-costo.test.ts` (S28-CA-06) y pruebas unitarias `s28-costo` y `s28-paginacion`.
- **Trazabilidad:** PR #30; rojo `900de08`, verde `2d91879`.
- **En un proyecto real:** asignaríamos pesos por campo según mediciones y sumaríamos un presupuesto por cliente en el tiempo.

## 29. Batching sin límite

- **Qué es:** enviar un arreglo de operaciones en una sola petición para eludir límites por petición.
- **Cómo se observó:** PENDIENTE: observación manual.
- **Cómo se corrigió:** `allowBatchedHttpRequests: false` en `src/app.ts`, y `src/graphql/http.ts` rechaza el arreglo con HTTP 400 antes de llegar a Apollo.
- **Test:** `tests/integration/s29-batching.test.ts` (S29-CA-01, 02).
- **Trazabilidad:** PR #35; `62909fb`. Es un test de regresión: el control ya estaba activo, por eso no hay commit rojo.
- **En un proyecto real:** si hiciera falta batching, lo limitaríamos a pocas operaciones y aplicaríamos los presupuestos a la suma.

## 30. Autorización por campo ausente

- **Qué es:** proteger solo la operación permite llegar a datos sensibles a través de relaciones.
- **Cómo se observó:** PENDIENTE.
- **Cómo se corrigió:** PENDIENTE. La spec está integrada (PR #36, `openspec/changes/s30-autorizacion-campo/`), sin implementación.
- **Test:** PENDIENTE.
- **En un proyecto real:** centralizaríamos las reglas de acceso y auditaríamos los accesos a datos de contacto.

## 31. Mensajes que filtran el esquema

- **Qué es:** los errores sugieren nombres de campos o muestran detalles internos.
- **Cómo se observó:** PENDIENTE: observación manual.
- **Cómo se corrigió:** `hideSchemaDetailsFromClientErrors` en producción, sin stacktraces, y `formatError` reemplaza los mensajes de validación e internos por textos fijos.
- **Test:** `tests/integration/s31-errores-seguros.test.ts` (S31-CA-02, 03) y `tests/unit/s31-errores-seguros.test.ts`.
- **Trazabilidad:** PR #49; rojo `a5fa5fd`, verde `99ae3ce`.
- **En un proyecto real:** registraríamos el error completo en el servidor con un identificador y devolveríamos solo ese identificador.

## 32. Tamaño de petición sin límite

- **Qué es:** cuerpos enormes consumen memoria y CPU antes de validar la consulta.
- **Cómo se observó:** PENDIENTE: observación manual.
- **Cómo se corrigió:** parser propio de `/graphql` con límite de 102400 bytes (100 KiB); responde HTTP 413.
- **Test:** `tests/integration/s32-tamano-peticion.test.ts` (S32-CA-01 a 04).
- **Trazabilidad:** PR #40; rojo `d6ee2df`, verde `291d7e6`.
- **En un proyecto real:** limitaríamos también en el proxy de entrada, antes de que la petición llegue a la aplicación.

## Verificación

Ejecutada por Claude en un entorno Linux sobre `129acde`:

- `npm run test:seguridad`: 121/121.
- `npm run check:security`: 37/37 controles críticos.
- `npm run typecheck`: sin errores.
- `npm test`: 196/198. Las 2 fallas son de `f04-migracion`, porque ese entorno ejecutaba como root e `initdb` no lo permite.

Observación manual en localhost: PENDIENTE.