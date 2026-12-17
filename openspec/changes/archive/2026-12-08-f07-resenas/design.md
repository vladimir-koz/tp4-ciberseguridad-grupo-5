# Diseño de F07 — Reseñas por GraphQL

## Context

La base revisada es `247e94ed378a8a839b0ddb2514b91cc5c84397ea`, donde coincidían `spec/f07`, `dev` y la referencia local `origin/dev`. Se contrastaron la consigna, el inventario y SDL de P05, la matriz, F01, F08, S26, S27, S28, S31 y el diseño de F06.

`comentarios.service.ts` lista por `id DESC`, inserta por parámetros y elimina mediante `DELETE … WHERE id = $1 RETURNING *`. REST usa `autor`, `texto` y `calificacion`. El formulario público todavía pide autor y tiene un máximo de 280 para el texto. `app.js` ya representa las reseñas mediante un ayudante que asigna `textContent`. El panel actual no consume rutas de reseñas.

## Goals / Non-Goals

Agregar la superficie GraphQL de reseñas sobre el mismo almacenamiento, con identidad vigente, autorización por mutación y salida compatible con datos anteriores. El esquema SQL, las rutas vigentes, el formulario, el panel, la retirada de REST y el SDL de otros cambios están fuera del alcance de F07.

## Decisions

### SDL propuesto

```graphql
type Resena {
  id: ID!
  autor: String
  texto: String
  puntaje: Int
  creadaEn: String
}

extend type Query {
  resenas(limit: Int, offset: Int): [Resena!]!
}

extend type Mutation {
  crearResena(texto: String!, puntaje: Int!): Resena!
  eliminarResena(id: ID!): Boolean!
}
```

La consulta incorpora los argumentos de paginación de P05 a la consulta pública de la consigna. El alta conserva la firma de ambas fuentes. P05 reserva `eliminarResena` a ADMIN como equivalente del DELETE del TP4 y deja su firma abierta. La revisión de F07 aprobó `eliminarResena(id: ID!): Boolean!`, con `true` en caso de éxito. Así el panel puede confirmar la eliminación sin pedir datos de la fila borrada. F07 posee esa operación y F09 puede referenciarla para el panel.

La consigna y el SDL de referencia de P05 muestran `autor`, `texto`, `puntaje` y `creadaEn` como obligatorios. `docker/initdb/01-esquema.sql` los admite nulos y P05 pide explicitar la política de históricos. La revisión de F07 aprobó conservar los nulos históricos. La nulabilidad de esos cuatro campos es una desviación justificada del SDL de referencia porque representa las filas existentes sin inventar autores, textos, puntajes ni fechas. Queda pendiente la conformidad grupal en el PR de la SPEC. El ID, los elementos de la lista y el resultado de creación siguen siendo obligatorios. Toda reseña nueva tendrá los cuatro valores presentes.

### Servicios y proyección

- Agregar una página opcional a `comentarios.listar(pagina?: PaginaConsulta)`. GraphQL pasa la página efectiva de `leerPaginacion`. REST sigue llamando sin página. `db.query` aplica `LIMIT` y `OFFSET` como parámetros de PostgreSQL sobre `ORDER BY id DESC`. El ID es la clave primaria y hace determinista el orden para un conjunto fijo, incluso con fechas iguales o nulas. Como toda paginación por desplazamiento, altas o bajas entre peticiones pueden desplazar filas.
- Reutilizar `comentarios.crear` con `{ autor: usuario.username, texto, calificacion: puntaje }`. PostgreSQL asigna `creado_en` al insertar. Reutilizar `comentarios.eliminar` y su `RETURNING` para determinar si se borró la fila en la misma sentencia. La consulta parametrizada ya existente recibe el ID validado.
- Ajustar `Comentario.creado_en` a `Date | null` y tipar el padre de `Resena` con Codegen. Proyectar `id` a cadena, `puntaje` desde `calificacion` y `creadaEn` desde `creado_en` a ISO 8601 UTC cuando hay fecha. Propagar los nulos de cada campo. Las reseñas existentes se muestran con los valores guardados, aunque una regla de alta actual hubiera rechazado alguno.
- Validar el texto con Zod sobre el valor original. Contar puntos de código Unicode, incluidos espacios, y usar `trim()` solo para detectar contenido exclusivamente blanco. Rechazar U+0000 y secuencias UTF-16 con sustitutos sin pareja para que PostgreSQL reciba exactamente el texto validado. Validar `puntaje` como entero de 1 a 5 sin coerción. Mantener el texto como dato literal en la base y en la respuesta.
- Usar para el ID la forma decimal positiva canónica de F02 y P05, de 1 a 2147483647, previa a cualquier consulta. Un valor aceptado por la coerción de `ID` puede llegar desde un literal entero o una cadena decimal. Reutilizar la regla Zod común de ID si se extrae la parte independiente del mensaje de catálogo, manteniendo el contrato público de F02.

### Identidad, autorización y errores

F06 acordó `exigirRol(contexto, ...roles: Rol[]): UsuarioSesion` en `src/graphql/autorizacion.ts`. Si existe al implementar F07, reutilizarlo. Si F07 llega primero, aportar el guarda compartido con esa ruta, firma, códigos y mensajes para F06, F09 y S30. Probarlo directamente con Vitest en `tests/unit/f07-autorizacion.test.ts`. Cubrir ausencia de sesión, restitución del usuario cuando su rol está permitido, denegación cuando está fuera de la lista y cambios de identidad en el mismo contexto mediante su propiedad viva `usuario`. La creación admite `admin`, `barista`, `mozo` y `cliente`. La eliminación admite únicamente `admin`. La lectura es pública.

Cada resolver de mutación llama al guarda antes de la validación Zod del dominio y del acceso al servicio. La validación y coerción estándar del documento GraphQL conservan su orden anterior a la ejecución. El guarda consulta la lectura viva de `contexto.usuario` de F08 en cada invocación. Una autenticación, un cierre o una revocación surten efecto al evaluar el siguiente campo ejecutado. Una propagación de nulos puede detener los campos siguientes y conserva los efectos ya persistidos.

| Condición | Código | Mensaje público |
| --- | --- | --- |
| Sesión ausente o revocada | `UNAUTHENTICATED` | Necesitás iniciar sesión. |
| Rol insuficiente para borrar | `FORBIDDEN` | No tenés permisos para esta operación. |
| Datos de creación inválidos en el resolver | `BAD_USER_INPUT` | La reseña debe tener un texto de 1 a 500 caracteres válido y un puntaje entero de 1 a 5. |
| ID inválido en el resolver | `BAD_USER_INPUT` | El identificador de reseña no es válido. |
| ID válido sin fila para borrar | `NOT_FOUND` | Reseña no encontrada. |
| Paginación fuera del rango | `BAD_USER_INPUT` | Los parámetros de paginación están fuera del rango permitido. |
| Coerción de variables rechazada | `BAD_USER_INPUT` | El dato indicado no es válido. |
| Documento rechazado por validación GraphQL | `GRAPHQL_VALIDATION_FAILED` | El documento GraphQL no es válido para el esquema. |
| Fallo inesperado | `INTERNAL_SERVER_ERROR` | Ocurrió un error interno. |

Las mutaciones devuelven los errores del resolver como errores de ejecución con HTTP 200 y `data: null` cuando falla un campo raíz obligatorio. La validación y los límites previos conservan sus estados HTTP. F01 y S31 definen el formato público, incluidos los mensajes y la exclusión de valores inválidos, detalles internos y trazas. Se conserva el conjunto actual de controles de transporte y Apollo. `resenas` usa los argumentos reconocidos por S28 y sus selecciones de escalares quedan dentro de S27. S26 limita alias de toda operación y su presupuesto compartido solo se usa en el campo de login de F08 cuando la operación lo incluye.

### Protección CSRF por transporte

`POST /graphql` requiere `application/json` y, si se informa `Origin`, exige el mismo origen. El router rechaza un origen ajeno o `null` con HTTP 403 y un tipo de medio no JSON con HTTP 415, antes de ejecutar resolvers. Apollo conserva `csrfPrevention: true`. Una mutación GraphQL autorizada puede ejecutarse con la cookie de sesión y sin el token REST.

En REST, GET de reseñas es público. POST y DELETE pasan por `verificarCsrf` bajo `/api`, que valida el origen informado y exige un token firmado ligado a la cookie `csrf` y al estado de sesión. El token se obtiene en `GET /api/csrf-token`. Los rechazos por token ausente o inválido conservan HTTP 403 y `csrf_invalido`. Un token válido satisface el control CSRF de REST. El riesgo de autorización del endpoint legado se describe a continuación.

## Risks / Trade-offs

- El POST REST todavía permite publicar sin sesión con un autor provisto por el cliente, bajo el CSRF vigente. C04 migra lectura y alta a GraphQL mediante C01, retira el campo de autor y verifica identidad, nulos y texto literal mediante `textContent`. Los consumidores deben poder conservar el contenido del formulario si la sesión vence o el alta falla. Tras migrar el cliente, el riesgo de acceso directo a REST continúa hasta C08.
- El DELETE REST verifica CSRF pero actualmente carece de autorización por rol. El requisito ADMIN de F07 rige en GraphQL y el endpoint legado conserva su conducta durante la coexistencia. Si el panel incorpora el borrado, C05 debe usar esta mutación y verificar que la respuesta de autorización del servidor se muestre como texto. C05 mantiene el renderizado inerte de los datos que represente y evita cualquier fallback a borrado REST. No existe un consumidor del DELETE en el panel revisado.
- C08 debe retirar `GET /api/comentarios`, `POST /api/comentarios` y `DELETE /api/comentarios/:id`, junto con sus referencias de cliente. Su verificación integrada debe confirmar que ya no están disponibles la publicación REST con autor arbitrario ni el borrado REST sin autorización por rol. Exigir autorización también en el DELETE legado antes del retiro requiere acordar ese cambio en su contrato de transición.

## Migration Plan

Integrar la API GraphQL y comprobar la coexistencia sobre PostgreSQL 16 de pruebas con fixtures autorizadas. El cambio es aditivo para el almacenamiento. Si hubiera que revertir F07, se revierte la superficie GraphQL y se conservan las reseñas, incluidas las creadas durante la coexistencia, disponibles en el contrato REST durante la transición. C04, C05 y C08 tienen sus propios cambios de cliente y retirada.
