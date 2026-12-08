# S26 — Límite estructural de alias

## ADDED Requirements

### Requirement: Presupuesto de alias de la operación seleccionada

Apollo SHALL admitir hasta cinco alias en la operación seleccionada. Cada campo con alias suma una unidad, incluyendo campos anidados y ramas condicionales. Los fragments nombrados e inline aportan por cada expansión. El conteo excluye las demás operaciones y los fragments que la operación seleccionada no referencia.

#### Scenario: S26-CA-01 — Bordes, fragments y operación seleccionada

- **GIVEN** (Dado) documentos válidos con alias de raíz, anidados y distribuidos entre fragments nombrados e inline, junto con un documento con varias operaciones y un fragmento usado solamente por otra operación.
- **WHEN** (Cuando) se mide la operación nombrada, incluidas variantes con el mismo fragmento bajo dos selecciones, con `__typename` con alias y con directivas condicionales.
- **THEN** (Entonces) cinco alias quedan dentro del límite, seis lo exceden y la cuenta solo comprende la expansión estructural de la operación seleccionada. Una variante de cinco alias ejecuta la operación aunque otra operación del documento exceda el máximo.

### Requirement: Rechazo estructural antes de ejecutar

El exceso de alias SHALL responder HTTP 400 con `TOO_MANY_REQUESTS` y «La consulta supera el límite de alias permitido.», sin `data`, antes de ejecutar resolvers o reservar intentos de inicio de sesión. El error SHALL usar el formateador público vigente.

#### Scenario: S26-CA-03 — Exceso de alias sin efectos

- **GIVEN** (Dado) una instancia con el guard real y un esquema de prueba con un resolver que usa el limitador de intentos, además del endpoint con el SDL de producción.
- **WHEN** (Cuando) cada servidor recibe una operación válida con seis alias y una variante equivalente dentro del límite.
- **THEN** (Entonces) el rechazo HTTP tiene código `TOO_MANY_REQUESTS` y el mensaje definido, sin eco ni detalles internos. En el esquema de prueba hay cero llamadas a resolvers y cero reservas ante el rechazo. La variante admitida ejercita los resolvers observados.

### Requirement: Compatibilidad con controles GraphQL vigentes

S26 SHALL preservar los límites y contratos de transporte, validación, costo, paginación y formateo de S27, S28, S29, S31 y S32.

#### Scenario: S26-CA-07 — Continuidad de controles y operaciones válidas

- **GIVEN** (Dado) una operación legítima y las pruebas vigentes de profundidad, costo, paginación, batching, errores públicos y tamaño de cuerpo.
- **WHEN** (Cuando) se ejecutan contra la aplicación con S26.
- **THEN** (Entonces) la operación legítima conserva su respuesta y cada rechazo existente conserva su estado HTTP, código y mensaje público aplicables. Los rechazos de transporte y de operación siguen sin invocar resolvers y la carga REST conserva su contrato.
