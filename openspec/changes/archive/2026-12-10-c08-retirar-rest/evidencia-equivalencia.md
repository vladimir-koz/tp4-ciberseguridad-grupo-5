# Inventario de equivalencia RED · C08

Origen `d23f953`, con líneas de la matriz aprobada. Los paths de destino están bajo `tests/`. Los 57 casos fuente se agrupan en aserciones equivalentes de GraphQL, pruebas de las excepciones y verificaciones directas de configuración. La columna de evidencia indica el destino definitivo después del retiro.

| Origen | Evidencia ejecutable |
| --- | --- |
| productos:11 | `integration/c08-equivalencia.test.ts`, catálogo HTTP con 20 productos. |
| productos:18 | Mismo caso, nombres de orígenes y pastelería de referencia. |
| productos:28 | Mismo caso, 9 EXPRESO y tipo de cada resultado. |
| productos:35 | Mismo caso, 2 PASTELERIA. |
| productos:41 | Mismo caso, 6 Colombia y origen de cada fila. |
| productos:48 | Mismo caso, Espresso Pocillo Brasil 5020. |
| productos:56 | Mismo caso, seis precios originales. |
| productos:69 | Mismo caso, producto por ID y tipo. |
| productos:78 | Mismo caso, producto inexistente `null` por contrato F02. |
| pedidos:10 | `integration/c08-equivalencia.test.ts`, pedido TP4, 13980, Mesa 3, cantidades, estado inicial. El contacto protegido se comprueba en la consulta ADMIN del mismo recorrido. |
| pedidos:32 | Mismo caso, 3 unidades del filtrado original, total 20100. |
| pedidos:45 | Mismo caso, consulta de listado ADMIN con ambos IDs. |
| pedidos:52 | Mismo caso, detalle público por ID, 11140 y un ítem, y contacto por ADMIN. |
| pedidos:68 | Mismo caso, transición ADMIN desde pendiente a preparación. |
| auth:24 | `integration/c08-equivalencia.test.ts`, acceso correcto emite sid. |
| auth:33 | Mismo caso, `yo` devuelve la sesión efectiva. |
| auth:45 | Mismo caso, contraseña incorrecta devuelve `UNAUTHENTICATED`. |
| auth:51 | Mismo caso, usuario inexistente indistinguible. |
| auth:56 | Mismo caso, anónimo con `yo: null` en vez del HTTP 401 legado. |
| auth:61 | Mismo caso, `logout: true` y `yo: null`, más F08-CA-01 para reutilización del identificador revocado. |
| reportes:10 | `integration/c08-equivalencia.test.ts`, facturación como decimal y conteo exacto, comprobados antes y después. |
| reportes:17 | Mismo caso, se incrementa exactamente 10040 y un pedido. |
| reportes:51 | Mismo caso, unidades agrupadas con espresso, más montos/agrupación exactos en F09-CA-07. |
| reportes:57 | Mismo caso, más vendido con nombre y unidades; F09-CA-07 fija también producto y unidades exactas. |
| reportes:66 | Mismo caso, venta Brasil con producto, unidades y total. |
| reportes:74 | `integration/c08-superficie.test.ts`, HTML del sitio. |
| reportes:80 | Mismo caso, HTML del panel. |
| reportes:85 | Mismo caso, HTTP 200 y contrato de salud. |
| seguridad:167 | `integration/c08-equivalencia.test.ts`, variante de búsqueda original enviada literalmente por GraphQL; `integration/f02-regresiones-catalogo.test.ts`, F02-CA-04. |
| seguridad:182 | `integration/c08-equivalencia.test.ts`, variante de origen original devuelve lista vacía; `resolvers/f02-catalogo.test.ts`, F02-CA-02. |
| seguridad:196 | `integration/c08-equivalencia.test.ts`, variante original de mesa incompatible con Int, F06-CA-01 para consulta parametrizada real con mesa. |
| seguridad:210 | Mismo caso para intervalo atípico y variante original de variedad sin fuga, `resolvers/f09-administracion.test.ts`, F09-CA-08/14 sobre SQL parametrizado. |
| seguridad:232 | `seguridad.test.ts`, rol no superusuario, preservado sin trasladarlo a un resolver. |
| seguridad:252 | `integration/s31-errores-seguros.test.ts`, S31-CA-01/02. |
| seguridad:263 | `integration/f08-autenticacion.test.ts`, F08-CA-02/08, mensaje uniforme y coerción sin eco. |
| seguridad:273 | `seguridad.test.ts`, revisión de sinks; `unit/c05-panel-admin.test.ts`, C05-CA-03, y E04-CA-03 literal en el DOM. |
| seguridad:306 | `integration/f01-endpoint.test.ts`, F01-CA-03; `integration/f07-resenas.test.ts`, F07-CA-07; `integration/c05-imagenes.test.ts`, token y origen en excepción. |
| seguridad:357 | `integration/f04-crear-pedido.test.ts`, F04-CA-03. |
| seguridad:384 | Mismo caso, coerción de cantidades. |
| seguridad:405 | `resolvers/f07-resenas.test.ts`, F07-CA-03, texto fuera de rango sin escritura. |
| seguridad:425 | `integration/c05-imagenes.test.ts`, firma, tipos rechazados y confinamiento; `integration/c08-superficie.test.ts` comprueba servicio y sandbox de la imagen válida. |
| seguridad:488 | `seguridad.test.ts`, persistencia inicial con hashes, y F08-CA-07/F09-CA-10. |
| seguridad:505 | `integration/f08-autenticacion.test.ts`, F08-CA-05 en desarrollo y producción. |
| seguridad:532 | `integration/f08-autenticacion.test.ts`, F08-CA-03, IDs distintos tras regeneración y forma aleatoria; chequeo original de formato también sigue activo. |
| seguridad:557 | `integration/f08-autenticacion.test.ts`, F08-CA-01, replay de cookie revocada. |
| seguridad:582 | `resolvers/f09-administracion.test.ts`, F09-CA-02, y `integration/c05-imagenes.test.ts`, sesión y rol necesarios. |
| seguridad:601 | `integration/f09-usuarios.test.ts`, F09-CA-04, rechazo del cambio propio sin efectos. |
| seguridad:631 | `resolvers/f09-administracion.test.ts`, F09-CA-12, destinos no permitidos sin iniciar proceso; variante original por GraphQL en `c08-equivalencia.test.ts`. |
| seguridad:650 | Mismo destino, prohibición de ejecutar un segundo comando; `CMD-01/02/03` preservan forma de invocación. Variante original por GraphQL en `c08-equivalencia.test.ts`. |
| seguridad:675 | `integration/c08-superficie.test.ts`, diagnóstico 404 con y sin sesión, SDL sin diagnóstico; `unit/c08-checker.test.ts`, reintroducción detectada.. |
| seguridad:700 | `integration/s31-errores-seguros.test.ts`, S31-CA-02/03. |
| seguridad:715 | `seguridad.test.ts`, cabeceras HTTP; `integration/c08-superficie.test.ts` conserva CSP de las tres páginas. |
| seguridad-login:40 | `integration/c08-equivalencia.test.ts` y F08-CA-02, error indistinguible. |
| seguridad-login:58 | `integration/f08-autenticacion.test.ts`, F08-CA-07, parametrización con autenticación real; la variante original por GraphQL en `c08-equivalencia.test.ts`. |
| seguridad-login:72 | Mismo destino defensivo; la segunda variante original por GraphQL en `c08-equivalencia.test.ts`. |
| seguridad-fuerza-bruta:33 | `integration/f08-autenticacion.test.ts`, F08-CA-06, bloqueo por intento real; el presupuesto se comparte entre operaciones del único transporte. |
| seguridad-fuerza-bruta:63 | `unit/s26-intentos-login.test.ts`, S26-CA-02, expiración a reloj controlado y disponibilidad posterior; el bloqueo HTTP real se verifica en F08-CA-06. |

## Retiro de archivos y migraciones

- `auth.test.ts`, `pedidos.test.ts`, `productos.test.ts`, `reportes.test.ts`, `seguridad-login.test.ts` y `seguridad-fuerza-bruta.test.ts` quedan reemplazados por los casos de la tabla. Se mantienen en `seguridad.test.ts` las aserciones directas de rol PostgreSQL, hashes persistidos, DOM y cabeceras. Sus datos se preparan por P04 y la fábrica real.
- F01 y los helpers compartidos de HTTP obtienen la cookie mediante `login`. F02 mantiene búsqueda literal, variedades activas y precios. F04 conserva el pedido TP4 de $13.980 en los recorridos C08; E04 conserva por separado el pedido F04 de $17.220.
- F07 y F09 conservan permisos, persistencia y errores GraphQL. Se retiran pruebas que solo aseguraban convivencia del GET/POST/DELETE de comentarios y del PUT combinado de usuarios. La moderación, edición de perfil, revocación, concurrencia y fallo de escritura se verifican mediante los contratos GraphQL respectivos. Los reportes comparan resultados históricos exactos sobre sus fixtures, incluida la venta cancelada del informe TP4 donde corresponde.
- F08, S26 y E03 verifican identidad, replay, expiración, revocación y cupo con GraphQL. Desaparecen las comprobaciones exclusivas de cabeceras HTTP 429 y alternancia de transporte. El caso de coerción reinicia la observación de llamadas después de preparar la sesión por GraphQL y verifica cero reservas para las entradas que no alcanzan el resolver.
- F08/F09/C05/S32 verifican token de imagen y límites por la ruta definitiva. Para alcanzar los guardas de rol aun con un token válido, se usa un par sintético en las pruebas y se verifica separadamente que la API no emite el token a un rol insuficiente. C08 verifica la retirada del alias y de la emisión REST.
- Los 47 casos RED conservan sus expectativas. El checker sigue reportando los mismos IDs críticos con fuentes efectivas y dos recomendaciones. Las mutaciones de sus fixtures se realizan en copias temporales.

## Correspondencia por control

| Controles | Evidencia efectiva |
| --- | --- |
| 1–4 | C08 equivalencia, filtros originales; F02-CA-04, F06-CA-01 y F09-CA-08/14, parámetros y ausencia de exposición. |
| 5–7 | C01, C02, C04, C05-CA-03, E04-CA-03 y `seguridad.test.ts` para presentación literal y DOM. |
| 8 | F01-CA-03, F07-CA-07, F08-CA-10, C05-CA-02 y F09-CA-13. GraphQL y la excepción de upload mantienen sus mecanismos propios. |
| 9–10 | F04-CA-03/04 y C05-CA-02/S32-CA-02, validación, efectos y tamaños. |
| 11–17 | `seguridad.test.ts`, S26 y F08-CA-01/02/03/05/06/07; F09-CA-10 para cambio de hash y sesiones vigentes. |
| 18–20 | F09-CA-02/04/12, S30, C05-CA-02 y casos de destino de C08. |
| 21–24 | C08-CA-01/02, S31, cabeceras y rol PostgreSQL en `seguridad.test.ts`, más smoke Docker. |
| 25–32 | Las ocho familias `s25-*` a `s32-*` se conservan en seguridad, más F08-CA-06, F10 y las comprobaciones de upload. |
