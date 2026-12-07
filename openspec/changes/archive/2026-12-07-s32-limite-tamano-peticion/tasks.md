# Tareas S32

Ejecutar la fase RED completa sobre la implementación existente antes de tocar el parser. Registrar por criterio el SHA, el comando y el resultado inicial. Registrar como regresiones los casos que ya pasen. Mantener las expectativas de F01, S27, S28 y S29.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| S32-CA-01 | `S32-CA-01 admite 102399 y 102400 bytes y rechaza 102401 antes de Apollo` | HTTP con Supertest |
| S32-CA-02 | `S32-CA-02 conserva los límites y controles de la carga REST` | HTTP con Supertest y P04 |
| S32-CA-03 | `S32-CA-03 cuenta bytes UTF-8 en el cuerpo JSON` | HTTP con Supertest |
| S32-CA-04 | `S32-CA-04 conserva la precedencia de los controles de transporte` | HTTP con Supertest |

## 1. RED

- [x] 1.1 Agregar `tests/integration/s32-tamano-peticion.test.ts` usando la fábrica real, P04 y Supertest. Cubrir S32-CA-01 con los tres cuerpos y S32-CA-03 con longitudes de cadena iguales y los bordes multibyte. Verificar los tamaños del JSON serializado con `Buffer.byteLength`. Para las aceptadas afirmar HTTP 200, los datos y una llamada a Apollo. Para las excedidas afirmar el HTTP 413 exacto y cero llamadas a Apollo. Restaurar el espía y cerrar la fábrica. Ejecutar los casos con 1 MiB aún configurado y registrar sus resultados reales.
- [x] 1.2 Agregar S32-CA-04 con solicitudes excedidas que aíslen método, origen y tipo de medio, y arreglos JSON a ambos lados del límite. Afirmar la precedencia y los cuerpos públicos vigentes, con cero invocaciones de Apollo. Ejecutar contra la base y registrar qué casos pasan como regresión.
- [x] 1.3 Agregar S32-CA-02 en la misma suite con el endpoint REST vigente, la sesión y el token de P04 y un directorio temporal. Cubrir 512 KiB decodificados exactos, un byte más, el límite del parser general y los rechazos por rol y CSRF. Afirmar que los mensajes 413 de REST se conservan y solo el caso admitido escribe un archivo. Ejecutar y registrar el resultado inicial.
- [x] 1.4 Ejecutar toda la suite de S32 sobre la misma base y guardar la evidencia por CA. El exceso de 102401 bytes en un objeto válido es el caso esperado de RED real. Mantener las expectativas aprobadas y completar esta fase antes de editar el código de aplicación.

### Evidencia RED del 7 de diciembre de 2026

Base `5a12cca0719f8b7915799b178ebf35410fc4e90e` en `feat/s32-implementacion`, con Node `v24.14.0` y Vitest `4.1.12`. El parser de `src/graphql/http.ts` conservaba `limit: '1mb'`. Se verificó PostgreSQL `16.15` en la base dedicada de P04 en `127.0.0.1:5434`, incluida la identidad del rol restringido y la marca de base de pruebas. Se comprobó la apertura y el cierre de un puerto efímero en loopback. Los servicios existentes siguieron activos.

```sh
ss -ltn
pg_isready -h 127.0.0.1 -p 5434
rg -n 'express.json' src/graphql/http.ts
npm exec -- vitest run --project http tests/integration/s32-tamano-peticion.test.ts --reporter=verbose
```

Vitest salió con código `1`. Pasaron 9 de 12 casos y fallaron 3 por el límite GraphQL vigente.

| Criterio | Regresiones confirmadas | Fallo real y causa |
| --- | --- | --- |
| S32-CA-01 | 2/3. Los cuerpos de 102399 y 102400 bytes devolvieron HTTP 200 con `data.yo: null` y una llamada a Apollo cada uno. | El objeto de 102401 bytes también devolvió 200 con `data.yo: null` y una llamada a Apollo. Sigue por debajo de 1 MiB, por lo que el parser actual lo admite antes de la ejecución. |
| S32-CA-02 | 1/1. El ADMIN con CSRF válido subió la imagen de 524288 bytes y recibió 201. Los excesos devolvieron sus respectivos 413 de archivo y parser general. La falta de token y el rol insuficiente recibieron 403. Solo se escribió la imagen admitida. | Todas las comprobaciones de REST pasaron. |
| S32-CA-03 | 2/3. Los cuerpos ASCII y multibyte de 102400 bytes devolvieron 200 con una llamada a Apollo cada uno. | El cuerpo UTF-8 de 102401 bytes, con la misma longitud de cadena que el ASCII admitido, también llegó a Apollo y devolvió 200. El parser cuenta los bytes con su máximo actual de 1 MiB. |
| S32-CA-04 | 4/5. Método, origen y tipo conservaron 405, 403 y 415. El arreglo de 102400 bytes devolvió 400. Ninguno invocó Apollo. | El arreglo de 102401 bytes devolvió 400 con `Solicitud JSON inválida.` y cero llamadas a Apollo. El parser de 1 MiB lo dejó pasar hasta que el control de forma aplicó S29. |

### Ampliación RED de S32-CA-01 con gzip

Se repitió la suite completa contra `5a12cca0719f8b7915799b178ebf35410fc4e90e`, con el parser de GraphQL en 1 MiB y P04 en `127.0.0.1:5434`.

```sh
npm exec -- vitest run --project http tests/integration/s32-tamano-peticion.test.ts --reporter=verbose
```

Antes de comprimir, cada prueba afirmó la longitud UTF-8 del JSON serializado. Los bytes gzip quedaron por debajo de 102400 en ambos casos y se enviaron como binario con `Content-Encoding: gzip` a la fábrica real.

| Bytes descomprimidos | Esperado | Resultado real |
| --- | --- | --- |
| 102400 | HTTP 200, una llamada a Apollo | Regresión confirmada. HTTP 200 con `data.yo: null` y una llamada a Apollo. |
| 102401 | HTTP 413 con el mensaje de tamaño y cero llamadas a Apollo | RED. HTTP 200 con `data.yo: null` y una llamada a Apollo. El cuerpo descomprimido todavía cabe en el límite de 1 MiB. |

Vitest salió con código `1`. Pasaron **10 de 14 casos** y fallaron **4**. Las doce pruebas originales conservaron sus expectativas y repitieron sus resultados (9 aprobadas y 3 fallidas). La corrida de diagnóstico donde el cliente serializaba el búfer gzip como JSON quedó fuera de estos resultados.

## 2. GREEN

- [x] 2.1 Cambiar únicamente el límite de `express.json` en `src/graphql/http.ts` a 102400 bytes. Reutilizar `manejarErrorJson` y mantener el orden de la frontera. Ejecutar la suite S32 completa y comprobar los cuatro CA con las expectativas registradas en RED.

### Evidencia GREEN del 7 de diciembre de 2026

Base RED `d6ee2df`. En la aplicación solo cambió el valor del límite de `express.json` del router GraphQL, de 1 MiB a 102400 bytes. Se mantuvieron el manejador de errores y el orden de la frontera.

```sh
npm exec -- vitest run --project http tests/integration/s32-tamano-peticion.test.ts --reporter=verbose
```

Con Node `v24.14.0`, Vitest `4.1.12` y P04 local en `127.0.0.1:5434`, pasaron **14 de 14 pruebas**.

| Criterio | Resultado GREEN |
| --- | --- |
| S32-CA-01 | 5/5. 102399 y 102400 bytes devuelven HTTP 200. Con gzip, 102400 bytes descomprimidos también devuelven 200. Los objetos de 102401 bytes, comprimidos o sin comprimir, reciben HTTP 413 con el error público y cero llamadas a Apollo. |
| S32-CA-02 | 1/1. Se conservaron la carga REST de 512 KiB, sus rechazos por tamaño, ADMIN y CSRF, y el 413 del parser general. |
| S32-CA-03 | 3/3. El mismo largo de cadena produce resultados distintos si cambia su tamaño en bytes UTF-8. |
| S32-CA-04 | 5/5. Método, origen y tipo mantienen 405, 403 y 415. El arreglo dentro del límite devuelve 400 y el excedido devuelve 413 antes de Apollo. |

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar S32 en los proyectos `http` y `seguridad` y conservar las regresiones de F01/S27/S28/S29 y TP4. Ejecutar `npm run test:smoke:docker` sobre el proyecto aislado para incluir F01-CA-06.
- [x] 3.2 Ejecutar `openspec validate s32-limite-tamano-peticion --strict` y `git diff --check`. Verificar el diff de implementación contra la evidencia RED. Preservar los tests de F01 y los parsers, rutas y controles de REST. Registrar los resultados reales.

### Evidencia de verificación integrada

| Comando o comprobación | Resultado |
| --- | --- |
| `npm run typecheck` | Pasó sin errores. |
| `npm test -- --reporter=verbose` | 110/110 pruebas en 19 archivos. Los 14 casos de S32 pasaron en el proyecto `http`. |
| `npm run test:seguridad -- --reporter=verbose` | 86/86 pruebas en 12 archivos. Los 14 casos de S32 pasaron en el proyecto `seguridad`. |
| `npm run check:security` | 37/37 controles críticos cubiertos. Siguen pendientes las recomendaciones `AUTH-13` y `CFG-05`. |
| `COMPOSE_PROGRESS=plain npm run test:smoke:docker` | F01-CA-06 pasó, 1/1. Compose usó un proyecto y un volumen propios y un puerto efímero en loopback. Retiró los contenedores, la red y el volumen del smoke. Los contenedores preexistentes se conservaron. |
| `openspec validate s32-limite-tamano-peticion --strict` y `git diff --check` | Pasaron. El diff contra `d6ee2df` conserva las pruebas RED, las demás pruebas y la configuración. |

Antes de iniciar las pruebas, `ss -ltn` confirmó que el puerto 8080 estaba ocupado y `pg_isready -h 127.0.0.1 -p 5434` confirmó la disponibilidad de P04. Las suites locales usaron P04 y puertos efímeros. El smoke usó su propia base Docker.

## Workflow follow-up

- Vincular la evidencia a la reflexión de la falla 32 en D05. La regresión REST puede reutilizarse en C05-CA-02 cuando se integre su recorrido de cliente.
