# F07 — Reseñas por GraphQL

## Why

La consigna lleva las reseñas a GraphQL y vincula su publicación a una identidad autenticada. P05 suma el borrado administrativo para mantener la operación del TP4 y deja abierta la representación de datos históricos anulables.

## What Changes

- Exponer la consulta pública `resenas` con el orden del TP4 y la paginación de S28.
- Exponer `crearResena` para una sesión vigente. Validar el texto original y el puntaje con Zod. Tomar el autor de la identidad de F08.
- Exponer `eliminarResena(id: ID!): Boolean!` para ADMIN con el guarda acordado por F06, validación de ID y error controlado si falta la fila.
- Preservar los nulos históricos mediante campos anulables en `Resena`. Entregar las reseñas como texto original para que los consumidores las representen con `textContent`.
- Mantener los contratos REST durante la coexistencia. C04 y C05 migran sus consumidores. C08 debe retirar las rutas de comentarios, incluidas las que permiten publicar con autor arbitrario y borrar sin autorización por rol.

## Capabilities

### New Capabilities

- `resenas-graphql` — Consulta pública, publicación autenticada y borrado administrativo de reseñas.

### Modified Capabilities

## Impact

La implementación futura afecta el SDL y Codegen, los resolvers, el servicio de comentarios y la tipificación de su fila histórica. Reutiliza F08, el guarda compartido de F06 y el transporte y los límites vigentes. El esquema SQL, las rutas REST, el sitio y el panel conservan su alcance actual durante F07. La revisión de F07 aprobó la firma de borrado y la conservación de los nulos históricos. Declarar anulables `autor`, `texto`, `puntaje` y `creadaEn` es una desviación justificada del SDL de referencia, pendiente de conformidad grupal en el PR de la SPEC.
