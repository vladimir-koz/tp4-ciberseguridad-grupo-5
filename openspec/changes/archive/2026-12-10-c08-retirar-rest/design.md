# Diseño — C08 Retiro de REST legado

## Context

La consigna original exige eliminar las rutas REST migradas (p. 2), mantener negocio en POST GraphQL (p. 5), eliminar el diagnóstico (p. 7) y conservar la batería original con equivalentes sobre la nueva frontera (pp. 2 y 10). El plan asigna a C08 los criterios CA-01 y CA-02. Las referencias de este cambio corresponden a `dev` `fb9c965`.

## Goals / Non-Goals

- Dejar una única entrada de negocio GraphQL, el healthcheck y la subida protegida. Servir sitio, panel, barra, recursos y archivos permitidos como antes.
- Conservar cada aserción sustantiva del TP4 y las defensas nuevas. Adaptar el checker estático a los componentes que ejecutan los controles.
- A1–A8 y A10, cambios de esquema o de cálculo, ajustes de paginación, correcciones históricas, cambios de frontend funcional, reescrituras del checker y la infraestructura de entrega quedan fuera de alcance.

## Decisions

### Superficie final y controles (CA-01)

| Entrada | Contrato |
| --- | --- |
| `POST /graphql` | Transporte y ejecución actuales. Se conservan estados HTTP previos a la ejecución (incluidos 405, 413 y 415), códigos y errores públicos, prevención CSRF de Apollo, mismo origen, cookies y S25–S32. El SDL productivo y el SDL exclusivo de test quedan idénticos. |
| `GET /api/salud` | HTTP 200 y contrato de salud vigente; mismo path para Docker. Se conservan las respuestas HEAD implícitas de Express donde correspondan, sin registrar otra operación de negocio. |
| `POST /api/admin/imagenes` | JSON, parser de 1 MiB y 512 KiB decodificados. Mantener sesión ADMIN, origen, validación de token ligado a sesión, nombre, base64, validación de extensión y firma, escritura exclusiva y URL compartida con C05. Contrato actual `201 { mensaje, url, tipo, bytes }` y errores vigentes. |
| Recursos | Estáticos existentes y `/uploads` con filtro de nombres, CSP sandbox y sin listados. |
| Entradas retiradas de API | JSON HTTP 404 bajo `/api` con el manejador existente, incluso con sesión válida y token, sin ejecutar el handler legado ni escribir cookies o datos. |

En `src/app.ts`, retirar los mounts de auth, productos, pedidos, reportes, comentarios y diagnóstico, además de `GET /api/csrf-token` y las rutas administrativas distintas de imágenes. Retirar `/api/admin/subir-archivo`. Mantener el manejador 404 final, sin redirecciones ni aliases de compatibilidad. Limitar el parser REST y la cadena de CSRF/rol al POST de imágenes, respetando el orden y la precedencia actuales de sus errores. Dejar `csrfTokenImagenes` como única emisión del token de upload y conservar las formas admitidas por el middleware vigente en esa ruta. Las rutas retiradas no quedan bajo un guard global que devuelva 401 o 403 por su ausencia. Revisar el montaje real en vez de dar por retiradas rutas simplemente ocultas desde las pantallas.

Conservar las cookies, el servicio de intentos S26 y su adaptador GraphQL, los guardas de resolvers y campo, el error central y los servicios que aún usan GraphQL o la preparación de test. Retirar código exclusivamente REST solo si queda sin consumidores comprobados. Conservar el presupuesto de cinco fallos por IP cada quince minutos, incluyendo reservas concurrentes, liberación al acertar, expiración y `TOO_MANY_REQUESTS` de ejecución; ya no existe un segundo transporte de login con cabeceras HTTP 429. La protección de F08 para tokens de imágenes se prueba tras cambio de cuenta, cierre, y nuevo login de ADMIN, incluyendo token viejo con cookies nuevas y token actual emitido por GraphQL. No habilitar un emisor anónimo para conservar una prueba antigua.

### Migración de pruebas (CA-02)

La matriz de [trazabilidad](trazabilidad.md) parte de los casos originales de `d23f953` y confirma los archivos activos en la base indicada. El recuento de tests no sustituye la equivalencia. Antes de retirar un caso, registrar la aserción original y el archivo/línea y nombre de la prueba que la satisface. Cuando una prueba integrada ya cubre la aserción exacta, usarla como regresión sin duplicarla. Cuando falte una aserción o una variante, migrar el caso contra la fábrica real con operaciones nombradas y variables, manteniendo el dato comprobado, sus efectos y el error del contrato actual. Un 404 de la ruta retirada solamente acredita el retiro. Los controles de DB, Docker, DOM, cookies, cabeceras y archivos mantienen su evidencia en la capa que ejecuta el control.

El orden RED/GREEN importa: antes del retiro, registrar pruebas de superficie y del checker que fallan por el legado, y ejecutar los equivalentes migrados en la base actual. Las pruebas transitorias se sustituyen por su equivalente aprobado, sin debilitar sus aserciones. Tras aprobar RED se retiran fixtures y casos de convivencia que dependen de las rutas eliminadas. Los helpers de HTTP, cookie y token que aún usan REST se adaptan a la fábrica y a GraphQL, preservando aislamiento y semántica. Verificar inclusión explícita de los controles migrados en `npm run test:seguridad` y conservar los ocho grupos S25–S32.

### Checker de seguridad (CA-02)

Conservar los 37 controles críticos de la base y las dos recomendaciones, sin rebajar criticidad ni simular hallazgos. En `scripts/check-security.ts`, revisar los checks ligados a componentes retirados: `CSRF-01/03/04` separan el upload con token del POST GraphQL con origen y Apollo; `VAL-01/02/03` apuntan a validación efectiva en resolvers y upload; `AUTH-04` al adaptador y servicio S26 usados por el login real; `AUTH-14/15` a guardas por resolver y al router de imágenes, con prohibición del rol propio. `CFG-03/04` verifican que no se monte diagnóstico ni se expongan detalles internos, usando como fuente los archivos de entrada y el esquema vigentes. Retener `CMD-01/02/03` sobre el servicio conectado a F09 y el resto de los controles que conservan su fuente.

Un archivo retirado no vuelve verde una comprobación por omisión. Acotar cada detector a sus superficies reales y mantener el fallo cuando falta la fuente necesaria. Comprobar con fixtures estáticas que un comentario, una coincidencia en código ajeno o el simple traslado de archivos no valida un control. Para una muestra de guards, CSRF, login, diagnóstico y detalle interno, verificar caso positivo, ausencia o reintroducción y salida no cero ante una falla crítica. Esta evidencia complementa las pruebas de comportamiento con P04, sin automatizar ataques.

### Consolidación

Conservar evidencia de coexistencia en archivos históricos. Al consolidar, actualizar los propósitos de `endpoint-graphql` y `limite-intentos-login` para describir la API final y su login GraphQL. La sincronización de requisitos existentes mediante OpenSpec no reemplaza automáticamente esos propósitos.

## Risks / Trade-offs

- Hay suites integradas ya migradas que todavía usan endpoints REST para generar fixtures, autenticarse o comparar salidas. Su adaptación es parte de C08, aunque su archivo tenga un prefijo de otra funcionalidad.
- Los casos históricos de compatibilidad ya archivados conservan su evidencia original. Los deltas de C08 actualizan los requisitos vigentes afectados, solo en su dimensión de convivencia o transporte.
- Los contratos funcionales aprobados y sus limitaciones siguen siendo la base. Una incompatibilidad real descubierta durante RED se documenta para revisión sin arrastrar correcciones de conformidad a C08.
