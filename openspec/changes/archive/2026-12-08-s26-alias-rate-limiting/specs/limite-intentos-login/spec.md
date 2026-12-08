# S26 — Presupuesto de intentos de inicio de sesión

## Purpose

Proteger el inicio de sesión de Cafetería Origen mediante un presupuesto de intentos fallidos compartido por IP entre los transportes REST y GraphQL.

## ADDED Requirements

### Requirement: Presupuesto de fallos por IP

El servicio SHALL compartir por IP de Express un máximo de cinco fallos en una ventana fija de quince minutos. Un éxito libera su reserva y conserva los fallos previos. Al vencer la ventana caducan los fallos completados. Las reservas pendientes conservan su plaza hasta finalizar. Las entradas vencidas sin pendientes SHALL eliminarse aunque la IP no vuelva a enviar solicitudes. La limpieza SHALL permitir el cierre normal del proceso y de las pruebas.

#### Scenario: S26-CA-02 — Fallos, éxitos, IP y expiración

- **GIVEN** (Dado) un reloj y un programador de limpieza controlados, dos IP activas de prueba y otra IP que quedará inactiva.
- **WHEN** (Cuando) una IP activa acumula cinco fallos intercalados con éxitos, solicita otro intento antes del vencimiento y vuelve a probar en el borde de quince minutos, mientras la IP inactiva deja vencer su entrada sin pendientes.
- **THEN** (Entonces) los cinco fallos se admiten y cuentan, los éxitos no consumen presupuesto ni borran fallos previos, y el intento adicional queda bloqueado antes de comprobar credenciales. En el borde se recupera cupo y la otra IP activa conserva su presupuesto independiente. La entrada inactiva se elimina sin una nueva solicitud y el cierre cancela la programación de limpieza.

### Requirement: Reserva y finalización atómicas

El limitador SHALL reservar el intento antes de cualquier trabajo asíncrono de autenticación y resolver cada reserva exactamente una vez. La suma de fallos vigentes e intentos admitidos pendientes SHALL permanecer en cinco o menos para cada IP. La liberación de una reserva SHALL afectar solamente a ese intento. Un error del flujo de autenticación después de su admisión SHALL terminar la reserva como fallo y conservar el tratamiento público del error.

#### Scenario: S26-CA-04 — Concurrencia y resoluciones tardías

- **GIVEN** (Dado) cuatro fallos vigentes, un autenticador controlado que permite suspender sus respuestas y un reloj que puede cruzar el vencimiento de la ventana.
- **WHEN** (Cuando) llegan dos intentos concurrentes, se libera el admitido con un éxito, y en casos separados se completan una excepción y una reserva que cruzó el vencimiento.
- **THEN** (Entonces) solo un intento obtiene la última plaza, ningún intento bloqueado llama al autenticador, y el éxito permite usar esa plaza nuevamente. La excepción se contabiliza una vez. Una reserva pendiente conserva su plaza al cruzar el vencimiento y se liquida una sola vez, sin liberar plazas de otros intentos.

### Requirement: Presupuesto común a REST y GraphQL

Los dos transportes SHALL usar la misma instancia por proceso y la misma clave de IP. GraphQL SHALL aplicar el presupuesto por cada invocación del resolver que llegue a ejecutarse. El agotamiento SHALL producir el error de ejecución `TOO_MANY_REQUESTS` con «Demasiados intentos fallidos. Probá de nuevo en unos minutos.», sin forzar HTTP 429 ni iniciar otra autenticación. F08 integra el login real y define su nulabilidad.

#### Scenario: S26-CA-05 — Alternancia y varios intentos en una operación controlada

- **GIVEN** (Dado) el login REST real y un esquema GraphQL exclusivo de pruebas con variantes anulable y no anulable, sobre la misma IP y la misma instancia de intentos.
- **WHEN** (Cuando) se combinan fallos REST y GraphQL hasta ocupar las cinco plazas, incluidos varios campos con alias dentro del máximo en el esquema anulable, y se pide un intento adicional por cada transporte. Se comprueba además el efecto de un error en la variante no anulable durante la ejecución serial.
- **THEN** (Entonces) cada invocación que efectivamente llega a autenticar consume su plaza según el resultado. Los campos posteriores que GraphQL no ejecuta tras el error no reservan ni consumen presupuesto. Ambos rechazos usan el mismo presupuesto y no disparan otra autenticación. GraphQL devuelve `TOO_MANY_REQUESTS` con el mensaje público, sin convertir la respuesta en HTTP 429. REST conserva su HTTP 429 y el mismo texto en JSON.

### Requirement: Compatibilidad del inicio de sesión REST

El login REST SHALL conservar validación, mensajes, estados HTTP, cookies de sesión y cabeceras vigentes de limitación. La política SHALL aplicarse después de los controles de transporte y CSRF y antes del trabajo de autenticación.

#### Scenario: S26-CA-06 — Respuestas, cabeceras y sesión REST

- **GIVEN** (Dado) el login REST con usuario de prueba y un presupuesto disponible o agotado, según el caso.
- **WHEN** (Cuando) recibe entrada incompleta, credenciales inválidas, credenciales válidas y una solicitud con el presupuesto agotado.
- **THEN** (Entonces) conserva HTTP 400 con «Falta usuario o contraseña.», HTTP 401 con «Usuario o contraseña incorrectos.», HTTP 200 con la respuesta y cookie de sesión vigentes, y HTTP 429 con «Demasiados intentos fallidos. Probá de nuevo en unos minutos.». Las cuatro respuestas conservan `RateLimit-Policy`, `RateLimit-Limit`, `RateLimit-Remaining` y `RateLimit-Reset` según la cuota y el reinicio vigentes. Solo HTTP 429 incluye `Retry-After`. Una petición rechazada antes de alcanzar el login conserva su respuesta y no reserva presupuesto.
