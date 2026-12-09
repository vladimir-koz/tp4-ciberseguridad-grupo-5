# Diseño C04 — Sesión y reseñas del sitio público

## Context

La base es `dev` en `010425f`, merge de implementación y archivo C03 en el PR #74. C02 y C03 ya usan C01. El sitio todavía emplea `GET /api/comentarios`, `POST /api/comentarios` y el token REST para reseñas, y pide un autor manual. F07 publica los datos históricos, con campos anulables, y obtiene el autor desde la sesión. F08 permite consultar la identidad, iniciar sesión y cerrarla. La matriz del TP final vincula el uso de esa identidad y la presentación del texto inerte con C04-CA-01.

## Goals / Non-Goals

Migrar las operaciones del sitio a F07 y F08. Preservar el borrador y la lista vigente ante errores y conservar C02 y C03 en las mismas entradas web. C04 no modifica el SDL, el backend, las rutas REST, el panel ni la barra. C05, C06, C08 y E04 conservan su alcance.

## Decisions

### Operaciones y frontera de la sección

Usar `consultar` de C01 en un módulo externo de sesión y reseñas inicializado por `app.js`. Mantener los nodos de catálogo, carrito y pedido, en particular `#pedido-confirmado-id`. Conservar `#resenas`, `#lista-resenas`, `#form-resena`, `#resena-texto` y `#resena-calificacion`, retirar el campo editable `#resena-autor` y agregar controles accesibles para entrar, salir y continuar la lista. La autenticación del sitio no decide qué pedidos puede consultar C06.

```graphql
query IdentidadSitio {
  yo { usuario nombre }
}

mutation IniciarSesionSitio($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { usuario nombre }
}

mutation CerrarSesionSitio {
  logout
}

query ResenasSitio($limit: Int!, $offset: Int!) {
  resenas(limit: $limit, offset: $offset) { id autor texto puntaje creadaEn }
}

mutation PublicarResenaSitio($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
}
```

Usar documentos constantes y variables separadas. Enviar `{}` si la operación no necesita variables. C01 conserva el POST JSON de mismo origen y el manejo de la cookie. La interfaz no lee ni guarda `sid` y no persiste credenciales, identidad ni borradores. Eliminar del módulo público los helpers REST cuando queden sin consumidores. Las rutas y el token REST de servidor siguen disponibles para los otros consumidores hasta C08. Las protecciones de origen, límites, CSP y CSRF conservan su autoridad en la frontera vigente.

### Sesión y avisos

Al cargar, consultar identidad y reseñas por separado. La sesión local distingue consulta pendiente, identidad confirmada, anonimato confirmado e identidad sin verificar tras error. `yo: null` solo establece anonimato con una respuesta válida. Si `yo` falla, mostrar el error público en la sección de acceso, bloquear la publicación y ofrecer reintentar esa lectura. Una sesión autenticada habilita el formulario con independencia de su rol. Mostrar el nombre confirmado o el usuario si falta el nombre. La identidad pública de la reseña viene del `autor` de F07.

El formulario de acceso exige las dos credenciales y envía ambas como se ingresaron, conservando espacios significativos. El envío nativo no debe llevar credenciales a la URL. Declarar método POST y mantener los controles deshabilitados hasta enlazar sus manejadores. Deshabilitar el envío antes de iniciar la petición y limpiar la contraseña cuando el intento termine. Las entradas vacías pueden rechazarse en la interfaz sin solicitar un intento. El servidor conserva el presupuesto de S26 y la validación F08. Si el inicio devuelve `UNAUTHENTICATED`, `BAD_USER_INPUT` o `TOO_MANY_REQUESTS`, mostrar el mensaje público sin distinguir usuarios, reintentar por cuenta propia ni habilitar publicación. Una respuesta válida de `login` actualiza la identidad con los campos confirmados. Tratar como incierta una respuesta no interpretable o un fallo de conexión. En ese caso volver a consultar `yo`, sin repetir las credenciales.

Mantener una sola mutación de sesión o publicación en curso por vista, con guardas en los manejadores y controles deshabilitados mientras se espera. La lista pública sigue operativa. Solo `ok: true` con `logout: true` confirma el cierre. Ante respuesta incierta, deshabilitar la publicación hasta reconciliar con `yo` y conservar el aviso de la operación. Si `yo` falla, conservar la identidad sin verificar y ofrecer reintentar la consulta. La sesión real y su revocación son responsabilidad de F08. El borrador solo vive en la página y ningún cambio de sesión lo reenvía automáticamente.

### Lectura de reseñas

Empezar con `limit: 20` y `offset: 0`. Ofrecer Cargar más tras una página completa, avanzar por el tamaño solicitado y conservar el orden descendente recibido, aun con fechas iguales o nulas. Deduplicar por ID preservando su primera aparición. Una página corta termina la lectura. Si la página en `offset: 10000` está llena, detener la carga y anunciar que la lista visible es parcial. La paginación por desplazamiento puede variar si se agregan reseñas durante la lectura.

Solicitar una sola página por generación a la vez. Al renovar la lista después de un alta, invalidar las páginas anteriores, pedir desde cero y mantener la última lista hasta confirmar el reemplazo. En fallos de C01 o datos de forma inválida, preservar lo mostrado y el desplazamiento para reintento. Distinguir la primera lectura fallida de una lista confirmada vacía. Usar avisos de lectura independientes de los de acceso y publicación.

Usar nodos creados desde JavaScript y `textContent` para datos y mensajes. Renderizar fecha UTC solo si está presente, puntaje solo si existe y autor y texto solo cuando F07 los informa. Una fila con todos sus campos opcionales nulos puede tener una indicación de reseña histórica sin datos disponibles. No fabricar una fecha, autor ni valor de puntaje. No colocar datos no confiables como HTML o atributos de eventos.

### Publicación y recuperación

Enviar exclusivamente `texto` y `puntaje`. Admitir texto de 1 a 500 puntos de código Unicode con contenido distinto de blancos y puntaje entero de 1 a 5. Comprobar esos límites sin modificar el valor original. Retirar los bordes REST del campo de texto y evitar un máximo HTML de 500 unidades UTF-16 que acorte texto válido con pares sustitutos. F07 sigue validando caracteres no persistibles, autorización y la sesión efectiva. El texto y el puntaje permanecen bloqueados hasta terminar el intento y se mantienen tras cualquier fallo.

Requerir `ok: true` y una reseña creada completa coherente con el contrato de altas de F07, con ID válido y autor devuelto, antes de mostrar éxito con el autor devuelto como texto, limpiar el formulario y renovar la primera página. Los datos parciales con errores no confirman el alta. Si la identidad de la reseña confirmada difiere de la conocida en la vista, actualizar el estado mediante `yo` sin repetir la publicación. Un error de refresco de lista no deshace el alta confirmada. Ante `UNAUTHENTICATED` ocultar la edición autenticada, ofrecer iniciar sesión y recuperar el borrador cuando se confirme una sesión. Ante fallo incierto tras enviar, pedir verificar si la reseña quedó publicada antes de un nuevo envío. Los errores de dominio y de transporte se muestran de forma literal con los mensajes públicos de C01.

### Regresiones durante la transición

La suite unitaria de C02 y la de C03 contienen, cada una, una prueba de interfaz que exige usar REST para reseñas. En la etapa RED actualizar únicamente esas expectativas de transporte al contrato C04 y los dobles que necesitan las operaciones nuevas. Preservar las demás aserciones de C02 y C03, en particular el error de pedido como texto, la confirmación y el contenido del carrito. Mantener las pruebas de GET y POST/DELETE REST con token de F07. Las pruebas fijadas durante RED quedan sin cambios durante GREEN.

Reutilizar el fixture DOM del menú construido sobre el DOM mínimo de C07. Las pruebas nuevas usan Vitest para el estado de la página y Supertest con P04 para verificar CSP y la frontera real de sesión y reseñas. E05 se ejecuta como regresión con el banco Playwright existente. E04 conserva la aceptación del sitio en navegador.

## Risks / Trade-offs

- Una sesión puede cambiar en otra pestaña. El servidor usa la identidad efectiva de cada petición. La vista se corrige mediante `yo` cuando un resultado ambiguo o una publicación confirmada lo requieran.
- Ante una desconexión, el cliente puede no saber si una mutación se ejecutó. La reconciliación de identidad solo hace lectura y el formulario de reseñas nunca reintenta la mutación automáticamente.
- El borrador se conserva mientras la página permanece abierta. No se restaura después de navegar fuera o recargar.

## Migration Plan

Integrar la SPEC revisada antes de comenzar RED. Fijar las pruebas nuevas y las dos regresiones de interfaz migradas. Implementar el módulo, conservar los servicios vigentes y ejecutar las suites integradas. Archivar OpenSpec después de GREEN y abrir el PR de implementación para revisión humana y merge commit.
