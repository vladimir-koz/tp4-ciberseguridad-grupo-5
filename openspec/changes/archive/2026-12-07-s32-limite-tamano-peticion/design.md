# Diseño S32 — Límite de tamaño de petición GraphQL

## Context

Base revisada `7286c61` en `spec/s32`, coincidente con `dev`. F01 eligió mantener el parser del router GraphQL en 1 MiB hasta S32. `src/graphql/http.ts` monta ese parser antes de Apollo y ya tiene `manejarErrorJson` para el 413. El parser general de `src/app.ts` es posterior al router GraphQL y también tiene 1 MiB. S27/S28 limitan profundidad, costo y paginación en Apollo. S29 rechaza arreglos en la verificación de forma del cuerpo.

## Goals / Non-Goals

- Fijar el máximo inclusivo del JSON recibido por `POST /graphql` y verificar los bordes y la precedencia desde la fábrica real.
- Conservar el contrato HTTP de F01 y su aislamiento respecto de REST. El SDL, los resolvers, el formateador de Apollo, el soporte de codificaciones del parser y los límites de S27/S28/S29 conservan su comportamiento.

## Decisions

### Aplicar el máximo en el parser local

Configurar `express.json` de `crearRouterGraphQL` con un límite numérico de `100 * 1024` bytes. El parser ya cuenta los bytes del flujo antes de interpretar el JSON y aplica el límite sobre el cuerpo descomprimido cuando el `Content-Encoding` está admitido. Los bytes incluyen documento, variables y el resto del sobre JSON. Usar el parser vigente evita depender de `Content-Length` exclusivamente y conserva las codificaciones aceptadas por F01.

Conservar el orden efectivo de la frontera.

1. Helmet y controles de método, origen y tipo de medio. Los rechazos siguen en 405, 403 y 415.
2. Parser JSON específico de la ruta. El exceso se devuelve mediante `manejarErrorJson` con HTTP 413 y `{"error":"La solicitud supera el límite de tamaño."}`. Faltantes o JSON inválido siguen el contrato de F01 dentro del límite.
3. Verificación de forma. Los arreglos dentro del límite conservan el 400 de S29. Si un arreglo supera el límite, el parser responde 413 primero.
4. Apollo, con contexto, límites S27/S28 y batching desactivado. Un 413 de tamaño queda antes de esta etapa.

El [diseño archivado de F01](../archive/2026-12-05-f01-endpoint-graphql/design.md) documenta el límite transitorio de 1 MiB. Los tests vigentes de F01 usan peticiones pequeñas, incluidas la consulta con sesión, las variantes de origen y tipo y la prueba Docker. Ninguno afirma el máximo anterior de GraphQL. Los tests de S27/S28 y los arreglos de S29 permanecen como regresiones con sus expectativas actuales.

### Construir y medir las peticiones de borde

Usar una consulta nombrada del SDL real, con `yo`, una selección pequeña y relleno en un comentario GraphQL. Así el relleno aumenta el tamaño del transporte sin añadir selecciones que alteren profundidad o costo. Serializar una vez el objeto con `JSON.stringify`, medir la cadena que se envía mediante `Buffer.byteLength(cuerpo, 'utf8')` y enviarla como JSON con Supertest. Verificar el tamaño de cada fixture antes del envío y el resultado exacto para evitar un 400 ajeno al tamaño.

Para aislar UTF-8, partir de un cuerpo ASCII de 102400 bytes. Reemplazar un carácter de relleno por `é` conserva la longitud de cadena y agrega un byte. Retirar luego un carácter ASCII del relleno vuelve a 102400 bytes sin perder el carácter multibyte. La aceptación de este último cuerpo comprueba que UTF-8 sigue admitido. Observar `ApolloServer.prototype.executeHTTPGraphQLRequest` con el mismo enfoque de S29. Los casos admitidos llaman a Apollo una vez y los rechazados registran cero llamadas. Restaurar el espía y cerrar la fábrica al terminar.

### Conservar la carga de imágenes del TP4

En esta base, el endpoint vigente es `POST /api/admin/subir-archivo`. El plan P05 reserva `POST /api/admin/imagenes` como ruta de destino de la transición. S32 prueba el endpoint efectivo y conserva sus contratos. El parser general sigue en 1 MiB, mientras la ruta mantiene 512 KiB decodificados, validación de base64, extensión y firma concordantes, ADMIN y CSRF.

Usar una imagen válida de prueba local, con firma y estructura concordantes. Medir tanto su tamaño decodificado como el sobre JSON ya serializado en UTF-8. Para distinguir los límites, usar una imagen en el máximo de la ruta y otra un byte por encima. Ambos sobres deben superar 100 KiB y quedar bajo 1 MiB. Para probar el parser general, añadir espacio JSON permitido al cuerpo de la imagen admitida hasta 1048577 bytes. Distinguir el 413 de archivo «El archivo supera el tamaño máximo de 512 KB.» del 413 general «No se pudo procesar la solicitud.» y del mensaje de GraphQL. Reutilizar el login REST, el token ligado a la sesión y el directorio temporal de P04. Comprobar que solo la carga exitosa escribe un archivo y conservar las regresiones de tipo, firma, nombre y confinamiento de la suite TP4.

## Risks / Trade-offs

- Un conteo hecho antes de serializar podría omitir bytes de escapes o del sobre JSON. Medir exactamente la cadena enviada en todos los bordes.
- Mover el límite al parser general afectaría cargas REST cuyo base64 supera 100 KiB. La prueba de aceptación en 512 KiB decodificados verifica que el nuevo máximo queda en el router GraphQL.
- El parser local ya devuelve 413 para cuerpos por encima de 1 MiB. La prueba que evidencia S32 usa 102401 bytes, que quedan por debajo de ese límite previo. Registrar los casos que ya pasen como regresiones.

## Migration Plan

La fase GREEN cambia solo el límite del parser local. La publicación aplica el nuevo tope a las solicitudes GraphQL. Los volúmenes, el esquema y los contratos REST conservan su configuración.
