# envio-pedido-web Specification

## Purpose

Permitir que cualquier visitante confirme un pedido del carrito para retiro o mesa y reciba el comprobante con el importe de venta calculado por el servidor.

## Requirements

### Requirement: Confirmación pública del pedido

El formulario SHALL enviar la operación nombrada `CrearPedido` por C01 con las variables de F04. Una respuesta completa confirmada SHALL mostrar el ID público, el estado, la mesa o retiro y el total de venta en pesos. SHALL vaciar el carrito en memoria y en el almacenamiento del navegador solo en ese caso.

#### Scenario: C03-CA-01 — El servidor confirma el resultado y el carrito se vacía

- **GIVEN** (Dado) un carrito válido, una modalidad elegida y una confirmación del servidor cuyo total difiere de la estimación local
- **WHEN** (Cuando) se completa el envío de dos expresos medianos Colombia y un muffin y F04 confirma el pedido por $17.220
- **THEN** (Entonces) el sitio muestra el ID real, el estado inicial pendiente, la modalidad devuelta y $17.220 como importe confirmado. El ID queda visible en `#pedido-confirmado-id` para que C06 pueda reutilizarlo
- **AND** (Y) el carrito y su resumen se vacían tras recibir la confirmación. La confirmación sigue visible después de actualizar el resumen local

### Requirement: Variables y validación inicial del pedido

El sitio SHALL enviar solo `mesaId`, `cliente` e `items` cuando corresponda. SHALL aceptar IDs de producto del carrito local tanto numéricos como en cadenas, convirtiéndolos al ID decimal canónico de F04. Antes de enviar SHALL comprobar 1 a 20 ítems, cantidades enteras de 1 a 20 y contacto no vacío de 2 a 40 caracteres tras quitar blancos de los extremos. El servidor conserva la validación definitiva.

#### Scenario: C03-CA-03 — Mesa, retiro, contacto y límites

- **GIVEN** (Dado) una mesa con número visible 4 e ID 104 devuelta por el servidor, productos guardados con ambos formatos de ID y un contacto opcional
- **WHEN** (Cuando) se envía el formulario para esa mesa y, en otro pedido, se elige retiro sin completar el contacto
- **THEN** (Entonces) el pedido para mesa envía `mesaId: 104` como entero. El retiro omite `mesaId` y el contacto vacío se omite. Cada ítem envía solo el ID como cadena y la cantidad como entero, en el orden del carrito
- **AND** (Y) las entradas inválidas se informan antes de llamar al servidor y el formulario queda disponible para corregirlas. Los precios, subtotales, totales y estados quedan fuera de las variables

### Requirement: Selección vigente de mesa y retiro

El sitio SHALL ofrecer retiro y las mesas habilitadas de la lectura pública, mostrando su número y usando su ID como valor. SHALL indicar un fallo de carga de mesas y conservar la posibilidad de retiro. Si la selección de mesa deja de ser válida, SHALL informar que se debe elegir otra modalidad antes de enviar un pedido.

#### Scenario: C03-CA-04 — Selección de mesa y recuperación de su catálogo

- **GIVEN** (Dado) un catálogo de mesas con números distintos de sus IDs y una mesa que deja de estar disponible
- **WHEN** (Cuando) el sitio carga las opciones, falla una actualización o se actualiza el catálogo y desaparece la mesa elegida
- **THEN** (Entonces) las opciones muestran los números devueltos y conservan los IDs reales. Un fallo se informa por separado y mantiene las últimas opciones válidas si existen. El retiro sigue disponible
- **AND** (Y) una mesa perdida o un valor ajeno a las opciones se rechaza hasta una elección explícita válida. Una selección de mesa nunca se convierte automáticamente en retiro

### Requirement: Envío único mientras se espera confirmación

El formulario SHALL permitir solo un intento de alta en curso y evitar cambios al carrito durante ese intento. Un rechazo SHALL preservar la entrada y permitir corregirla. Ante un fallo incierto SHALL presentar el resultado como no confirmado y conservar el carrito sin reintentar automáticamente.

#### Scenario: C03-CA-05 — Envíos concurrentes, errores y respuesta incierta

- **GIVEN** (Dado) un pedido en vuelo con un carrito persistido y un contacto ingresado
- **WHEN** (Cuando) se repite el envío mientras el primero está pendiente, y este devuelve un error de dominio, errores GraphQL con HTTP 200 y datos parciales, una respuesta inválida o un fallo de red
- **THEN** (Entonces) se cursa una sola mutación durante el intento. Permanecen el carrito, la modalidad y el contacto. El aviso en castellano se muestra como texto y el formulario queda habilitado
- **AND** (Y) ante un fallo de red o una respuesta no interpretable, el aviso indica que el pedido no se pudo confirmar e invita a verificar el resultado antes de volver a enviar. La interfaz no declara éxito ni ejecuta un reintento por su cuenta

### Requirement: Convivencia del formulario con el sitio

El formulario SHALL funcionar como parte del módulo del sitio bajo la CSP vigente. La migración SHALL conservar el catálogo y el carrito de C02, las operaciones de sesión y reseñas de C04 y los contratos del servidor REST.

#### Scenario: C03-CA-06 — Convivencia y presentación segura

- **GIVEN** (Dado) el sitio público con su catálogo y reseñas actuales
- **WHEN** (Cuando) se usa el formulario de pedido y después se consulta o publica una reseña
- **THEN** (Entonces) la mutación de pedidos viaja por C01 y el formulario sigue cargando en el mismo origen. Los mensajes se presentan como texto. La lectura pública y la publicación de reseñas con sesión vigente usan C01 y los contratos de C04
- **AND** (Y) el endpoint REST de pedidos conserva su contrato para otros consumidores durante la transición
