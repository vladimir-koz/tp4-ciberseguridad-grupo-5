# Delta — panel-administrativo-web

## MODIFIED Requirements

### Requirement: Excepción REST protegida de imágenes

La imagen SHALL cargarse mediante el transporte compartido a `POST /api/admin/imagenes` con un token de `csrfTokenImagenes` y la sesión vigente. La ruta SHALL conservar el manejador y los controles del TP4. El alias transitorio SHALL quedar retirado.

#### Scenario: C05-CA-02 — Subida enlazada a la sesión ADMIN

- **GIVEN** (Dado) una sesión ADMIN, una sesión de otro rol, una imagen válida y archivos de prueba fuera de los tipos o límites admitidos.
- **WHEN** (Cuando) se solicita el token GraphQL y se sube el JSON de imagen a la ruta de la consigna, incluyendo pares de token y sesión válidos, ausentes, incompatibles y revocados.
- **THEN** (Entonces) la subida válida devuelve HTTP 201 con nombre generado. El servidor verifica ADMIN, el origen, CSRF y la firma que coincide con PNG, JPG o WebP hasta 512 KiB decodificados. El archivo se confina al directorio previsto y se sirve con su tipo y CSP.
- **AND** (Y) los rechazos carecen de escritura. El panel conserva el archivo seleccionado ante errores y renueva el token para un único reintento solo ante `csrf_invalido` con la misma sesión de UI. Si falla la emisión del token o cambia la sesión, el panel omite el POST pendiente.
