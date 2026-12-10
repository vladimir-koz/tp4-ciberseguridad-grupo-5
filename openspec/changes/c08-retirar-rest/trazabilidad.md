# Trazabilidad — C08

Fuente normativa: `TP_final_GraphQL.pdf` de 15 páginas. Base comparada: `fb9c965` en dev. La matriz de origen usa líneas del SHA `d23f953` del plan. Los destinos son candidatos revisados, sujetos a demostrar equivalencia por aserción durante RED. Las pruebas antiguas no se retiran por coincidencia de nombre o por el resultado agregado de una suite.

| Página | Requisito textual | Criterio |
| --- | --- | --- |
| 2 | «Se eliminan. Toda la funcionalidad pasa a POST /graphql» | C08-CA-01, rutas retiradas |
| 2 | «POST /api/admin/imagenes» con «las validaciones del TP4» y «GET /api/salud … para el healthcheck de Docker» | C08-CA-01, excepciones vigentes |
| 5 | «Toda la API vive en POST /graphql. Las mutaciones nunca se aceptan por GET» | C08-CA-01, frontera de negocio |
| 7 | «No existe ninguna query de diagnóstico, y formatError oculta el stack y el detalle interno» | C08-CA-01/02, router y SDL sin diagnóstico y checker sensible a reintroducción |
| 2 y 10 | «Cada test REST pasa a tener su equivalente contra /graphql» y «Los tests funcionales del TP4 que siguen teniendo sentido se migran, no se borran» | C08-CA-02, conservar cada aserción aplicable |
| 7, 8 y 10 | «Cada falla … se cubre con un test en npm run test:seguridad» y «npm run test:seguridad, npm run check:security y npm run test:e2e tienen que quedar en verde» | C08-CA-02, suites y checker final |

## Rutas retiradas y equivalentes

Los paths de la tabla se expresan bajo `/api`. Las pruebas de retirada usan una URL concreta por patrón y no dependen del resultado de una llamada previa a la ruta que se quiere retirar.

| Método y path anterior | Continuidad |
| --- | --- |
| GET `/csrf-token` | Solo `csrfTokenImagenes` para una sesión ADMIN, por GraphQL. |
| GET `/_diagnostico` | Supresión exigida por la consigna. |
| POST `/auth/login`, POST `/auth/logout`, GET `/auth/yo` | `login`, `logout`, `yo`. |
| GET `/productos`, GET `/productos/variedades`, GET `/productos/:id` | `productos`, `variedades`, `producto`. |
| GET `/pedidos`, POST `/pedidos`, GET `/pedidos/:id`, PATCH `/pedidos/:id/estado` | `pedidos`, `crearPedido`, `pedido`, `cambiarEstadoPedido` con sus permisos actuales. |
| GET `/reportes/facturacion`, `/reportes/cantidad-vendida`, `/reportes/mas-vendido`, `/reportes/ticket-promedio`, `/reportes/ventas-por-variedad` | Los cinco informes de F09. Se conserva también `reportePorOrigen` con su SDL vigente. |
| GET y POST `/comentarios`, DELETE `/comentarios/:id` | `resenas`, `crearResena` con autor de sesión, `eliminarResena` con rol ADMIN. |
| GET `/admin/usuarios`, PUT `/admin/usuarios/:id` | `usuarios` o `usuariosPaginados`, `actualizarUsuario` y `cambiarRol` con los contratos separados de F09. |
| POST `/admin/productos`, PUT y DELETE `/admin/productos/:id` | `crearProducto`, `actualizarProducto`, `desactivarProducto`. |
| POST `/admin/cambiar-contrasena`, POST `/admin/probar-conexion` | `cambiarContrasenaPropia`, `probarConexion`. |
| POST `/admin/subir-archivo` | Se conserva exclusivamente `POST /api/admin/imagenes`. |

## Inventario funcional de origen

| Archivo y casos | Aserciones a conservar y destino GraphQL |
| --- | --- |
| `productos.test.ts` (9) | 11 catálogo completo y 18 mezcla de orígenes/pastelería → F02-CA-01. 28 nueve espressos, 35 dos productos de pastelería y 41 Colombia → F02-CA-02. 48 precio calculado y 56 todos los precios de referencia → F03-CA-01. 69 detalle y 78 inexistente → F02-CA-03, `null` según p. 6. |
| `pedidos.test.ts` (5) | 10 total y estado del pedido original TP4, 32 precio por cantidad → F04-CA-01/F03; conservar los dos juegos de datos TP4 y E04. 45 listado → F06-CA-01 con personal; 52 detalle e ítems → F05-CA-01 público; 68 transición → F06-CA-03 con rol y estado válidos. |
| `auth.test.ts` (6) | 24 login correcto y 33 identidad con cookie → F08-CA-01; 45 contraseña errónea y 51 cuenta inexistente → F08-CA-02; 56 sesión ausente → `yo: null` con HTTP 200; 61 cierre → `logout: true` e invalidación efectiva. |
| `reportes.test.ts` (8) | 10 facturación, 17 incremento tras alta, 51 unidades, 57 más vendido y 66 variedad → F09-CA-07 con ADMIN, montos exactos y los mismos datos de referencia. 74 sitio, 80 panel y 85 salud → F01-CA-06 y C08-CA-01 en su frontera HTTP existente. |

## Inventario de seguridad de origen

| Archivo y líneas | Aserciones a conservar |
| --- | --- |
| `seguridad.test.ts` 167, 182, 196, 210 | Las variantes de SQL del catálogo (texto y origen), mesa y reporte conservan validación y parametrización. F02-CA-04, F06-CA-01 y F09-CA-08/14. Verificar que una entrada no amplía resultados ni expone datos. |
| 232 | Conexión real P04 con rol operativo no superusuario. Retener también la verificación de Docker correspondiente en E06. |
| 252, 263, 273 | Errores públicos de entradas inválidas y login, ausencia de HTML interpretado y control DOM. F01, S31, F08 y tests C01/C05. |
| 306 | Origen y CSRF de GraphQL y protección independiente del upload con sesión/origen/token. F01, F07, F08 y C05-CA-02/F09-CA-13. |
| 357, 384, 405 | Cantidades negativas y no numéricas, longitud de reseña, códigos aplicables y ausencia de escrituras. F04-CA-03 y F07-CA-03. |
| 425 | Archivos rechazados y ausencia de escritura fuera del destino. C05-CA-02 en la ruta definitiva. |
| 488, 505, 532, 557 | Hash persistido, atributos de cookie en ambos entornos, ID impredecible y cierre con revocación. F08-CA-01/03/05/07. |
| 582, 601 | Prohibición de acceso administrativo con rol insuficiente y de cambio de rol propio. F09-CA-02/04, S30 y C05-CA-02 para upload. |
| 631, 650 | Rechazos de las dos variantes originales de destino y ausencia de proceso. F09-CA-12. |
| 675, 700, 715 | Ausencia de diagnóstico, errores públicos sin trazas y cabeceras. C08-CA-01, F01 y S31. |
| `seguridad-login.test.ts` 40, 58, 72 | Mensajes indistinguibles y las dos variantes de regresión SQL de login sin sesión ni datos devueltos. F08-CA-02/07 por GraphQL. |
| `seguridad-fuerza-bruta.test.ts` 33, 63 | Bloqueo efectivo y recuperación con reloj controlado, conservando los errores de ejecución y el cupo. S26-CA-02/05 y F08-CA-06. |

La tabla de auditoría de controles 1–24 complementa estos 57 casos con las verificaciones dedicadas de expiración, parámetros de sesión, Docker y checker. La cobertura de S25–S32 conserva sus ocho grupos y las aserciones de rechazo previo sin efectos. El checker sigue siendo estático; las comprobaciones de comportamiento permanecen en Vitest, Supertest y Playwright.

## Dependencias transitorias en las pruebas integradas

- `tests/helpers.ts` y `tests/fixtures/f09-http.ts`: usar fábrica, banco P04 y cookie emitida por GraphQL. Emitir token nuevo solo para imágenes.
- F01, F02, F04, F05, F07, F08, F09, S26 y S30: separar preparaciones y comparativas REST de los casos del contrato GraphQL. Sustituir la comparación en vivo con el comportamiento histórico ya fijado donde era parte del aserto. Conservar los casos de concurrencia, autorización, revocación y errores, incluida la evidencia de que el retiro elimina rutas de pedidos y reseñas.
- E03: verificar revocación de las sesiones restauradas con `yo`, sin referencias a `/api/auth/yo`. C05 y S32: conservar el upload probado en la ruta definitiva y convertir las aserciones del alias a comprobaciones de ausencia. Preservar las comprobaciones de los límites de cuerpo distintos. Los mocks de frontend solo se actualizan si sostienen una expectativa de C08 que cambia de manera justificada.
