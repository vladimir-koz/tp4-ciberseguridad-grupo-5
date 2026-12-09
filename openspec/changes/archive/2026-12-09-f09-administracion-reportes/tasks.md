# Tareas F09

La SPEC parte de `dev` en `3b9daf9` y reutiliza los contratos integrados. Definir el SHA y el PR de SPEC efectivamente integrado antes de iniciar RED. Registrar el SHA de base, el comando y el resultado real de cada CA. Toda prueba nueva se escribe y ejecuta antes de su implementación. Clasificar como regresiones los controles que ya pasen.

## 1. Revisión previa

- [x] 1.1 Recuperar «Spec F09 pendiente» (`06a2149`) sin eliminarlo. Contrastar la propuesta, los 14 criterios y el inventario REST con las 15 páginas del enunciado, y verificar los contratos de F02, F03, F04, F07, F08, S26, S28 y S30 integrados.
- [x] 1.2 Registrar el PR humano de SPEC integrado, con la tabla de trazabilidad. Revisar las firmas de la p. 4, el límite de salida de `ReporteOrigen`, la coordinación de sesiones y los guardas REST transitorios. Los límites se reproducen con fixtures de prueba. No consultar un histórico real para preparar esta SPEC.

## 2. RED

- [x] 2.1 Escribir pruebas de resolver para F09-CA-01/02/04/05. Verificar proyección sin secretos, permisos con y sin sesión y por campo, la firma sin argumentos de `usuarios`, la página inicial y vacía de `usuariosPaginados`, ID propio, inexistente, entradas estrictas y conflicto de username. Instrumentar servicios para confirmar que los rechazos de autorización evitan la lectura y la escritura. Verificar `Usuario` de F08 y los permisos de campo de S30 con resultados parciales permitidos.
- [x] 2.2 Escribir pruebas de integración P04 para F09-CA-03 y F09-CA-10. Usar dos sesiones de una cuenta y una sesión independiente, cubrir cambio efectivo, repetición, rollback y relectura de identidad en la misma petición. Verificar que la sesión previa pierde autorización en REST y GraphQL, que un inicio posterior observa el rol correcto y que cambiar la contraseña propia conserva la sesión y que el perfil editado se refleja en ambas entradas. Coordinar los dos órdenes de finalización con barreras controladas, junto con el caso de bcrypt previo a un cambio de contraseña. Verificar que el PUT REST combinado comparte la escritura y revocación.
- [x] 2.3 Escribir pruebas de resolver e integración para F09-CA-06. Verificar alta, cambios incluidos sus coeficientes, baja lógica, filtros, campos de edición, variedades válidas e inválidas, una variedad sin productos activos, campos omitidos, nulos históricos, precio no proyectable y referencias de ventas intactas. Cubrir validación de valores, duplicados y prueba de que el precio vigente viene del dominio compartido de F03.
- [x] 2.4 Escribir pruebas de integración para F09-CA-07 e incluir un fixture con estados variados, cancelados, producto inactivo y empate por unidades. Comparar los cinco reportes nuevos con el resultado REST sobre el mismo conjunto usando agente ADMIN. Ajustar en RED únicamente las expectativas de acceso y la autenticación de fixtures existentes (`tests/reportes.test.ts`, `tests/seguridad.test.ts` y otros llamadores comprobados), conservando las aserciones de cálculo y parametrización. Agregar amparo explícito de ADMIN, anónimo y otros roles en cada ruta de reportes. Cubrir fuentes de sumas, promedio por cabecera, renglones por nombre, unidades por tipo y vacío.
- [x] 2.5 Escribir pruebas unitarias y P04 para F09-CA-08/09. Cubrir extremos abiertos, explícitos, equivalentes en distinta zona, iguales, inválidos o invertidos. Ejercitar cancelados, casos acordados para pastelería, retiro, variedades editadas y fechas ausentes, y las fronteras de centavos, precisión de microsegundos y los dos extremos de GraphQL `Int`, un exceso por una unidad, grupos que conservan centavos y centavos que suman un entero. Verificar valores numéricos de salida antes y en el límite, error genérico y `data: null` cuando un grupo no es representable y ausencia de cambios en PostgreSQL. Comprobar la semántica de fechas nulas sin relajar el esquema de F04. Verificar que se usan valores parametrizados, que el agregado se calcula antes de convertir y que los históricos quedan intactos.
- [x] 2.6 Verificar F09-CA-11 con la suite de F07 y registrar qué pruebas ya pasan como regresión. Cubrir ADMIN, roles insuficientes y anónimo, y comprobar que un rechazo conserva la reseña. Reutilizar las pruebas existentes cuando expongan la misma frontera y el mismo efecto. Agregar pruebas de REST con sesión, rol administrativo y token válidos, y con ausencia de alguno de los controles.
- [x] 2.7 Escribir pruebas unitarias para F09-CA-12 con un ejecutor simulado. Verificar lista exacta, normalización, salida booleana, tiempos y salida acotados, opción sin shell, ausencia de creación de proceso en rechazos y normalización de error interno.
- [x] 2.8 Escribir pruebas Supertest para F09-CA-13. Verificar token, cookie y cabeceras en la fábrica real, e interoperabilidad con la ruta REST vigente. Usar agentes de prueba, una imagen válida y uploads temporales. Cubrir sesión distinta o regenerada, roles, origen y ausencia de escritura en rechazos. Incluir login serial seguido de emisión con la sesión vigente, verificando la cookie efectiva de la siguiente petición REST. Conservar regresiones TP4 de carga y tamaño.
- [x] 2.9 Escribir pruebas de selección y costo para F09-CA-14. Cubrir S28 en las listas reales, con valores por defecto y límites literales y por variable. Verificar una operación del panel dentro del presupuesto y una operación mixta por encima de 5.000 con profundidad válida, sin ejecución de resolvers. Verificar además la proyección pública de errores.
- [x] 2.10 Ejecutar las pruebas de F09 sobre la base anterior a su implementación y vincular en esta tarea el archivo, comando, resultado y causa por CA. Verificar primero el destino P04 y los puertos de las suites que usan servicios. Completar la evidencia RED antes de incorporar el SDL y los resolvers de F09.

### Evidencia RED

- Base de todas las pruebas `bf49cb21adae0655b5944acbc364754d80612cb2` en la rama local `feat/admin-graphql`. El primer padre de `dev` confirma la integración de F09 en el PR #77 y de E04 en el #78. Los artefactos de requisitos se tomaron de esa base.
- P04 verificado antes de las pruebas en `127.0.0.1:5434`, PostgreSQL 16.15, base `origen_test` y rol `origen_test_app`. Pasaron `esDestinoP04`, las comprobaciones de identidad y permisos, la presencia de la mesa de fixture deshabilitada y la restricción de estados F06. Se confirmó que `pedidos.creado_en` es `NOT NULL`; el caso de nulos históricos se cubre en la prueba de resolver sin cambiar el esquema.
- Los nuevos archivos de resolver usan la fábrica Apollo efectiva y dobles de DB y proceso. Las pruebas HTTP pasan por Supertest y el fixture protegido de P04. `tests/reportes.test.ts` y la regresión de reportes de `tests/seguridad.test.ts` usan un agente ADMIN para que los guardas previstos no oculten sus aserciones originales. Los dos patrones de Vitest incorporan los cuatro archivos nuevos a los proyectos de seguridad.
- `npm test -- f09 tests/reportes.test.ts tests/integration/f07-resenas.test.ts tests/integration/s30-autorizacion-campo.test.ts tests/resolvers/s30-autorizacion-campo.test.ts` con reportes default y JSON. **151 casos, 47 aprobados y 104 fallidos** en 8 archivos, con código 1 por el RED. De los 106 casos nuevos, 2 pasan como regresión y 104 fallan. Las regresiones seleccionadas previas pasan completas: F07 (30), S30 (7) y reportes/sitio REST (8).
- `./node_modules/.bin/vitest list --project seguridad --project seguridad-graphql --filesOnly f09` descubre los tres archivos de integración y el de resolvers.
- `npm test` completo con reportes dot y JSON. **656 casos, 552 aprobados y 104 fallidos** en 75 archivos, con código 1 por el mismo RED. Las 550 pruebas previas pasaron, incluido el proyecto E03.
- `npm run test:seguridad` con reportes dot y JSON. **364 casos, 260 aprobados y 104 fallidos** en 36 archivos, con código 1 por los mismos casos RED. Las 258 pruebas previas pasaron.
- Pasaron `npm run typecheck`, `openspec validate --all --strict` (21/21), `npm run check:security` (37/37 críticos, dos recomendaciones preexistentes) y `git diff --check`.

| Criterio | Archivo de pruebas | Pasan | Fallan | Resultado observado en la base |
| --- | --- | ---: | ---: | --- |
| F09-CA-01 | Resolver de administración e integración de usuarios | 0 | 3 | `Usuario` conserva sus campos públicos, pero falta `usuarios` en la introspección y no existen las dos lecturas de usuarios. |
| F09-CA-02 | Resolver de administración e integraciones de usuarios y reportes | 0 | 24 | Las operaciones nuevas se rechazan al validar el SDL, antes de evaluar el rol. Los cinco reportes REST todavía devuelven 200 a anónimo y personal sin rol ADMIN. Los siete casos existentes de S30 pasan. |
| F09-CA-03 | Integración de usuarios | 0 | 9 | Falta `cambiarRol`, por lo que las variantes GraphQL no llegan a resolver ni a confirmar la escritura. El PUT REST sí escribe nombre y rol, pero la sesión previa sigue vigente. |
| F09-CA-04 | Integración de usuarios | 0 | 4 | El SDL no contiene `cambiarRol`; se recibe `GRAPHQL_VALIDATION_FAILED` antes de validar ID, cuenta propia o inexistencia. |
| F09-CA-05 | Integración de usuarios | 0 | 7 | Faltan la mutación y su input; las ediciones y las coerciones previstas no llegan a ejecutarse. |
| F09-CA-06 | Resolver de administración e integración de catálogo y reportes | 0 | 10 | Faltan las operaciones y los tipos administrativos de catálogo; quedan sin ejecución los cálculos, validaciones y lecturas esperados. |
| F09-CA-07 | Integración de catálogo y reportes | 0 | 2 | Los reportes REST responden, pero sus cinco equivalentes GraphQL faltan en el SDL. |
| F09-CA-08 | Resolver de administración e integración de catálogo y reportes | 0 | 9 | La operación no existe. El rechazo ocurre antes de validar fechas o consultar el agregado parametrizado. |
| F09-CA-09 | Resolver de administración e integración de catálogo y reportes | 0 | 9 | La introspección devuelve nulo para `ReporteOrigen`; consultar el agregado falla por validación. Las fixtures de centavos, extremos y desbordes pueden persistirse en P04. |
| F09-CA-10 | Integración de usuarios | 0 | 7 | La mutación no existe; los casos de validación, bcrypt y autenticación concurrente no alcanzan la lógica de cambio. |
| F09-CA-11 | Integración de seguridad y regresiones de F07 | 2 | 2 | En REST ADMIN con token válido borra y ADMIN sin token recibe 403. Con token válido, anónimo y cliente reciben 200 en vez de 401 y 403 y el registro de fixture se borra. Los 30 casos previos de F07 pasan. |
| F09-CA-12 | Resolver de administración | 0 | 7 | `probarConexion` se rechaza al validar el documento; el ejecutor simulado no se invoca. |
| F09-CA-13 | Integración de seguridad | 0 | 5 | No existe `csrfTokenImagenes`; el documento se rechaza antes de emitir token o cookie y de verificar la subida cruzada. |
| F09-CA-14 | Resolver de administración e integración de catálogo y reportes | 0 | 6 | La ausencia de campos administrativos provoca un rechazo de documento antes de S28 o del filtro de la aplicación. |

## 3. GREEN

- [x] 3.1 Incorporar SDL y tipos Codegen aprobados. Reutilizar la autorización por rol y campo y las proyecciones de usuario. Implementar `usuarios`, `usuariosPaginados`, `actualizarUsuario` y `cambiarRol` con el mecanismo de sesión de F08 y la coordinación compartida entre las escrituras y la emisión de sesión de ambos transportes. Ejecutar F09-CA-01 a F09-CA-05, incluida la prueba de revocación REST y GraphQL.
- [x] 3.2 Incorporar la lista de administración y las mutaciones de producto sobre `catalogo.service.ts`, las variedades de F02 y el dominio de precios de F03. Verificar todos los casos de F09-CA-06 con sus expectativas de RED.
- [x] 3.3 Exponer los cinco reportes equivalentes y el nuevo por origen, con validación Zod, SQL parametrizado, agrupaciones y proyección exacta dentro de `Int` para el reporte de origen. Preservar precisión decimal en los cinco reportes complementarios. Proteger los cinco equivalentes REST. Ejecutar F09-CA-07 a F09-CA-09 sobre P04 y guardar evidencia de los planes de consulta con fixtures representativos.
- [x] 3.4 Incorporar el cambio de contraseña propia y reutilizar el contrato de moderación de F07. Ejecutar F09-CA-10/11 y comprobar que hay un solo resolver propietario del borrado. Aplicar ADMIN al borrado REST con CSRF intacto.
- [x] 3.5 Incorporar el servicio de conexión y la emisión de `csrfTokenImagenes` con el helper compartido de CSRF. Ejecutar F09-CA-12/13 con el ejecutor simulado y la carga de prueba en la ruta vigente.
- [x] 3.6 Verificar la integración de paginación, costo y errores con F01 y S28 en el SDL completo usando F09-CA-14. Mantener registradas las expectativas RED de los 14 criterios.

### Evidencia GREEN

- Base `c1fcc28df57fca0904f918f79ad7ad2e29707634` en `feat/admin-graphql`. P04 verificado en `127.0.0.1:5434`, PostgreSQL 16.15, con el rol operativo, la mesa deshabilitada y la restricción de estados F06. El esquema PostgreSQL conservó sus tablas, permisos e índices.
- Las escrituras de perfil y rol comparten transacción con bloqueo de fila. La coordinación por cuenta se mantiene desde la escritura hasta refrescar o revocar las sesiones, después del commit. Para emitir por REST o GraphQL, el autenticador PostgreSQL hace bcrypt fuera del turno y aporta una comprobación dentro del turno que vuelve a leer identidad, rol y credencial. Un fallo previo al commit, un cambio de rol sin efecto y los inicios intercalados están cubiertos por el RED.
- Se mantiene el guarda ADMIN antes del acceso al servicio, la autorización de campo S30 y la eliminación GraphQL de F07. Las consultas administrativas cargan sus servicios tras autorizar para preservar el aislamiento de los resolvers preexistentes. En la primera suite completa, cuatro archivos de resolvers requerían configuración PostgreSQL durante la importación. Al separar la carga, los cuatro archivos y el de resolvers F09 pasaron juntos (60 casos), sin cambios en los tests.
- Los reportes REST y el borrado de reseñas requieren ADMIN. La subida conserva su ruta transitoria y los límites del TP4. La emisión CSRF comparte firma, semilla y atributos con REST y usa el SID efectivo, incluido el que se crea dentro de la misma mutación serial.
- Los cinco reportes complementarios conservan sus fuentes y decimales. `ReporteOrigen` usa los importes unitarios de venta y convierte a `Int!` solo cuando el agregado en pesos o unidades es exacto y cabe. Un grupo incompatible genera el error interno público y no altera filas. Zod compara los instantes a microsegundos; PostgreSQL recibe los extremos parametrizados.
- Los dos controles de conexión del chequeo estático siguen verificando el ejecutor sin shell, sus límites y la lista permitida en el archivo al que se trasladó su implementación.

Casos de F09 aprobados por criterio en la corrida final de la suite general. `F09-CA-01` 3/3, `F09-CA-02` 24/24, `F09-CA-03` 9/9, `F09-CA-04` 4/4, `F09-CA-05` 7/7, `F09-CA-06` 10/10, `F09-CA-07` 2/2, `F09-CA-08` 9/9, `F09-CA-09` 9/9, `F09-CA-10` 7/7, `F09-CA-11` 4/4, `F09-CA-12` 7/7, `F09-CA-13` 5/5, `F09-CA-14` 6/6.

#### Planes de consulta en P04

Se ejecutó `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` sobre el SQL real de los servicios, con 360 pedidos, 1.080 ítems, tres productos, estados variados y pedidos de retiro y mesa. La carga de fixtures se hizo bajo la reserva P04 en una transacción revertida al finalizar. La consulta nombrada `PanelF09`, con páginas de 50, pasó como ADMIN con costo estimado 1.166 sobre 5.000. CLIENTE obtuvo `FORBIDDEN`.

| Informe | Filas de salida | Plan observado | Tiempo de ejecución observado |
| --- | ---: | --- | ---: |
| Facturación | 1 | Agregado de 360 cabeceras | 0,935 ms |
| Cantidad por tipo | 3 | Hash join de 1.080 ítems, agrupación y página | 8,358 ms |
| Más vendido | 1 | Hash join de 1.080 ítems, agrupación y límite | 8,275 ms |
| Ticket promedio | 1 | Agregado de 360 cabeceras | 0,968 ms |
| Ventas por variedad | 1 | Filtro por variedad, join de 360 ítems y página | 4,779 ms |
| Reporte de origen acotado | 3 | Join y agregado de 72 ítems | 96,452 ms |
| Reporte de origen sin fechas | 3 | Join y agregado de 864 ítems | 494,868 ms |

En esa fixture PostgreSQL eligió escaneos secuenciales. El índice existente de ítems por pedido no se usó en estos planes. El informe abierto agrega más filas aunque devuelva tres grupos. Los tiempos corresponden a una ejecución de prueba y no caracterizan el rendimiento sobre volúmenes históricos reales.

## 4. Verificación integrada

- [x] 4.1 Ejecutar `npm run codegen` dos veces y comparar byte por byte `resolvers-types.ts` y `resolvers-test-types.ts`. Ejecutar las suites específicas, `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run test:e2e`. Registrar resultados reales, verificar la inclusión de los casos F09 y revisar las regresiones de TP4, F01, S28 y los campos S30 ya integrados. Comprobar las operaciones nombradas que necesitará C05 y que GraphQL entrega solo las proyecciones autorizadas.
- [x] 4.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Verificar que el resultado preserva los datos históricos, el SDL propietario de las otras funcionalidades y los controles de las rutas REST de la fase de convivencia.
- [x] 4.3 Comparar con el commit RED todos los archivos de prueba fijados en esa etapa, incluidas las adaptaciones REST aprobadas. Registrar SHA, comandos y resultados por criterio. Archivar solo después de la verificación integrada.


### Resultados integrados de GREEN

| Verificación | Resultado |
| --- | --- |
| `npm test -- f09 tests/reportes.test.ts tests/resolvers/f08-identidad.test.ts tests/integration/f08-autenticacion.test.ts tests/integration/s26-intentos-login.test.ts tests/integration/f07-resenas.test.ts tests/integration/s30-autorizacion-campo.test.ts tests/resolvers/s30-autorizacion-campo.test.ts` | 180/180 en 11 archivos en la corrida focal inicial. El conjunto final F09 verificó 106/106 dentro de la suite general. |
| `npm run codegen` dos veces y `cmp` de las dos salidas | Coincidencia byte a byte. SHA-256 común `ca20477343e01c0e70a3e4c557e3534b4e4158fe90fa8b223a4ea507506f1d9e`; salida test `a594ac700180a2f423ed1429afa5407fb5b0d12e36a20f12f544213b0dc140fe`. |
| `npm run typecheck` | Aprobado. |
| `npm test` | 656/656 en 75 archivos sobre P04 y el proyecto E03. |
| `npm run test:seguridad` | 364/364 en 36 archivos. Los 106 casos F09 se descubren en los proyectos de seguridad. |
| `npm run check:security` | 37/37 críticos. Dos controles recomendados preexistentes siguen pendientes. |
| `npm run test:e2e` | 2/2 en Chromium sobre el entorno descartable E03. Casos E05-CA-01 y E05-CA-02. |
| `openspec validate --all --strict` | 21/21 sin fallos. |
| Comparación de SDL ejecutable | El esquema es igual al del commit RED más el delta aprobado, incluidos argumentos, nulabilidad y `ReporteOrigen`. |
| `git diff --check` y comparación con RED | Sin errores de formato. `tests/`, los fixtures y la configuración Vitest son idénticos al RED. |
