# panel-administrativo-web Specification

## Purpose
Permitir que ADMIN opere el panel de Cafetería Origen mediante los contratos GraphQL integrados y conserve la excepción REST protegida de subida de imágenes.

## Requirements

### Requirement: Resumen, pedidos y transiciones del panel

El panel SHALL mantener el resumen, últimos pedidos, tabla, detalle y transiciones con F05, F06, F09 y S30. SHALL usar el orden y la paginación descritos en el diseño y seleccionar los ítems solo para un detalle solicitado.

#### Scenario: C05-CA-01 — Resumen, últimos pedidos y gestión de estados

- **GIVEN** (Dado) ADMIN y pedidos de varias páginas, con mesas y retiros, distintos estados e importes históricos.
- **WHEN** (Cuando) abre el resumen, recorre la tabla, abre un detalle y solicita una transición.
- **THEN** (Entonces) los indicadores usan los agregados de F09 y el resumen muestra los cinco IDs más recientes cuando el total cabe en la ventana de S28. La tabla conserva el orden descendente del panel TP4 dentro de esa ventana y distingue mesa, retiro y contacto ausente.
- **AND** (Y) el detalle muestra los ítems y subtotales de venta de F05. Las acciones ofrecen únicamente las transiciones de F06, incluido cancelar desde PENDIENTE. Una confirmación actualiza la fila y el resumen. Un rechazo por estado obsoleto conserva un resultado confirmado y permite volver a consultar.
- **AND** (Y) una base vacía muestra su estado vacío. Si los últimos pedidos quedan fuera de la paginación disponible, el panel informa el alcance de la tabla y la imposibilidad de verificar los cinco últimos.

### Requirement: Excepción REST protegida de imágenes

La imagen SHALL cargarse mediante el transporte compartido a `POST /api/admin/imagenes` con un token de `csrfTokenImagenes` y la sesión vigente. La ruta SHALL conservar el manejador y los controles del TP4. El alias transitorio SHALL quedar retirado.

#### Scenario: C05-CA-02 — Subida enlazada a la sesión ADMIN

- **GIVEN** (Dado) una sesión ADMIN, una sesión de otro rol, una imagen válida y archivos de prueba fuera de los tipos o límites admitidos.
- **WHEN** (Cuando) se solicita el token GraphQL y se sube el JSON de imagen a la ruta de la consigna, incluyendo pares de token y sesión válidos, ausentes, incompatibles y revocados.
- **THEN** (Entonces) la subida válida devuelve HTTP 201 con nombre generado. El servidor verifica ADMIN, el origen, CSRF y la firma que coincide con PNG, JPG o WebP hasta 512 KiB decodificados. El archivo se confina al directorio previsto y se sirve con su tipo y CSP.
- **AND** (Y) los rechazos carecen de escritura. El panel conserva el archivo seleccionado ante errores y renueva el token para un único reintento solo ante `csrf_invalido` con la misma sesión de UI. Si falla la emisión del token o cambia la sesión, el panel omite el POST pendiente.

### Requirement: Transporte centralizado y renderizado seguro

El panel SHALL usar `consultar` y operaciones fijas nombradas con variables separadas. SHALL cargar su módulo desde el mismo origen y representar datos del servidor, formularios, errores y parámetros de URL como texto cuando sean visibles. La excepción de imágenes SHALL usar el transporte centralizado.

#### Scenario: C05-CA-03 — Datos no confiables bajo la política CSP

- **GIVEN** (Dado) valores de productos, usuarios, pedidos, reseñas y mensajes con caracteres de marcado y un parámetro `vista` ajeno a las pestañas previstas.
- **WHEN** (Cuando) se navega el panel y se muestran resultados o rechazos bajo la CSP existente.
- **THEN** (Entonces) el texto mantiene sus caracteres y se inserta mediante `textContent` o nodos de texto. La URL solo activa pestañas permitidas, los estados y roles solo eligen clases fijas y los datos de usuario viajan en variables.
- **AND** (Y) el panel conserva sus estilos, pestañas y estructura. Sus lecturas y escrituras de negocio usan GraphQL y el único POST REST del panel es la subida de imágenes. El diagnóstico general carece de acceso desde el panel.

### Requirement: Sesión vigente y acceso administrativo

El panel SHALL restaurar y cambiar su identidad por F08. Solo SHALL habilitar los controles de administración con ADMIN confirmado. Al perder esa identidad SHALL ocultar y limpiar las proyecciones administrativas y descartar respuestas pendientes de esa sesión.

#### Scenario: C05-CA-04 — Restauración, login, logout y revocación

- **GIVEN** (Dado) un navegador anónimo, sesiones vigentes ADMIN y no ADMIN, y una sesión que vence o se revoca.
- **WHEN** (Cuando) carga el panel, inicia sesión con credenciales originales, intenta acceder con rol insuficiente, recibe un fallo de red o confirma el cierre.
- **THEN** (Entonces) `yo` o el login confirmado determinan la identidad. Las credenciales inválidas, el límite S26, una sesión incierta y un rol insuficiente producen avisos diferenciados. Solo ADMIN confirmado inicia lecturas y acciones del panel.
- **AND** (Y) el cierre confirmado y la pérdida de sesión limpian los datos protegidos y el token pendiente. Un cierre incierto comprueba la identidad mediante `yo` sin repetir el cierre. El campo de contraseña de login se limpia al terminar el intento.

### Requirement: Edición del catálogo administrativo

El panel SHALL listar, crear, editar y desactivar productos con F09 y sus variedades de administración. SHALL usar el precio confirmado del servidor y conservar los coeficientes, nulos y estado de la fila que no se editen.

#### Scenario: C05-CA-05 — Alta, edición y baja confirmadas

- **GIVEN** (Dado) ADMIN, un producto activo, una variedad sin productos públicos activos y un producto con precio histórico no proyectable.
- **WHEN** (Cuando) navega páginas, selecciona una fila, guarda un alta o edición y confirma una baja.
- **THEN** (Entonces) las variedades administrativas están disponibles en el formulario. Los valores monetarios viajan como cadenas decimales y se muestran los precios del servicio. Un precio nulo se distingue de cero. La edición envía los cambios explícitos y el error conserva el formulario.
- **AND** (Y) la baja confirmada retira la fila del listado activo y el flujo preserva la venta histórica. Un guardado o una baja fallidos preservan los datos confirmados.

### Requirement: Reportes y representación de importes

El panel SHALL presentar los cinco reportes TP4 y `reportePorOrigen` de F09. SHALL conservar el valor numérico de los decimales de los informes y mantener separados el filtro de variedad y los límites UTC del informe agregado.

#### Scenario: C05-CA-06 — Reportes históricos y fechas

- **GIVEN** (Dado) importes decimales, cantidades mayores al entero seguro de JavaScript, un reporte vacío y resultados de origen con intervalos abiertos o acotados.
- **WHEN** (Cuando) ADMIN consulta los indicadores, ventas por variedad y el agregado por origen con sus fechas.
- **THEN** (Entonces) se presentan todos los reportes con la precisión devuelta por F09. Los extremos vacíos se omiten o envían como nulos. Una fecha seleccionada viaja a medianoche UTC y el extremo superior es exclusivo.
- **AND** (Y) ante un error de fecha, transporte o representación del agregado se informa el rechazo sin mostrar un falso cero ni borrar el último reporte confirmado.

### Requirement: Roles, contraseña, reseñas y conectividad

El panel SHALL mantener la gestión de roles, el cambio de contraseña propia y la comprobación del destino permitido. SHALL permitir la moderación de reseñas con F07 y conservar las reglas del servidor sobre permisos y revocación.

#### Scenario: C05-CA-07 — Acciones administrativas desde sus controles

- **GIVEN** (Dado) ADMIN, usuarios de distintas páginas, reseñas con históricos nulos y los destinos de prueba autorizados.
- **WHEN** (Cuando) cambia el rol de una cuenta ajena, cambia su contraseña, elimina una reseña o prueba un destino en el formulario.
- **THEN** (Entonces) la UI confirma los resultados con F09/F07, deshabilita el cambio de rol propio y conserva la revocación de F09. El cambio de contraseña actúa sobre la cuenta de sesión y la moderación no inventa campos históricos.
- **AND** (Y) la prueba de conexión muestra si el destino responde a partir del booleano confirmado. Su fallo usa el mensaje público sin exponer salida del proceso.

### Requirement: Páginas vigentes y recuperación de errores

El panel SHALL respetar los límites de S28, impedir envíos duplicados de una misma acción mientras espera y actualizar cada vista solo con respuestas vigentes y confirmadas.

#### Scenario: C05-CA-08 — Navegación y recuperación sin perder datos

- **GIVEN** (Dado) una vista válida, un formulario editado y solicitudes que finalizan fuera de orden o devuelven errores con HTTP 200 o datos parciales.
- **WHEN** (Cuando) ADMIN cambia de página o filtro, actualiza la vista o repite una acción aún pendiente.
- **THEN** (Entonces) las listas aplican páginas y el último resultado válido queda visible ante un error. El aviso en castellano se presenta como texto y los controles permiten corregir o reintentar manualmente.
- **AND** (Y) una respuesta anterior no repuebla una vista ni sobrescribe la selección posterior. Los borradores se conservan ante errores recuperables y los efectos inciertos nunca causan una repetición automática de una mutación.
