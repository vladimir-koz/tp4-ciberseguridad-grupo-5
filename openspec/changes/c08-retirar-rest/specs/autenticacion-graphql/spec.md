# Delta — autenticacion-graphql

## MODIFIED Requirements

### Requirement: Inicio de sesión, identidad y cierre públicos

El SDL SHALL exponer `login(usuario: String!, contrasena: String!): Usuario!` y `logout: Boolean!`, y conservar `yo: Usuario` de F01. La salida pública SHALL usar el mismo DTO de usuario para `login` y `yo`. El cierre SHALL devolver `true` incluso sin sesión, invalidar el identificador efectivo en el servidor y limpiar su cookie.

#### Scenario: F08-CA-01 — Sesión compartida y cierre idempotente

- **GIVEN** (Dado) un usuario existente y un agente que conserva las cookies de la aplicación.
- **WHEN** (Cuando) el agente inicia sesión con GraphQL, consulta `yo`, cierra sesión por GraphQL y repite el cierre sin sesión válida.
- **THEN** (Entonces) `login` y `yo` exponen solo los campos solicitados de `Usuario`, cuyo DTO contiene `id`, `usuario`, `rol` y `nombre`. La misma cookie autentica la subida protegida para ADMIN. Ambos cierres devuelven `true` y limpian la cookie. Reenviar el `sid` anterior deja `yo: null` con HTTP 200. Ningún cuerpo expone contraseñas, hashes o el identificador de sesión.

### Requirement: Presupuesto de autenticación compartido con REST

El resolver `login` SHALL usar `ejecutarIntentoLoginGraphQL` de S26 por cada invocación ejecutada. El presupuesto de cinco fallos por IP cada quince minutos SHALL aplicarse al login GraphQL después del retiro del transporte REST. Un bloqueo GraphQL SHALL conservar `TOO_MANY_REQUESTS` como error de ejecución y el mensaje de S26.

#### Scenario: F08-CA-06 — Login real, alternancia y propagación de nulos

- **GIVEN** (Dado) solicitudes GraphQL reales con la misma IP, presupuesto aislado y operaciones nombradas con alias dentro del máximo estructural.
- **WHEN** (Cuando) se acumulan cinco fallos entre operaciones nombradas, incluidos fallos de `login` con alias y éxitos intercalados, y luego se solicita un intento adicional por GraphQL.
- **THEN** (Entonces) cada login fallido que se ejecuta consume una plaza y cada éxito libera la suya. Tras un error en `login: Usuario!` los campos raíz posteriores omitidos no consumen cupo. El adaptador bloquea sin autenticar ni crear sesión. GraphQL devuelve HTTP 200 con `data: null` y `TOO_MANY_REQUESTS`.

### Requirement: Reutilización del servicio de autenticación

Los inicios admitidos con entradas válidas SHALL usar `usuarios.service.ts::autenticar`. Se conserva la búsqueda parametrizada y la verificación bcrypt existente.

#### Scenario: F08-CA-07 — Autenticación real con credenciales de fixture

- **GIVEN** (Dado) un usuario de prueba con hash bcrypt persistido y entradas válidas para el esquema.
- **WHEN** (Cuando) el login GraphQL real llama a la autenticación con la contraseña original y con una no coincidente.
- **THEN** (Entonces) la búsqueda usa parámetros, solo la contraseña coincidente autentica y el DTO de sesión y el DTO público excluyen el hash. Las variantes originales del TP4 se comprueban por GraphQL y conservan las aserciones de consulta parametrizada.

### Requirement: Conservación de controles REST y GraphQL

F08 SHALL conservar la frontera HTTP, los límites aprobados y los errores públicos vigentes. Tras un login o logout GraphQL, el upload REST SHALL validar el token CSRF con las cookies vigentes de la nueva petición.

#### Scenario: F08-CA-10 — Rechazos y renovación del token CSRF

- **GIVEN** (Dado) solicitudes rechazadas por transporte o exceso de alias, un fallo interno sintético durante un intento admitido y un agente ADMIN con su token de imágenes emitido por GraphQL.
- **WHEN** (Cuando) se ejecutan las solicitudes y, se cambia la sesión ADMIN o se cierra y se vuelve a iniciar. El agente intenta subir con el token anterior antes de obtener el token vigente.
- **THEN** (Entonces) los rechazos previos conservan su código y mensaje, sin entrar al resolver, reservar cupo ni crear o borrar sesiones. El fallo inesperado conserva `INTERNAL_SERVER_ERROR` con el mensaje genérico de F01, sin exponer SQL, trazas ni credenciales. El upload rechaza el intento durante el anonimato y, con cookie ADMIN nueva, rechaza el token anterior con HTTP 403 y `csrf_invalido` antes de ejecutar la operación, y acepta el token renovado en la misma ruta con las cookies vigentes.
