# C05 — Panel administrativo GraphQL

## Why

El panel del TP4 todavía hace las lecturas y escrituras administrativas por REST. F09 ya está integrada junto con los contratos de sesión, pedidos, reseñas y autorización necesarios para migrar el panel con la misma presentación y los controles de seguridad vigentes.

## What Changes

- Migrar inicio, restauración y cierre de sesión, resumen, últimos pedidos, tabla, detalle y transiciones, catálogo administrativo, usuarios y roles, cambio de contraseña propia y prueba de conexión.
- Conservar los cinco reportes del TP4 e incorporar el informe por origen y fechas con los tipos de F09. Permitir la moderación de reseñas con la lectura y el borrado de F07.
- Usar operaciones nombradas, variables y el cliente común de C01. Preservar la estructura visual del panel, el renderizado con `textContent` y los datos vigentes ante fallos.
- Conservar la excepción REST de imágenes en `POST /api/admin/imagenes`, con el token de F09 y el manejador protegido del TP4. El alias transitorio existente permanece disponible para los consumidores anteriores hasta C08.
- Retirar del panel el acceso al diagnóstico general al sustituir su cliente REST. La consigna prohíbe una consulta GraphQL equivalente. C08 conserva el retiro de las rutas REST legadas.

## Capabilities

### New Capabilities

- `panel-administrativo-web` — recorridos del panel, consumo GraphQL y subida protegida de imágenes.

### Modified Capabilities

- `cliente-graphql` — añade únicamente `subirImagen` como transporte de la excepción REST. Conserva el contrato de `consultar` de C01.

## Impact

Base `4c527fc` de `dev`, con F09 integrada por el PR #79. Alcance de implementación en `src/public/admin.html`, `src/public/js/admin.js`, el módulo común `src/public/js/graphql.js` y el registro de la ruta de imágenes en `src/routes/admin.routes.ts`. El SDL integrado, el sitio público, la barra, la infraestructura E03/E05 y el seguimiento C06 quedan fuera de la implementación. La trazabilidad a la consigna y a la matriz de aceptación está en `trazabilidad.md`.
