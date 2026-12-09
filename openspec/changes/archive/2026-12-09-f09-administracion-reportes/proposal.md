# F09 — Administración y reportes

## Why

El panel del TP4 administra productos y usuarios, muestra cinco reportes y permite cambiar la contraseña propia, probar una conexión y cargar imágenes. F09 define sus equivalentes administrativos en GraphQL y el nuevo agregado por origen y fechas de la consigna. El inventario del diseño vincula cada operación actual con su responsable y su destino durante la migración.

## What Changes

- Exponer consultas y mutaciones ADMIN para usuarios, cambio de rol con revocación de sesiones, edición de nombre y usuario, productos, cinco reportes TP4 y `reportePorOrigen`.
- Preservar la consulta pública de variedades de F02 y el precio de dominio de F03. Exponer a ADMIN las opciones de asignación, incluidas las que carecen de productos activos. El CRUD de F09 permite asignar una variedad al producto. El TP4 no tiene altas, ediciones ni bajas independientes de variedades.
- Mantener el cambio administrativo de contraseña propia sobre la identidad de sesión de F08. Integrar la eliminación administrativa de reseñas de F07 como equivalencia del panel y verificar su autorización, con un único resolver propietario en F07.
- Reutilizar el control de rol vigente y el patrón de autorización por campo de S30. Probar conexiones solo a los destinos permitidos y emitir `csrfTokenImagenes` para la excepción REST de imágenes.
- Conservar las rutas y pantallas durante la coexistencia. Exigir ADMIN también para los cinco reportes REST y el borrado REST de reseñas, con los controles CSRF existentes. La migración de UI y de la ruta de imágenes corresponde a C05. C08 retira REST legado y el diagnóstico general.

## Capabilities

### New Capabilities

- `administracion-reportes` — operaciones GraphQL del panel, permisos de administración y contratos de reportes.

### Modified Capabilities

Ninguna.

## Impact

- Borrador preservado a partir del stash «Spec F09 pendiente» (`06a2149`). Contratos contrastados con `dev` en `3b9daf9`, que incluye C04. Fuentes de contrato en la consigna original, el inventario de P05, el SDL vigente, `src/routes/`, `src/services/`, `src/middleware/`, `src/public/js/admin.js` y `docker/initdb/01-esquema.sql`.
- La futura implementación amplía el SDL con las firmas de las pp. 3–4, regenera las dos salidas Codegen de E03, reutiliza servicios y proyecta datos seguros. Las pruebas usarán Vitest, Apollo y Supertest con P04. F09 preserva importes, cantidades, estados y relaciones existentes en PostgreSQL.
- Las cuatro operaciones del enunciado conservan sus firmas y permisos. `ReporteOrigen` devuelve unidades enteras y facturación en pesos como `Int!`, con comprobación exacta previa a serializar. Los reportes complementarios del TP4 conservan sus fuentes y precisiones. La revisión detallada de los 14 criterios está en [trazabilidad.md](trazabilidad.md).
