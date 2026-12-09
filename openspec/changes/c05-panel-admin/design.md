# Diseño C05 — Panel administrativo GraphQL

## Context

La base `4c527fc` incorpora F09 por el PR #79, incluidos los commits de implementación y archivado. El PR #78 ya incorporó la SPEC de E04. C05 usa F05 para detalle, F06 para pedidos y estados, F07 para moderación, F08 para sesión, F09 para administración y S30 para los campos protegidos. Los rangos de paginación y de costo son los de S28. La consigna completa, la matriz y las diferencias frente al panel TP4 se documentan en `trazabilidad.md`.

## Goals / Non-Goals

- Conservar las vistas, estilos, formularios, acciones e indicadores administrativos que corresponden al panel. Integrar en las vistas existentes el detalle de pedidos, la moderación y el nuevo informe ya previstos, sin trasladar al navegador reglas de autorización ni cálculos de venta.
- El sitio público, el seguimiento de C06, la barra y E04/E05 tienen sus propios cambios. C08 retira las rutas REST transitorias. C05 conserva el SDL y usa los contratos publicados.

## Decisions

### Equivalencias visibles y origen de cada dato

| Recorrido actual o previsto | Contratos que consume el panel |
| --- | --- |
| Identidad y botones de acceso, cierre y actualización | `yo`, `login`, `logout`. El botón de actualización recarga la vista activa y marca las demás lecturas para renovar al entrar. |
| Resumen, indicadores y últimos pedidos | `facturacion`, `masVendido`, `cantidadVendidaPorTipo` y `pedidos` con los campos visibles. Los mismos datos confirmados pueden abastecer más de una vista dentro de la sesión. |
| Tabla, detalle y cambio de estado | `pedidos`, `pedido(id)` y `cambiarEstadoPedido`. La tabla y el resumen seleccionan cabeceras. El detalle selecciona `items` a demanda. Mantener nombre, contacto, fecha, mesa, estado y totales donde ya correspondan. |
| Productos y formulario de alta/edición | `productosAdmin` y `variedadesAdmin`, `crearProducto`, `actualizarProducto` y `desactivarProducto`. La lista de productos activos conserva el filtro actual. Su orden estable por ID es el de F09. |
| Reportes | Cinco equivalentes F09 y `reportePorOrigen` con fechas. La venta desglosada por variedad y el agregado por origen se presentan por separado en la misma vista. |
| Usuarios y contraseña | `usuariosPaginados`, `cambiarRol`, `cambiarContrasenaPropia`. El formulario actual solo edita roles. `actualizarUsuario` sigue disponible como contrato de F09 fuera de estos controles. |
| Moderación de reseñas | `resenas` paginada y `eliminarResena` en una sección de Herramientas. Mantener nulos como campos ausentes y actualizar luego de la confirmación del servidor. |
| Herramienta de conexión | `probarConexion` con los tres destinos autorizados descritos en F09. El booleano indica que responde o que no responde. Se conserva la herramienta y su zona de resultado. |
| Diagnóstico general del servidor | La p. 7 de la consigna excluye esta consulta. El diseño archivado de F09 asignó el retiro de la ruta y del botón a C08. Para cumplir la frontera de transporte del panel desde C05, se elimina su botón y su llamada a `/api/_diagnostico`. C08 conserva el retiro de la ruta del servidor. |
| Formulario de imagen | `csrfTokenImagenes` y `subirImagen` con el mismo cliente. La excepción usa la ruta definitiva `POST /api/admin/imagenes`. |

Las demás diferencias observables son las exigidas por la API. El panel ofrece solo las transiciones F06, presenta el booleano de conexión en lugar de la salida del comando y conserva el formato ARS sin pérdida de precisión. El producto conserva campos históricos aunque alguna opción antigua ya no sea válida. El ID de producto, usuario, pedido o reseña viaja como `ID` string obtenido del servidor. La modalidad de retiro se presenta con `mesa: null` de una respuesta confirmada. Si un pedido histórico no puede proyectar su mesa, se muestra el error público recibido, sin inferir una modalidad. El contacto de `Pedido.cliente` solo se usa desde la vista administrativa mediante el permiso S30.

### Paginación de S28 y orden de pedidos

Las tablas de usuarios, productos, reseñas, ventas por variedad y unidades por tipo permiten avanzar y retroceder por páginas de 20. Empiezan en cero, respetan el orden de sus resolvers y el máximo de offset 10.000, y una página corta termina la navegación. Un filtro nuevo vuelve al inicio. Si la última página admitida queda llena, se informa que alcanzó el límite sin enviar una página fuera de rango. El reporte por origen y las variedades tienen cardinalidad acotada por F09.

En REST, `pedidos.listar` ordena por ID descendente. F06 devuelve el mismo conjunto sin filtros, ordenado por ID ascendente. Usar el conteo exacto de cabeceras de `facturacion.pedidos` para leer desde el extremo alcanzable sin descargar el historial. Comparar el conteo decimal con el extremo de S28 usando `BigInt`. Para una página de tamaño `tamano` (20 en la tabla o 5 en el resumen), el intervalo descendente se obtiene así:

1. Acotar el conteo a 10.050, que es el alcance de `offset: 10000, limit: 50`. Para el índice de página `i`, calcular `fin = alcanzable - i * tamano` e `inicio = max(0, fin - tamano)`. Si `fin <= 0`, presentar vacío o finalizar navegación.
2. Consultar `offset = min(inicio, 10000)` y `limit = fin - offset`, siempre dentro de S28. Tomar los elementos del intervalo desde `inicio - offset` e invertirlos localmente. Así, aun con 10.049 filas, el resumen puede seleccionar exactamente cinco sin enviar un offset inválido.
3. Si el total excede 10.050, informar que la tabla muestra la parte accesible y que el resumen no puede verificar los cinco últimos. Las cabeceras de la parte accesible no se presentan como los últimos globales. Si el recuento o la página cambia durante una actualización, el usuario puede volver a cargar; la UI preserva la última lectura confirmada mientras resuelve la discrepancia.

El resumen usa la cuenta que ya selecciona `ResumenAdmin`. Pedidos usa `TotalPedidosAdmin` cuando requiere un conteo vigente. Evitar una consulta por pedido y mutaciones optimistas. En las transiciones mapear el estado confirmado a sus destinos F06 y refrescar las vistas afectadas al confirmar éxito. Un conflicto puede recargar el dato vigente sin reenviar el cambio.

### Sesión, errores y seguridad del DOM

`admin.html` conserva sus secciones y carga `admin.js` como módulo externo del mismo origen. Los formularios de credenciales usan el método POST en el HTML, y sus controles se habilitan al montar los controladores para que una carga incompleta no envíe contraseñas en la URL. Los controles del panel solo se habilitan tras confirmar `rol: ADMIN`. Para otro rol se informa el requisito y se permite cambiar de cuenta sin invalidar automáticamente la sesión que comparten el sitio y la barra. Los guardas y la revocación de F08/F09 y S30 siguen decidiendo los permisos en servidor.

Asociar cada lectura con la sesión y la última petición para sus filtros o página. Ignorar respuestas desplazadas o de una sesión anterior. La petición de una acción queda bloqueada mientras espera una confirmación; procesa `ok`, `data` y `errores` según C01. Las respuestas parciales con errores nunca se toman como éxito. Ante `UNAUTHENTICATED` de una operación protegida, volver a un estado sin acceso y descartar datos del panel. Ante `FORBIDDEN` conservar el control del servidor y, si corresponde a la identidad, comprobar `yo`. Ante cierre incierto, suspender los controles y consultar `yo` una vez. Conservar vistas, filtros y campos editados ante otros errores recuperables. Conservar el nombre de usuario de login y limpiar su contraseña al terminar el intento. La nueva contraseña propia solo se envía a la operación `cambiarContrasenaPropia` y se limpia al confirmar el cambio o abandonar la sesión.

Los mensajes públicos de F01/S31 y C01 se asignan con `textContent`; los resultados y datos de formulario se muestran como texto o con propiedades DOM explícitas. Limitar el parámetro `vista` a las seis pestañas existentes. Los valores de estado y rol se mapean a clases conocidas. La ruta de imagen informada se muestra como texto.

### Productos, reportes y decimales

Cargar los orígenes desde `variedadesAdmin`, incluso si están ausentes del catálogo público. El formulario conserva tamaños y tipos permitidos. En alta y edición, gramos es `Int` o nulo y los coeficientes se envían como texto decimal de punto. Al editar, distinguir los campos omitidos de los anulables que el usuario limpió. El formulario usa los valores del servidor y conserva los campos históricos omitidos. El listado usa `ProductoAdministrado.precio`; nulo se presenta como «Precio no disponible». El precio de catálogo y los importes históricos de los pedidos los calcula el servidor.

Facturación, ticket promedio y ventas por variedad conservan los decimales exactos de F09. Para formatearlos se pueden agrupar los dígitos de la parte entera como texto o `BigInt` y componer la fracción, con símbolo ARS, separadores de `es-AR`, al menos dos decimales para moneda y todos los decimales significativos disponibles. Los conteos y cantidades en cadenas se agrupan sin pérdida. Los `Int!` de `ReporteOrigen` y de los pedidos usan los valores del servidor. Un error de representación se muestra con el mensaje público; el panel conserva la tabla anterior.

El informe agregado usa dos entradas de fecha de calendario etiquetadas en UTC. Transformar un valor seleccionado en `YYYY-MM-DDT00:00:00Z`, omitir o enviar `null` para un extremo vacío, y mostrar que el inicio incluye y el fin excluye. El servidor F09 conserva la validación definitiva. No inferir una agrupación por mesa u origen de venta histórico que su contrato no proporciona.

### Transporte de imágenes

`subirImagen({ nombre, contenidoBase64 }, token)` se agrega al módulo C01 y devuelve `{ ok, status, data, errores }`. Envía JSON con esos dos campos, credenciales `same-origin`, `redirect: 'error'` y `X-CSRF-Token` a la ruta fija. Valida el tipo de respuesta y el contrato HTTP 201 `{ mensaje, url, tipo, bytes }`. Para un rechazo REST, conserva `status` y el código público disponible, como `csrf_invalido`, o usa un fallo controlado en la misma forma de resultado. Nunca presenta un cuerpo HTML, una excepción o una salida interna como mensaje. `consultar` mantiene su contrato íntegro.

La UI lee el archivo y obtiene el token mediante `TokenImagenAdmin` inmediatamente antes del POST. El token vive durante ese intento. Si la sesión cambia o la emisión falla, detener el flujo antes de enviar. Un `403` con `csrf_invalido` permite pedir otro token y reintentar una sola vez con la misma sesión de UI. Cualquier otro fallo conserva la selección y requiere una acción explícita de la persona para volver a enviar. El cuerpo Base64 circula por el endpoint REST protegido y mantiene su límite HTTP propio.

Registrar `/imagenes` y el alias transitorio `/subir-archivo` con el mismo manejador dentro del router ADMIN. Se mantienen los middleware de sesión, origen y CSRF, las validaciones de nombre, Base64, extensión y firma, el máximo de 512 KiB, el nombre generado con escritura exclusiva y la publicación bajo `/uploads` con CSP sandbox. El alias permite que las regresiones de F09/S32 sigan verificándose en su ruta original. C08 conserva su retiro.

### Documentos GraphQL previstos

Estas son operaciones cliente contra el SDL integrado. Cada una se define como documento fijo y con variables separadas en el módulo de panel. Se eligen solo los campos de sus vistas o confirmaciones.

```graphql
query IdentidadAdmin { yo { id usuario rol nombre } }

mutation LoginAdmin($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol nombre }
}
mutation LogoutAdmin { logout }

query ResumenAdmin($limit: Int!, $offset: Int!) {
  facturacion { facturado pedidos }
  masVendido { nombre }
  cantidadVendidaPorTipo(limit: $limit, offset: $offset) { tipo unidades }
}
query TotalPedidosAdmin { facturacion { pedidos } }
query PedidosAdmin($limit: Int!, $offset: Int!) {
  pedidos(limit: $limit, offset: $offset) { id mesa { numero } cliente estado total creadoEn }
}
query DetallePedidoAdmin($id: ID!) {
  pedido(id: $id) {
    id mesa { numero } cliente estado total creadoEn
    items { producto { nombre } cantidad subtotal }
  }
}
mutation EstadoPedidoAdmin($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}

query ProductosAdmin($limit: Int!, $offset: Int!) {
  productosAdmin(limit: $limit, offset: $offset) {
    id nombre tipo variedad tamanio gramosCafe descripcion precioBase precioPorGramo precio
  }
}
query VariedadesParaAdmin { variedadesAdmin { nombre } }
mutation AltaProductoAdmin($input: ProductoAdministradoInput!) { crearProducto(input: $input) { id } }
mutation EditarProductoAdmin($id: ID!, $input: ActualizarProductoInput!) {
  actualizarProducto(productoId: $id, input: $input) { id }
}
mutation BajaProductoAdmin($id: ID!) { desactivarProducto(productoId: $id) { id activo } }

query IndicadoresReportesAdmin {
  facturacion { facturado pedidos }
  ticketPromedio { promedio }
  masVendido { nombre unidades }
}
query VentasPorVariedadAdmin($variedad: String!, $limit: Int!, $offset: Int!) {
  ventasPorVariedad(variedad: $variedad, limit: $limit, offset: $offset) { variedad nombre unidades total }
}
query ReporteOrigenAdmin($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}

query UsuariosAdmin($limit: Int!, $offset: Int!) {
  usuariosPaginados(limit: $limit, offset: $offset) { id usuario nombre rol }
}
mutation RolUsuarioAdmin($id: ID!, $rol: Rol!) { cambiarRol(usuarioId: $id, rol: $rol) { id rol } }
mutation ContrasenaAdmin($nueva: String!) { cambiarContrasenaPropia(nueva: $nueva) }
query ResenasAdmin($limit: Int!, $offset: Int!) {
  resenas(limit: $limit, offset: $offset) { id autor texto puntaje creadaEn }
}
mutation EliminarResenaAdmin($id: ID!) { eliminarResena(id: $id) }
mutation ConexionAdmin($host: String!) { probarConexion(host: $host) }
mutation TokenImagenAdmin { csrfTokenImagenes }
```

## Risks / Trade-offs

- El SDL de F06 resulta suficiente para reproducir el orden de pedidos del TP4 dentro del alcance de S28. La limitación con más de 10.050 pedidos se comunica de manera explícita y queda para revisión del equipo. No hay un orden inverso ni un cursor en el SDL aprobado.
- Mantener únicamente la disponibilidad como señal de conexión deja fuera la visualización de comandos y diagnóstico del TP4, por las pp. 4 y 7. El alias REST de imágenes evita interrumpir consumidores hasta C08.
- Agregar `subirImagen` exige el delta específico de C01. Durante RED se ajustará solo la expectativa de la lista de exportaciones de C01-CA-07 conforme a la SPEC aprobada, manteniendo sus aserciones de CSP, ausencia de efectos y el contrato de `consultar`.
