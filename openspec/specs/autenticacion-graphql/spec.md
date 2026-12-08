# autenticacion-graphql Specification

## Purpose

Ofrecer inicio y cierre de sesión por GraphQL con las cookies del TP4 y una identidad vigente que puedan consultar los resolvers y sus controles de autorización.

## Requirements

### Requirement: Inicio de sesión, identidad y cierre públicos

El SDL SHALL exponer `login(usuario: String!, contrasena: String!): Usuario!` y `logout: Boolean!`, y conservar `yo: Usuario` de F01. La salida pública SHALL usar el mismo DTO de usuario para `login` y `yo`. El cierre SHALL devolver `true` incluso sin sesión, invalidar el identificador efectivo en el servidor y limpiar su cookie.

#### Scenario: F08-CA-01 — Sesión compartida y cierre idempotente

- **GIVEN** (Dado) un usuario existente y un agente que conserva las cookies de la aplicación.
- **WHEN** (Cuando) el agente inicia sesión con GraphQL, consulta `yo` y la identidad REST, cierra sesión por GraphQL y repite el cierre sin sesión válida.
- **THEN** (Entonces) `login` y `yo` exponen solo los campos solicitados de `Usuario`, cuyo DTO contiene `id`, `usuario`, `rol` y `nombre`. La cookie autentica también en REST. Ambos cierres devuelven `true` y limpian la cookie. Reenviar el `sid` anterior deja `yo: null` con HTTP 200 y REST responde HTTP 401. Ningún cuerpo expone contraseñas, hashes o el identificador de sesión.

### Requirement: Credenciales inválidas y errores públicos

El inicio SHALL responder a usuario inexistente y contraseña incorrecta con el mismo error de ejecución `UNAUTHENTICATED` y el mensaje «Usuario o contraseña incorrectos.». SHALL conservar el formateador de F01 y S31.

#### Scenario: F08-CA-02 — Resultado indistinguible y sin cambio de sesión

- **GIVEN** (Dado) solicitudes equivalentes para un usuario inexistente y para uno existente con contraseña incorrecta, con y sin una sesión válida previa.
- **WHEN** (Cuando) ambas ejecutan `login` con presupuesto disponible.
- **THEN** (Entonces) ambas devuelven HTTP 200, `data: null` por `Usuario!` y el mismo código y mensaje en la ruta del campo. Ninguna crea sesión, emite un nuevo `sid`, invalida una sesión válida previa ni refleja los valores, el hash o detalles internos.

### Requirement: Regeneración y vigencia de sesiones

Un login exitoso SHALL reemplazar la sesión efectiva de la petición y emitir un nuevo identificador de 32 bytes aleatorios en hexadecimal. La autenticación SHALL conservar la expiración por inactividad de 30 minutos, renovable por uso, y el máximo absoluto de 8 horas.

#### Scenario: F08-CA-03 — Regeneración, aislamiento y vencimientos

- **GIVEN** (Dado) una sesión previa, otra sesión independiente y un reloj controlado.
- **WHEN** (Cuando) se inicia sesión con la cookie previa y se prueban los bordes de inactividad y tiempo absoluto, con y sin actividad intermedia.
- **THEN** (Entonces) el nuevo `sid` difiere del previo y el previo deja de autenticar en ambos transportes. La sesión independiente continúa vigente. Antes del límite aplicable la sesión sigue válida. Al alcanzarlo `yo` devuelve `null` y la sesión vencida queda invalidada. La actividad no extiende el máximo absoluto.

### Requirement: Identidad efectiva durante la ejecución

Los resolvers SHALL consultar la identidad vigente en el almacén de sesiones en el momento de uso. El inicio o cierre exitoso SHALL actualizar la sesión efectiva para los campos posteriores de la misma petición. El estado efectivo no se reconstruye a partir de una cookie de entrada ya reemplazada.

#### Scenario: F08-CA-04 — Transiciones seriales de sesión

- **GIVEN** (Dado) una petición con identidad inicial anónima o con una sesión previa, y observadores de identidad en un esquema exclusivo de pruebas.
- **WHEN** (Cuando) se ejecutan en serie variantes de login seguido de login y logout, o logout seguido de login, consultando el contexto entre pasos. Por HTTP se ejecuta además un login exitoso seguido de otro con credenciales inválidas en la misma operación.
- **THEN** (Entonces) los observadores ven cada nueva identidad y `null` después del cierre. Cada reemplazo o cierre invalida la sesión efectiva de ese punto. La respuesta conserva una única actualización final de `sid` y las demás cookies. Si el segundo login falla, la respuesta contiene `data: null` y `UNAUTHENTICATED` en la ruta del segundo campo. Conserva la cookie emitida por el primer login y esa cookie sigue autenticando a su usuario en la siguiente consulta `yo`.

### Requirement: Atributos vigentes de la cookie

La cookie `sid` SHALL conservar `Path=/`, `HttpOnly`, `SameSite=Lax`, `Secure` en producción y vigencia de 8 horas al iniciar sesión. El borrado SHALL usar el mismo ámbito y atributos de seguridad, con expiración pasada.

#### Scenario: F08-CA-05 — Cookies en producción y desarrollo

- **GIVEN** (Dado) la aplicación configurada en modo producción y otra corrida en desarrollo con entorno de pruebas aislado.
- **WHEN** (Cuando) cada variante inicia y cierra sesión por GraphQL.
- **THEN** (Entonces) el alta emite los atributos vigentes y `Max-Age=28800`, con `Secure` solo en producción. El cierre expira `sid` en el mismo ámbito y con los mismos atributos de seguridad. No agrega una vigencia futura a la cookie de borrado.

### Requirement: Presupuesto de autenticación compartido con REST

El resolver `login` SHALL usar `ejecutarIntentoLoginGraphQL` de S26 por cada invocación ejecutada. El presupuesto de cinco fallos por IP cada quince minutos sigue siendo común a REST y GraphQL. Un bloqueo GraphQL SHALL conservar `TOO_MANY_REQUESTS` como error de ejecución y el mensaje de S26.

#### Scenario: F08-CA-06 — Login real, alternancia y propagación de nulos

- **GIVEN** (Dado) solicitudes REST y GraphQL reales con la misma IP, presupuesto aislado y operaciones nombradas con alias dentro del máximo estructural.
- **WHEN** (Cuando) se acumulan cinco fallos entre ambos transportes, incluidos fallos de `login` con alias y éxitos intercalados, y luego se solicita un intento adicional en cada transporte.
- **THEN** (Entonces) cada login fallido que se ejecuta consume una plaza y cada éxito libera la suya. Tras un error en `login: Usuario!` los campos raíz posteriores omitidos no consumen cupo. El adaptador bloquea sin autenticar ni crear sesión. GraphQL devuelve HTTP 200 con `data: null` y `TOO_MANY_REQUESTS`. REST conserva HTTP 429, el mensaje público y `Retry-After`.

### Requirement: Reutilización del servicio de autenticación

Los inicios admitidos con entradas válidas SHALL usar `usuarios.service.ts::autenticar`. Se conserva la búsqueda parametrizada y la verificación bcrypt existente.

#### Scenario: F08-CA-07 — Autenticación real con credenciales de fixture

- **GIVEN** (Dado) un usuario de prueba con hash bcrypt persistido y entradas válidas para el esquema.
- **WHEN** (Cuando) el login GraphQL real llama a la autenticación con la contraseña original y con una no coincidente.
- **THEN** (Entonces) la búsqueda usa parámetros, solo la contraseña coincidente autentica y el DTO de sesión y el DTO público excluyen el hash. Las regresiones REST de autenticación y de consulta parametrizada siguen pasando.

### Requirement: Validación de entradas de login

Las dos credenciales SHALL ser cadenas no vacías verificadas con Zod antes de autenticar. La validación SHALL conservar su texto exacto. Una entrada inválida en el resolver SHALL responder `BAD_USER_INPUT` sin autenticar ni cambiar la sesión.

#### Scenario: F08-CA-08 — Coerción y validación de credenciales

- **GIVEN** (Dado) solicitudes con cadenas vacías, variables requeridas omitidas o con tipos incorrectos, y credenciales válidas con espacios significativos.
- **WHEN** (Cuando) se verifica cada caso en la frontera correspondiente, con cuota disponible.
- **THEN** (Entonces) el error de coerción devuelve HTTP 400 y `BAD_USER_INPUT`, sin ejecutar el resolver. Un valor vacío que alcanza Zod devuelve HTTP 200, `data: null` y `BAD_USER_INPUT` con «El usuario y la contraseña son obligatorios.». Estos rechazos dejan sin invocar al autenticador y conservan la sesión efectiva. Las credenciales válidas llegan al servicio sin transformaciones.

### Requirement: Frontera de identidad y revocación reutilizable

El contexto SHALL conservar `usuario: UsuarioSesion | null` como lectura de la sesión vigente. El middleware de sesión SHALL ofrecer una operación interna para revocar todas las sesiones de un usuario por su ID. La autorización de las operaciones consumidoras pertenece a F06, F07, F09 y S30.

#### Scenario: F08-CA-09 — Revocación visible en contextos existentes

- **GIVEN** (Dado) dos sesiones del usuario objetivo, otra de un usuario distinto y contextos creados antes de la revocación.
- **WHEN** (Cuando) una fixture llama a la operación interna de revocación y después se lee la identidad en esos mismos contextos y mediante nuevas peticiones.
- **THEN** (Entonces) las dos sesiones objetivo dejan de autenticar, los contextos existentes observan `null` y la sesión ajena sigue vigente. Repetir la revocación conserva el resultado. La frontera no expone el almacén ni habilita operaciones públicas de administración.

### Requirement: Conservación de controles REST y GraphQL

F08 SHALL conservar la frontera HTTP, los límites aprobados y los errores públicos vigentes. Tras un login o logout GraphQL, REST SHALL validar el token CSRF con las cookies vigentes de la nueva petición.

#### Scenario: F08-CA-10 — Rechazos y renovación del token CSRF

- **GIVEN** (Dado) solicitudes rechazadas por transporte o exceso de alias, un fallo interno sintético durante un intento admitido y un agente que obtiene un token CSRF antes de cada login y logout GraphQL.
- **WHEN** (Cuando) se ejecutan las solicitudes y, tras cada transición exitosa, el agente llama a una ruta REST protegida por CSRF con sus cookies actualizadas. Primero presenta el token anterior a esa transición y luego uno obtenido con las nuevas cookies.
- **THEN** (Entonces) los rechazos previos conservan su código y mensaje, sin entrar al resolver, reservar cupo ni crear o borrar sesiones. El fallo inesperado conserva `INTERNAL_SERVER_ERROR` con el mensaje genérico de F01, sin exponer SQL, trazas ni credenciales. En cada transición, REST rechaza el token anterior con HTTP 403 y `csrf_invalido` antes de ejecutar la operación, y acepta el token renovado en la misma ruta con las cookies vigentes.
