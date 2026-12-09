# Tareas C05 — Panel administrativo GraphQL

## 1. Preparación y RED

- [x] 1.1 Registrar el PR humano de SPEC integrado, el SHA base y la conformidad de `trazabilidad.md`. Verificar P04, PostgreSQL 16 y puertos antes de las pruebas. Preservar el código del sitio, de la barra y del seguimiento C06.
- [x] 1.2 Escribir pruebas de navegador simulado en `tests/unit/c05-panel-admin.test.ts` para C05-CA-01/04/08. Reutilizar el DOM de pruebas existente. Cubrir arranque, identidad ADMIN y no ADMIN, revocación, login/logout y fallos, envío protegido de credenciales desde el formulario, resumen con IDs ascendentes de F06 y presentación descendente, bordes del offset, selección de detalle, transiciones, respuestas demoradas, envíos duplicados y errores conservando el último resultado.
- [x] 1.3 Completar `tests/unit/c05-panel-admin.test.ts` con C05-CA-03/05/06/07. Verificar pestañas y texto, proyecciones, formularios y errores. Cubrir importes con centavos, promedios con más de dos decimales, enteros grandes, coeficientes enviados como texto, filtros y fechas UTC. Ejercitar cambio de rol propio y ajeno, contraseña propia, moderación con nulos históricos y conectividad booleana. Validar documentos nombrados contra el SDL real, incluida la selección de ítems solo en el detalle.
- [x] 1.4 Para C05-CA-02/03, fijar el contrato del transporte en `tests/unit/c05-transporte-imagen.test.ts` y cubrir la frontera real con Supertest en `tests/integration/c05-imagenes.test.ts`. Verificar POST y JSON, credenciales y token de F09, éxito y publicación de la imagen, método, CSRF ausente, desfasado o de otra sesión, rechazos de rol y origen, firma, tipo, Base64, tope y ausencia de escritura en rechazos. Usar solo P04 verificado, uploads temporales y fixtures autorizadas. Cubrir archivo conservado y reintento acotado en los tests del panel.
- [x] 1.5 Adaptar durante RED solamente la verificación de exportaciones de C01-CA-07 en `tests/unit/c01-cliente-graphql.test.ts` al delta aprobado, conservando las comprobaciones de importación pura, CSP y el resto de la batería C01. Añadir patrones C05 mínimos en los proyectos `seguridad` y `seguridad-graphql` de Vitest para descubrir los casos HTTP y de UI/transporte.
- [x] 1.6 Ejecutar los tests específicos y las regresiones C01, F06, F07, F08, F09, S28, S30 y S32 pertinentes. Registrar comandos, SHA, resultados reales por criterio y motivos de fallos. Clasificar como regresiones los comportamientos que ya pasan. Fijar un commit RED local con `git ci-ia` para revisión, antes de cualquier cambio productivo.

### Evidencia RED

- SPEC aprobada e integrada por el PR #80. La base de `feat/front-admin` es `267ac154063429635db647e19e66366d6a38e768`, con los artefactos de la SPEC idénticos a `5f4cf05`. Se aplicó la trazabilidad contra la consigna original.
- Se verificaron `127.0.0.1:5434`, loopback, PostgreSQL 16.15, la marca y los permisos de P04, `origen_test`, el rol `origen_test_app`, la mesa F04 de prueba y la restricción de estados F06. Las pruebas de imágenes usan el directorio temporal del banco HTTP.
- Las pruebas de UI montan el HTML vigente y ejecutan `admin.js` con el DOM mínimo compartido, el SDL real en la comprobación de documentos y `fetch` simulado en las pruebas de comportamiento. El transporte comprueba el cliente real C01. La prueba de subida pasa por la fábrica real y Supertest con F09 para emitir el token.
- Se adaptó únicamente la expectativa de exportaciones de C01-CA-07 según el delta aprobado. La importación pura, la interfaz `consultar` y las demás aserciones C01 se conservan. Vitest descubre el archivo Supertest en `seguridad` y los dos de unidad en `seguridad-graphql`.
- `npm test -- --reporter=dot --reporter=json --outputFile.json=/tmp/c05-red/focal-final.json c05 c01 f06 f07 f08 f09 s28 s30 s32`. **377 casos, 332 aprobados y 45 fallidos** en 29 archivos. En C05 hay **51 casos, 7 aprobados y 44 fallidos**. Un fallo adicional corresponde a C01-CA-07 por el delta de exportaciones. Los restantes 325 casos de regresión seleccionados pasan.
- `npm run test:seguridad` completo con reportes dot y JSON. **415 casos, 371 aprobados y 44 fallidos** en 39 archivos. Pasaron los 364 casos preexistentes; los 44 fallos son de C05.
- `npm test -- --reporter=dot --reporter=json --outputFile.json=/tmp/c05-red/general-final.json`. **707 casos, 662 aprobados y 45 fallidos** en 78 archivos. Los 45 fallos coinciden con la selección focal: 44 de C05 y uno de C01-CA-07. Pasaron los otros 655 casos preexistentes.
- Pasaron `npm run typecheck`, OpenSpec estricto (22/22), `npm run check:security` (37/37 críticos, dos controles recomendados preexistentes) y `git diff --check`.

| Criterio | Pasan | Fallan | Resultado observado en la base |
| --- | ---: | ---: | --- |
| C05-CA-01 | 0 | 6 | El panel usa informes y pedidos REST, la tabla carece de detalle GraphQL y el selector sigue enviando la transición REST. Todavía no aplica el recuento F09 ni la ventana de S28. |
| C05-CA-02 | 5 | 15 | Pasan las regresiones del alias, método de solo lectura, origen/CSRF previo al router y rechazo de dos identidades insuficientes. El cliente todavía usa la subida y el token legados, falta `subirImagen` y el POST de la ruta definitiva devuelve 404 cuando supera los guardas. |
| C05-CA-03 | 2 | 5 | El DOM vigente conserva texto literal y pestañas permitidas. La validación estática de las 23 operaciones de la SPEC contra el SDL también pasa. Quedan rojos la carga como módulo sin diagnóstico desde el panel y los cuatro casos de normalización del transporte faltante. |
| C05-CA-04 | 0 | 6 | La restauración y las mutaciones siguen por REST. Un rol no ADMIN todavía puede mostrar el panel, el formulario no declara POST y no se comprueban la sesión efectiva ni los rechazos GraphQL. |
| C05-CA-05 | 0 | 2 | El panel carga el catálogo público por REST y convierte coeficientes a número. Carece del flujo GraphQL de edición parcial y baja administrativa. |
| C05-CA-06 | 0 | 3 | La vista usa reportes REST, formatea con `Number` y carece del formulario y operación de intervalos UTC de F09. |
| C05-CA-07 | 0 | 3 | El panel usa roles, contraseña y conexión por REST y todavía carece de moderación GraphQL. La conexión imprime salida cruda en lugar del booleano. |
| C05-CA-08 | 0 | 4 | Faltan páginas S28, tratamiento de datos parciales, descarte de respuestas viejas y bloqueo de guardado mientras espera. |

Regresiones previas aprobadas en la selección: C01 6, F06 43, F07 82, F08 32, F09 106, S28 30, S30 12 y S32 14. La única adaptación al comportamiento previo que queda en RED es C01-CA-07. El informe de Vitest presentó fallos de aserción funcionales, sin fallos de infraestructura en la corrida registrada.

## 2. GREEN

- [x] 2.1 Tras autorización humana del RED, migrar `admin.html` y `admin.js` a C01/F08 y a la sesión ADMIN confirmada. Preservar CSP, pestañas y estructura visual. Retirar del panel el diagnóstico general y comprobar C05-CA-03/04/08.
- [x] 2.2 Migrar resumen, pedidos, detalle y cambio de estado. Aplicar la estrategia de paginación y límites de C05-CA-01/08 y reutilizar los permisos de F06 y S30.
- [x] 2.3 Migrar catálogo administrativo, reportes, usuarios, contraseña, moderación y conectividad. Conservar las formas de los decimales y los resultados confirmados. Ejecutar C05-CA-05/06/07 con las expectativas RED.
- [x] 2.4 Añadir `subirImagen` al transporte común, enlazar la emisión F09 y registrar la ruta definitiva con el mismo manejador que el alias transitorio. Ejecutar C05-CA-02/03 y las regresiones de C01, S32 y F09. Verificar las expectativas y fixtures fijados durante RED sin cambiarlos.

## 3. Verificación integrada y entrega

- [x] 3.1 Ejecutar la batería específica, `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run check:security`, `npm run test:e2e`, `openspec validate --all --strict` y `git diff --check`. Confirmar el descubrimiento de C05 en seguridad, la identidad de los tests y fixtures respecto del RED y la ausencia de cambios en SDL y Codegen. Validar cada documento del panel contra el SDL y medir costo y profundidad con las páginas del diseño.
- [x] 3.2 Verificar el panel real en Chromium con una instancia en loopback y un P04 descartable del banco existente. Preparar un ADMIN de fixture con bcrypt dentro de esa base verificada y limpiar la instancia al finalizar. Cubrir visualmente login, resumen, detalle, catálogo, reportes y confirmación de imagen, y registrar plataforma, pasos, resultado, consola, CSP y red sin datos sensibles. Reutilizar Playwright instalado sin cambiar el setup, las fixtures compartidas ni los recorridos E04/E05.
- [x] 3.3 Realizar commit GREEN local para revisión con resultados por criterio. Archivar mediante OpenSpec en un commit local separado cuando la etapa esté verificada y autorizada. E04 continúa desde `dev` después de la integración manual de C05.

### Evidencia GREEN

- RED corregido `9a8ae01880227aed5d932e79352ad3b38c390fb7`. La prueba CA-03 puede leer el diseño activo o archivado. Se verificó identidad de pruebas y fixtures contra ese SHA, además de ausencia de cambios en SDL, Codegen y dependencias.
- C05-CA-01 **6/6**, CA-02 **20/20**, CA-03 **7/7**, CA-04 **6/6**, CA-05 **2/2**, CA-06 **3/3**, CA-07 **3/3**, CA-08 **4/4**. La ejecución focal `npm test -- --reporter=dot c05` aprobó **51/51**.
- `npm run typecheck` aprobado. `npm test` **707/707** en 78 archivos. `npm run test:seguridad` **415/415** en 39 archivos. `npm run check:security` **37/37** críticos, con dos recomendaciones preexistentes. `npm run test:e2e` **2/2** recorridos existentes de Chromium. OpenSpec estricto **22/22** y `git diff --check` aprobados.
- Los 23 documentos reales del panel coinciden con el diseño aprobado y se validaron contra el SDL. Profundidad dentro del máximo de 6 y costo máximo observado 501/5000 con páginas de hasta 50 e intervalos permitidos.
- Aceptación real separada en Chromium sin interfaz, Linux. Se reutilizaron el provisionamiento P04 de E03 y la fábrica real en loopback con puerto efímero. Un rol de preparación insertó un ADMIN de prueba con bcrypt en la base descartable. Se verificaron login, resumen, detalle, catálogo, reportes, subida confirmada y limpieza de tablas al cerrar sesión. La única llamada REST del panel fue el POST de imagen. Sin errores de página, consola, CSP o HTTP 5xx. Se cerraron Chromium, HTTP, Apollo y el clúster propio. No se agregaron recorridos E04 ni cambios de configuración Playwright.
- La tabla informa el alcance cuando hay más de 10.050 pedidos. El panel conserva el alias de imagen del TP4 durante la transición de C08.

### Verificación posterior al archivado

- `npm test -- --reporter=dot`, **707/707** en 78 archivos. La corrida incluyó C05-CA-03 con el diseño ya archivado. La selección adicional de CA-03 del panel aprobó **3/3**.
- `openspec validate --all --strict`, **22/22**. `git diff --check` aprobado. Se consolidaron los ocho requisitos en `panel-administrativo-web` y la modificación aprobada de C01 en `cliente-graphql`.
