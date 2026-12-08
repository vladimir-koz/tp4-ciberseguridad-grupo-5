# Preparación de datos E2E

## Purpose

Preparar de forma reproducible el entorno de pruebas para los recorridos E2E de cliente y barra, con datos de referencia y aislamiento de las bases y sesiones de trabajo.

## ADDED Requirements

### Requirement: Composición exclusiva de test

El esquema efectivo SHALL ofrecer `resetear: Boolean!` y `sembrar: Boolean!`, sin argumentos, con `NODE_ENV=test`. Ambas operaciones SHALL estar ausentes en los demás entornos y conservar el transporte GraphQL vigente.

#### Scenario: E03-CA-01 — Exposición por entorno y contrato de respuesta

- **GIVEN** (Dado) la fábrica real en los entornos test, desarrollo o producción
- **WHEN** (Cuando) el cliente inspecciona el esquema permitido o envía una de las mutaciones mediante POST JSON
- **THEN** (Entonces) en test cada operación exitosa devuelve `true` después del commit. En desarrollo y producción, las operaciones se rechazan en validación como campos ausentes del esquema efectivo
- **AND** (Y) cualquier argumento adicional se rechaza durante la validación, y F01, S25, S26, S27, S28, S29, S31 y S32 conservan su comportamiento

### Requirement: Destino verificado y acceso del ejecutor

Cada mutación SHALL comprobar la credencial del ejecutor E2E y la identidad efectiva de P04 con el rol operativo antes de cualquier escritura. La selección de destino y las credenciales SHALL provenir de la configuración del servidor y del ejecutor. La instancia E2E SHALL verificar el destino efectivo antes de escuchar, limitarse a loopback y omitir la carga demo.

#### Scenario: E03-CA-02 — Rechazo protegido antes de escribir

- **GIVEN** (Dado) una solicitud sin credencial válida, o una conexión con versión, base, rol, permisos, marca o esquema incompatibles
- **WHEN** (Cuando) se solicita preparar datos
- **THEN** (Entonces) la API rechaza la operación sin cambios ni revocaciones. Devuelve el código público acordado según la causa, sin exponer credenciales ni detalles de la conexión
- **AND** (Y) un destino incompatible impide que la instancia E2E abra su puerto. Con un destino válido escucha solo en loopback, llega a estado listo con las tablas de fixtures vacías y preserva el comportamiento del arranque ordinario

### Requirement: Reset transaccional limitado a fixtures

`resetear` SHALL eliminar únicamente comentarios, ítems, pedidos, productos y usuarios de P04 en una transacción que respete sus referencias. SHALL conservar las mesas, el esquema, los permisos y las secuencias de PostgreSQL.

#### Scenario: E03-CA-03 — Limpieza repetible con claves foráneas

- **GIVEN** (Dado) P04 con datos de prueba relacionados y el inventario académico
- **WHEN** (Cuando) el ejecutor llama dos veces a `resetear`
- **THEN** (Entonces) ambas llamadas devuelven `true` y las cinco tablas de fixtures quedan vacías. Se conserva el inventario de F04, incluida la mesa deshabilitada

### Requirement: Siembra reproducible para E04 y E05

`sembrar` SHALL iniciar con las cinco tablas de fixtures vacías y restaurar en una transacción el catálogo TP4 activo, el usuario cliente y el usuario barista de test. SHALL verificar y reutilizar el inventario F04. Los clientes SHALL identificar productos y usuarios por sus claves funcionales y usar el ID documentado para las mesas.

#### Scenario: E03-CA-04 — Datos iniciales y consumo por la API real

- **GIVEN** (Dado) P04 preparado conforme a F04 y F06, después de un reset exitoso
- **WHEN** (Cuando) se ejecuta `sembrar` y se consulta la API pública
- **THEN** (Entonces) se obtienen los 20 productos activos de TP4, incluidas las referencias del pedido de $17.220, y pueden autenticarse las dos cuentas del contrato con sus roles correspondientes
- **AND** (Y) el inventario conserva las mesas 101 a 110 habilitadas y la 199 deshabilitada. Pedidos, ítems y comentarios quedan vacíos. Los datos funcionales coinciden después de repetir el par de mutaciones

### Requirement: Fallos y reintentos consistentes

Un error de escritura SHALL revertir todos los cambios de esa mutación. Una siembra sobre tablas de fixtures no vacías SHALL rechazarse sin sobrescribirlas. Los errores de ejecución SHALL usar el formato centralizado de GraphQL.

#### Scenario: E03-CA-05 — Rollback y siembra fuera de orden

- **GIVEN** (Dado) una base sin reset previo o un fallo controlado después de la primera escritura
- **WHEN** (Cuando) se solicita sembrar o se interrumpe una mutación en curso
- **THEN** (Entonces) la operación termina con un error público, conserva el estado previo a esa mutación y libera la conexión y la reserva. El siguiente par `resetear` y `sembrar` puede completarse

### Requirement: Revocación de sesiones restauradas

Cada reset o siembra confirmados SHALL invalidar las sesiones existentes en la instancia que sirve esa base de pruebas. Las preparaciones rechazadas o revertidas SHALL conservar la sesión vigente.

#### Scenario: E03-CA-06 — Identidad consistente tras la preparación

- **GIVEN** (Dado) sesiones válidas de la instancia, incluidas sesiones con cookies almacenadas en un navegador
- **WHEN** (Cuando) una preparación termina con éxito o se revierte
- **THEN** (Entonces) tras el éxito las cookies viejas dejan de identificar usuarios en REST y GraphQL, y el siguiente login con una cuenta sembrada emite una sesión nueva. Tras un rechazo o rollback la sesión original sigue siendo válida

### Requirement: Exclusión mutua y aislamiento de corridas

Las mutaciones de preparación SHALL respetar la reserva PostgreSQL de P04. Cada corrida E2E SHALL usar un destino descartable PostgreSQL 16, un proceso y una credencial propios, con un caso por vez y preparación completa antes del flujo de usuario. E03 SHALL entregar un contrato documentado de inicio y cierre para Linux y Windows, consumido por el setup común de E04 y E05.

#### Scenario: E03-CA-07 — Colisiones y separación entre corridas

- **GIVEN** (Dado) un destino reservado y otro destino de pruebas independiente
- **WHEN** (Cuando) un segundo preparador compite por la misma base y otra corrida prepara su propio destino
- **THEN** (Entonces) la operación competidora se rechaza sin escrituras, la corrida aislada completa su preparación y la reserva original se libera al finalizar su transacción
- **AND** (Y) el cierre común retira los procesos y archivos temporales propios al finalizar la corrida o ante un fallo de preparación
