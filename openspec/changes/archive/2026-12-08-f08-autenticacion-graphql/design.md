# Diseño de F08

## Context

La consigna y P05 fijan la interfaz de login, logout y consulta de identidad. La matriz P05 conserva sus CA-01 a CA-07. Los CA-08 a CA-10 explicitan validación, revocación reutilizable y compatibilidad de transporte.

F01 ya publica `yo` y mapea `usuarios.username` y el rol de TP4 al DTO GraphQL. `crearContexto` hoy captura el usuario al entrar y los helpers de sesión resuelven el `sid` desde la cabecera original. La ruta REST usa `autenticar`, `crearSesion`, `destruirSesion` y `limpiarCookieSesion`. El adaptador archivado de S26 comparte con esa ruta el presupuesto por IP. F01 y S31 publican mensajes controlados y eliminan detalles internos.

## Goals / Non-Goals

- Completar el inicio y cierre por GraphQL sobre el mismo almacén y la misma cookie que REST.
- Mantener una lectura de identidad vigente para `yo` y futuros guardas, y una operación interna de revocación por ID de usuario.
- Mantener el alcance de F06, F07, F09 y S30, incluida la política de roles, el cambio de rol, sus efectos de negocio y las autorizaciones por campo. La política de contraseñas, el cliente web y una migración del almacén quedan fuera de F08.

## Decisions

### SDL y DTO

Añadir las dos mutaciones al tipo `Mutation` existente. El bloque de referencia muestra también `yo` y `Usuario`, ya presentes en el SDL.

```graphql
extend type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
}

# Contrato vigente de F01
# Query.yo: Usuario
# Usuario { id: ID!, usuario: String!, rol: Rol!, nombre: String }
```

Generar los tipos mediante Codegen. Mantener un único mapeo de `UsuarioSesion` a `Usuario`, compartido por `yo` y `login`. El ID usa `String(id)`, `usuario` viene de `username`, `rol` conserva la traducción de los cuatro roles TP4 y `nombre` sigue siendo anulable. Construir el DTO de sesión con sus campos permitidos, sin copiar el usuario persistido completo. El hash se usa solo dentro del servicio de autenticación. El identificador de sesión viaja por la cookie.

### Flujo de login y errores

Cada campo `login` ejecutado llama una vez a `ejecutarIntentoLoginGraphQL(contexto, intento)`. Dentro del callback admitido, Zod valida las dos cadenas, permite caracteres y espacios significativos y rechaza cadenas vacías. El límite de cuerpo de S32 ya acota la entrada de transporte. F08 no introduce una nueva política de longitud o complejidad para las credenciales existentes.

La validación dentro de la reserva conserva la política REST para los intentos que llegan al flujo de login: una cadena vacía que llega al resolver se liquida como fallo sin llamar al servicio. Un rechazo por coerción, validación del documento o transporte no alcanza el adaptador. Si S26 bloquea, el callback ni siquiera empieza.

Con entradas válidas, llamar a `usuarios.service.ts::autenticar(usuario, contrasena)` con el texto original. Un retorno `null` se liquida como fallo antes de traducirlo a `UNAUTHENTICATED`. Un resultado válido se transforma en `UsuarioSesion`, crea la sesión con el helper existente y liquida el intento como éxito. Una excepción se propaga para que S26 liquide la reserva y F01 aplique el error interno genérico. No incluir credenciales, hashes ni identificadores de sesión en errores o registros de la funcionalidad.

| Caso | HTTP y código GraphQL | Mensaje |
| --- | --- | --- |
| Variable requerida ausente, nula o de tipo incorrecto | 400, `BAD_USER_INPUT` | «El dato indicado no es válido.» |
| Documento inválido, incluido literal incompatible con el SDL | 400, `GRAPHQL_VALIDATION_FAILED` | «El documento GraphQL no es válido para el esquema.» |
| Cadena vacía rechazada por Zod | 200, `BAD_USER_INPUT` | «El usuario y la contraseña son obligatorios.» |
| Usuario inexistente o contraseña incorrecta | 200, `UNAUTHENTICATED` | «Usuario o contraseña incorrectos.» |
| Presupuesto de intentos agotado | 200, `TOO_MANY_REQUESTS` | «Demasiados intentos fallidos. Probá de nuevo en unos minutos.» |
| Exceso estructural de alias | 400, `TOO_MANY_REQUESTS` | «La consulta supera el límite de alias permitido.» |
| Fallo inesperado durante la ejecución de login | 200, `INTERNAL_SERVER_ERROR` | «Ocurrió un error interno.» |

Los errores de ejecución de `login` dejan `data: null` por `Usuario!`. GraphQL serializa las mutaciones raíz y puede omitir las posteriores tras el error. S26 solo cuenta callbacks que la ejecución alcanza. Los efectos de campos anteriores que ya se completaron, incluidos cambios de sesión, siguen vigentes. REST conserva sus propios estados y cabeceras. La equivalencia REST de la tabla de la consigna no cambia los estados de ejecución GraphQL.

### Sesión efectiva durante la petición

Usar el middleware existente como única fuente del ciclo de vida de la sesión. Mantener allí el `sid` efectivo por petición, inicialmente leído de la cookie de entrada. Una referencia de alcance de petición puede distinguir estado aún no inicializado, nuevo `sid` y `null` explícito tras logout. Cuando la sesión se reemplaza o se elimina, los helpers actúan sobre el identificador efectivo, sin modificar la cabecera de entrada.

1. `crearSesion` invalida el identificador efectivo anterior, emite el nuevo con las opciones vigentes y lo registra para la petición en curso.
2. `destruirSesion` invalida el identificador efectivo si existe y establece identidad anónima para el resto de la petición. `limpiarCookieSesion` conserva las opciones del TP4, incluso en logout anónimo.
3. `obtenerSesion(req)` lee el identificador efectivo y consulta el mismo almacén, aplicando vigencia y renovación de actividad. Conservar la comprobación de actividad al construir el contexto de F01. Exponer `ContextoGraphQL.usuario` como propiedad de lectura viva, con el mismo tipo, para que cada resolver o guarda consulte el usuario en el instante de autorización.
4. Al emitir más de una actualización de sesión en la misma respuesta, sustituir el `Set-Cookie` anterior correspondiente a `sid` y preservar todas las demás cookies. El último login exitoso o logout efectivo deja la instrucción final para el cliente. La invalidación del lado servidor ocurre en cada paso.

Para verificar la misma petición usar el endpoint real con mutaciones seriales y un esquema de prueba con un observador de identidad intercalado que reutilice el contexto y los resolvers. `yo` sigue siendo campo raíz de consulta. El observador y sus campos quedan en pruebas.

CA-04 incluye en el endpoint real una operación nombrada con dos `login` seriales. El primero autentica y el segundo falla con credenciales inválidas. Comprobar HTTP 200, `data: null` y `UNAUTHENTICATED` en la ruta del segundo alias. La respuesta conserva la única actualización de `sid` emitida por el primer campo. El agente envía esa cookie en una consulta `yo` posterior y recibe el primer usuario. La nulabilidad afecta la respuesta GraphQL y deja vigentes los efectos que ya se completaron en el servidor.

### CSRF entre GraphQL y REST

El middleware existente firma el token REST con la semilla de la cookie `csrf` y el `sid` de la petición, o con una cadena vacía si no hay sesión. Login y logout GraphQL cambian el estado de `sid` para la siguiente petición. La firma y las rutas de emisión y validación del TP4 se reutilizan.

Para CA-10, usar el mismo agente y el mismo origen. Obtener un token con `GET /api/csrf-token` antes de login y comparar su uso con el de un token renovado tras recibir la nueva cookie de sesión. Repetir con un token obtenido inmediatamente antes de logout y con las cookies tras el borrado de `sid`. En ambos recorridos usar una ruta REST protegida por CSRF que acepte tanto clientes con sesión como anónimos, por ejemplo `POST /api/pedidos` con un pedido de fixture válido. Mantener la cookie `csrf` y presentar el token anterior con el nuevo estado de `sid`, para que el HTTP 403 con `csrf_invalido` compruebe el vínculo entre token y sesión. Afirmar ausencia de escrituras en el rechazo y éxito de la misma petición con el token recién emitido. La prueba reutiliza el emisor REST y no depende de F09.

### Frontera de autorización y revocación

| Consumidor | Contrato de F08 |
| --- | --- |
| F06, F07, F09 y S30 | Leer `contexto.usuario` al entrar a cada resolver o guarda. Sigue siendo `UsuarioSesion \| null` con los roles TP4. Un contexto creado antes de un cambio observa la sesión actual si vuelve a consultar la propiedad. |
| F09 | Invocar la operación interna `revocarSesionesDeUsuario(idUsuario)` del middleware después de confirmar su cambio de rol. Elimina del almacén todas las sesiones de ese ID. Una revocación repetida es segura y los demás usuarios conservan sus sesiones. |
| Guarda de roles de F06 y consumidores | Se conserva `exigirRol(contexto, ...roles)` del diseño acordado. F08 provee la lectura de identidad. El guarda y los permisos por operación o campo se definen en sus cambios respectivos. |

La operación interna de revocación no requiere una petición ni emite cookies a otros clientes. Las cookies de sesiones revocadas quedan inservibles en el servidor y se limpian cuando se ejecute logout. La visibilidad se garantiza en la siguiente lectura de identidad, incluidas lecturas posteriores de la misma petición. El alcance sigue siendo el almacén en memoria del proceso actual.

#### Contrato implementado para los consumidores

- `ContextoGraphQL.usuario` conserva el tipo `UsuarioSesion | null`. El getter vive en el prototipo para seguir activo cuando Apollo copia el contexto. Cada lectura usa `obtenerSesion(req)` y verifica la entrada vigente del almacén. Los guardas pueden seguir leyendo la propiedad al entrar al resolver o campo.
- `crearSesion` reemplaza el identificador efectivo, y `destruirSesion` lo invalida y registra ausencia explícita de sesión para esa petición. El middleware mantiene ese estado por `Request` y conserva la cabecera de entrada. Cada alta o limpieza sustituye solo la instrucción `Set-Cookie` de `sid`. Si falla un campo posterior, la sesión y la cookie del login que ya tuvo éxito siguen vigentes.
- `revocarSesionesDeUsuario(idUsuario: UsuarioSesion['id']): void`, en `src/middleware/sesion.ts`, elimina las sesiones de ese usuario en el almacén del proceso. Se puede invocar repetidamente. Los contextos ya creados observan `null` en su siguiente lectura si se revocó su sesión. F09 decide cuándo invocar la frontera después de confirmar un cambio de rol. F06, F07, F09 y S30 conservan sus propios guardas y permisos.

### Descubrimiento de pruebas de seguridad

Los proyectos de `npm run test:seguridad` no incluyen archivos `f08-*.test.ts` con sus patrones actuales. En RED, agregar únicamente `tests/integration/f08-*.test.ts` al `include` de `seguridad` y `tests/{unit,resolvers}/f08-*.test.ts` al de `seguridad-graphql` en `vitest.config.mts`. Conservar los patrones y la preparación P04 del banco actual. Con los archivos ya escritos, listar ambos proyectos con `vitest list --filesOnly` y confirmar que la integración aparece en `seguridad`, y los dos unitarios y el archivo de resolvers en `seguridad-graphql`. La corrida `npm run test:seguridad -- f08-` permite observar sus resultados RED y verificar el descubrimiento antes del GREEN.

## Risks / Trade-offs

- La cookie de entrada puede identificar una sesión anterior mientras la respuesta ya estableció otra. Las transiciones seriales y el replay de identificadores previos se verifican en servidor.
- Cambiar `login` a anulable alteraría el alcance del presupuesto que se observa en una operación con alias. F08 conserva `Usuario!` y las pruebas miden las invocaciones reales.
- Los permisos deben consultarse en el punto de uso. Una copia previa del usuario no observa una revocación posterior. Las especificaciones de Conrado se conservan y los consumidores se integran según sus contratos.
