# Diseño C03 — Envío de pedidos del sitio público

## Context

La base es `dev` en `28e5eaa`, merge del PR #72 que incorpora C02 y su archivo. El sitio usa C01 para el catálogo y aún tiene clientes REST para el alta y las reseñas. F04 ya admite pedido anónimo, retiro con `mesaId` omitido o nulo, contacto opcional y cantidades acotadas. S30 protege el contacto devuelto y los pedidos de una mesa. F04 dejó el mecanismo que entrega el catálogo de mesas a cargo del consumidor. El plan exige revisar esa decisión antes de fijar el contrato del cliente.

## Goals / Non-Goals

Migrar el formulario a F04, obtener la selección desde el inventario vigente y mantener determinista la confirmación. Conservar la UI de catálogo, el almacenamiento del carrito, las reseñas y las API REST. C03 no agrega gestión de mesas, seguimiento C06, autenticación C04, recorridos E04 ni retiro de REST C08.

## Decisions

### Lectura aditiva para seleccionar mesa

`Pedido.mesa` requiere un pedido existente. `pedidos` requiere un rol de personal. La semilla F04 prueba que el número 4 puede corresponder al ID 104, pero los IDs permanecen estables y el número o la habilitación pueden cambiar. Ofrecer las filas vigentes evita incorporar asignaciones en JavaScript. La aprobación humana del PR de SPEC debe incluir esta ampliación antes de escribir RED.

```graphql
extend type Query {
  mesas(limit: Int, offset: Int): [Mesa!]!
}
```

Ampliar la raíz existente y reutilizar `Mesa`, su resolver de ID, `soloPersonal` para `Mesa.pedidos` y `leerPaginacion`. Agregar una lectura en `src/services/mesas.service.ts` que proyecte `id` y `numero` de la tabla existente con `WHERE habilitada ORDER BY numero, id` y paginación parametrizada mediante el helper de base de datos. No requiere migraciones ni permisos nuevos. Las páginas usan el valor efectivo por defecto 20, máximo 50, offset 0 a 10.000. Un argumento fuera de rango devuelve el `BAD_USER_INPUT` actual de S28, antes de consultar. Un fallo interno conserva `INTERNAL_SERVER_ERROR` genérico. Seleccionar `id numero` con `limit: 50` cuesta 101 con S28. Una selección de `Mesa.pedidos` conserva su guarda y puede devolver el error del campo dejando disponibles los datos públicos.

### Operaciones del sitio

```graphql
query MesasParaPedido($limit: Int!, $offset: Int!) {
  mesas(limit: $limit, offset: $offset) { id numero }
}

mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) { id estado total mesa { id numero } }
}
```

Usar C01 para ambas operaciones, con documentos constantes y variables separadas. Recorrer las mesas en páginas de 50 con el mismo tope de desplazamiento que C02 y publicar las opciones juntas. Si la última página permitida queda completa, indicar que la lista visible es parcial. El selector conserva `#pedido-mesa`, usa la opción `Para retirar` con valor vacío y presenta `Mesa N` con los números devueltos. Validar la forma de las filas antes de publicar. Mantener las opciones válidas en un error de lectura y permitir reintentar la carga. Si una selección deja de corresponder a una mesa válida después de una lectura exitosa, mostrar un aviso de selección pendiente y exigir una nueva elección. F04 vuelve a verificar habilitación en el alta. Después de un `BAD_USER_INPUT` al enviar para mesa, refrescar el inventario sin repetir la mutación. Mantener el aviso del rechazo y, si falta la mesa, exigir una nueva elección.

El pedido de retiro omite `mesaId`. Si se selecciona mesa, convertir su ID decimal canónico a entero de PostgreSQL y comprobar que pertenece al conjunto elegido en el formulario. Convertir los IDs numéricos del carrito a cadenas decimales sin alterar el almacenamiento. Enviar cantidades enteras de 1 a 20 y entre 1 y 20 filas. El contacto opcional conserva `#pedido-cliente`. Una entrada vacía luego de quitar blancos de los extremos se omite y una presente respeta 2 a 40 unidades de longitud como la validación de F04. Usar el valor recortado como el contrato de F04. El formulario omite precios y totales, y la selección de salida omite el contacto.

### Coherencia durante el envío

Reservar el intento de forma síncrona antes de llamar a C01. Deshabilitar el botón de envío y los controles de carrito y formulario, con guardas en los manejadores de agregar, sumar, restar y quitar mientras se espera. Los filtros del catálogo siguen disponibles. Construir las variables a partir de la instantánea validada y liberar la reserva siempre al terminar. La protección cubre los envíos concurrentes de una vista. F04 no define una clave de idempotencia para deduplicar solicitudes de otras pestañas, recargas o reintentos manuales.

Confirmar el alta solo si C01 devuelve `ok: true` y `crearPedido` tiene la forma íntegra esperada, con ID decimal válido, estado `PENDIENTE`, total GraphQL `Int` y la modalidad correspondiente a las variables. Para mesa, el ID devuelto debe coincidir con el enviado. Para retiro, el valor debe ser `null`. Presentar la modalidad y los importes desde el resultado recibido. Conservar el ID en un elemento de salida visible `#pedido-confirmado-id` y renderizar los datos con `textContent`. Vaciar las líneas y actualizar la misma clave del carrito y el resumen de C02. Reiniciar el formulario únicamente al confirmar éxito. Mantener el comprobante separado del estado de carga y del total estimado del carrito.

En errores GraphQL, mostrar el mensaje público de C01 como texto. Una respuesta parcial o mal formada no autoriza a borrar el carrito. Un fallo tras enviar una solicitud puede dejar un pedido creado aunque el navegador no haya recibido el resultado. Mostrar un estado de confirmación incierta ante fallo de red, respuesta incompatible o error HTTP que no permita determinar el resultado. Preservar contacto, modalidad, carrito y almacenamiento y evitar reintentos automáticos. Reutilizar las clases y los controles CSP del sitio, el transporte REST de reseñas y la ruta REST de pedidos para otros consumidores.

### Compatibilidad de pruebas y seguimiento

El commit C02 contiene una prueba del formulario que exige `POST /api/pedidos` con token CSRF, algo que contradice la migración solicitada. El delta modifica solo ese extremo de C02-CA-06. En RED, migrar únicamente esa prueba de interfaz a la entrega de IDs canónicos de F04, dejando la aserción del contrato REST en `tests/pedidos.test.ts` y preservando la regresión de reseñas REST de C02. Registrar el resultado real de esa prueba y comprobar que tanto las pruebas nuevas como esa prueba migrada quedan idénticas durante GREEN. Ninguna otra aserción de C02 cambia.

Reutilizar el DOM mínimo de C07, la estrategia de C02 de simular `fetch` y Supertest con P04 para el contrato vivo. Probar la autorización de `Mesa.pedidos` desde la nueva raíz con S30. La aceptación completa de cliente en navegador corresponde a E04 con los fixtures Playwright vigentes. C06 conserva su propia operación de seguimiento público por ID.

## Risks / Trade-offs

- Un despliegue con el formulario nuevo necesita la raíz `mesas`. Si la lectura falla, informar el fallo en el formulario y permitir un retiro elegido de forma explícita.
- Un rechazo tardío o una conexión cortada no permiten inferir si un pedido se confirmó. El mensaje advierte antes de un nuevo envío manual.
- La paginación por desplazamiento puede variar si un operador cambia el inventario durante la lectura. F04 sigue siendo la autoridad al confirmar la mesa.

## Migration Plan

Integrar la SPEC revisada antes del RED. En GREEN incorporar primero la lectura paginada y regenerar las salidas del esquema común y de test, luego migrar el formulario. La integración se realiza mediante merge commit con los commits RED, GREEN y archivo separados.
