# Delta — limite-intentos-login

## MODIFIED Requirements

### Requirement: Presupuesto del login GraphQL

El login GraphQL SHALL usar la instancia por proceso y la clave de IP de Express. GraphQL SHALL aplicar el presupuesto por cada invocación del resolver que llegue a ejecutarse. El agotamiento SHALL producir el error de ejecución `TOO_MANY_REQUESTS` con «Demasiados intentos fallidos. Probá de nuevo en unos minutos.», sin forzar HTTP 429 ni iniciar otra autenticación. F08 integra el login real y define su nulabilidad.

#### Scenario: S26-CA-05 — Alternancia y varios intentos en una operación controlada

- **GIVEN** (Dado) el login GraphQL real y un esquema GraphQL exclusivo de pruebas con variantes anulable y no anulable, sobre la misma IP y la misma instancia de intentos.
- **WHEN** (Cuando) se combinan fallos entre operaciones GraphQL hasta ocupar las cinco plazas, incluidos varios campos con alias dentro del máximo en el esquema anulable, y se pide un intento adicional en una operación posterior. Se comprueba además el efecto de un error en la variante no anulable durante la ejecución serial.
- **THEN** (Entonces) cada invocación que efectivamente llega a autenticar consume su plaza según el resultado. Los campos posteriores que GraphQL no ejecuta tras el error no reservan ni consumen presupuesto. Los rechazos usan el mismo presupuesto y no disparan otra autenticación. GraphQL devuelve `TOO_MANY_REQUESTS` con el mensaje público, sin convertir la respuesta en HTTP 429.

### Requirement: Retiro del inicio de sesión REST

La ruta de login REST SHALL quedar retirada. Las aserciones de autenticación se conservan por GraphQL con sus códigos y cookies vigentes. La política SHALL aplicarse después de los controles de transporte y CSRF y antes del trabajo de autenticación.

#### Scenario: S26-CA-06 — Respuestas, cabeceras y sesión REST

- **GIVEN** (Dado) el login GraphQL con usuario de prueba y un presupuesto disponible o agotado, según el caso.
- **WHEN** (Cuando) recibe entrada incompleta, credenciales inválidas, credenciales válidas y una solicitud con el presupuesto agotado.
- **THEN** (Entonces) la entrada incompleta se rechaza según coerción o validación vigentes. Las credenciales inválidas dan `UNAUTHENTICATED`, las válidas emiten la cookie y el agotamiento da `TOO_MANY_REQUESTS` en ejecución, sin invocar el autenticador. Una petición rechazada antes de alcanzar el login conserva su respuesta y no reserva presupuesto.

## RENAMED Requirements

- FROM: `### Requirement: Presupuesto común a REST y GraphQL`
- TO: `### Requirement: Presupuesto del login GraphQL`
- FROM: `### Requirement: Compatibilidad del inicio de sesión REST`
- TO: `### Requirement: Retiro del inicio de sesión REST`
