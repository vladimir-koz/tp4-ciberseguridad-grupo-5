# Diseño E03 — Reset y siembra para pruebas E2E

## Context

Se revisó la base `4092978`, compartida por `spec/e03`, `dev` y la referencia local `origin/dev`. La consigna pide mutaciones de test y dos recorridos Playwright contra la API real. La hoja de ruta ubica E03 después de F04, F06 y F08. El criterio E03-CA-01 de la matriz se desarrolla aquí en siete criterios verificables.

`src/config.ts` selecciona P04 con `TEST_DATABASE_URL` y exige PostgreSQL en loopback, base `origen_test`, usuario `origen_test_app`, puerto y contraseña. `tests/setup-http.ts` comprueba además la conexión efectiva y toma una reserva PostgreSQL de sesión antes de limpiar. Los scripts `tests/db/preparar.sql` y `actualizar-f04.sql` asignan al rol operativo DML sobre las cinco tablas mutables y acceso de lectura a `mesas`. F06 valida los estados mediante `002-f06-estados.sql`. El registro de migraciones pertenece al rol preparador.

La fábrica de Apollo carga el SDL común y Codegen genera los tipos a partir de ese archivo. El entrypoint invoca `inicializarBase` antes de arrancar y esa función usa el pool para insertar el catálogo y las cuentas demo. F08 guarda las sesiones en memoria de cada proceso y el contexto GraphQL consulta la sesión vigente. E05 confirma en su tarea 1.1 el contrato que se define aquí.

## Goals / Non-Goals

Dar a E04 y E05 una preparación verificable de su base y su instancia HTTP, con un contrato documentado de inicio y cierre. E04 y E05 integran ese contrato en su configuración Playwright común y mantienen sus propios recorridos de navegador.

## Decisions

### Contrato GraphQL y credencial de preparación

El SDL común sigue en `src/graphql/schema.graphql`. La extensión `src/graphql/schema.test.graphql` se registra junto con sus resolvers solo cuando `config.nodeEnv === 'test'`. El cargador usa rutas relativas a la aplicación, como F01. La fábrica conserva el middleware de transporte, el formateador y los plugins existentes.

```graphql
extend type Mutation {
  resetear: Boolean!
  sembrar: Boolean!
}
```

| Operación | Entrada | Resultado exitoso |
| --- | --- | --- |
| `resetear` | Sin argumentos | `{ "data": { "resetear": true } }` tras el commit y la revocación. Repetirlo sobre el estado vacío devuelve el mismo resultado. |
| `sembrar` | Sin argumentos y base de fixtures vacía | `{ "data": { "sembrar": true } }` tras el commit y la revocación. Un nuevo intento sobre tablas pobladas requiere un reset previo. |

El ejecutor genera 32 bytes aleatorios y los codifica como 64 caracteres hexadecimales en `E2E_FIXTURES_TOKEN`. Lo entrega al proceso hijo de la app y envía `X-E2E-Fixtures-Token` solamente desde el cliente HTTP de preparación, sin compartirlo con la página. Cada resolver compara la credencial de longitud fija en tiempo constante antes de pedir una conexión. Sin un token configurado y válido, la **ejecución** queda deshabilitada aunque la extensión esté en el esquema de test. No se usa una cuenta de aplicación para autorizar la preparación del estado inicial. El lanzador E2E limita la escucha a `127.0.0.1`. El token no forma parte de respuestas, mensajes ni archivos versionados.

Los clientes hacen dos POST JSON nombrados, en orden, `mutation PrepararReset { resetear }` y `mutation PrepararSeed { sembrar }`. Comprueban HTTP 200, ausencia de `errors` y el `true` esperado antes de avanzar a la siguiente etapa. No hay una transacción conjunta entre ambos POST. Si la respuesta se pierde o falla la siembra, se reinicia el par entero antes de navegar.

### Verificación de P04 y transacciones

- Extraer la comprobación efectiva de `tests/setup-http.ts` para reutilizarla desde P04 y E03. Mantener sus condiciones sobre base, rol efectivo y rol de sesión, PostgreSQL 16, marca `cafeteria-origen:testing`, atributos elevados y permisos de creación. Mantener la validación de URL loopback de `config.ts` y agregar a la comprobación específica de E03 la disponibilidad de las tablas previstas, la restricción F06 de estados validada y los permisos operativos esperados. La comprobación de F06 usa catálogo PostgreSQL, accesible al rol operativo. La preparación administrativa confirma el registro de migraciones con su propio rol.
- Después de validar la credencial, obtener un cliente del pool, abrir la transacción y comprobar ese mismo cliente antes de escribir. Adquirir `pg_try_advisory_xact_lock` con la clave existente de P04, `256604`, y mantener la reserva hasta el commit o rollback. Así se respeta el lock que ya usan P04 y los scripts de migración, con un rechazo inmediato si está ocupado. Reutilizar el cliente hasta liberar la conexión en `finally`. Si la transacción falla, el rollback alcanza solo la operación actual.
- Validar que las mesas `101/1` a `110/10` estén habilitadas y la `199/99` esté deshabilitada. Mantener `mesas` con permisos de solo lectura. En un entorno nuevo, el rol de preparación usa `tests/db/preparar.sql`, que aplica F04 y F06. Para un entorno dedicado existente y autorizado, ejecuta `actualizar-f04.sql` y `actualizar-f06.sql` según el README.
- `resetear` usa DML fijo limitado a las tablas de fixtures, en el orden `comentarios`, `pedido_items`, `pedidos`, `productos`, `usuarios`. Mantener las secuencias intactas permite usar los permisos existentes y evita asumir IDs generados. `sembrar` verifica bajo la reserva que las cinco tablas estén vacías y escribe usuarios y catálogo con parámetros. `mesas` y `migraciones_origen` quedan fuera de la escritura. Las operaciones no necesitan `TRUNCATE`, DDL ni permisos adicionales.
- Extraer únicamente la inserción parametrizada de catálogo para reutilizarla con el cliente transaccional si su separación permite conservar la semántica del arranque ordinario.

### Provisionamiento y cierre de PostgreSQL 16 descartable

Reutilizar el tramo nativo de F06 (`tests/integration/f06-migracion-estados.test.ts`) y la preparación P04 (`tests/db/preparar.sql`). El helper E03 concentra el ciclo de vida para la integración Vitest de E03 y las corridas E2E; el procedimiento es el mismo en Linux y Windows.

1. Ejecutar desde la raíz con Node.js admitido por el proyecto y `pg_config` de PostgreSQL 16 disponible en `PATH`. Resolver `initdb`, `pg_ctl` y `psql` desde `pg_config --bindir`, con sufijo `.exe` en Windows. Validar la versión y la presencia de los binarios antes de arrancar. Usar `child_process` con argumentos separados, rutas absolutas y entorno por proceso, sin shell, Docker, servicios del sistema ni permisos elevados.
2. Crear un directorio temporal propio para datos, log y uploads. Generar contraseñas independientes para `preparador` y `origen_test_app`, además del token E2E. Inicializar con `initdb -D <datos> -U preparador --pwfile=<archivo-temporal> --auth=scram-sha-256 --no-locale --encoding=UTF8`. Guardar el archivo de contraseña dentro del directorio privado y retirarlo tras `initdb`, incluso ante fallo.
3. Elegir un puerto libre de loopback con la técnica del banco F06. Arrancar con `pg_ctl -D <datos> -l <log> -w start` y opciones para fijar `listen_addresses=127.0.0.1` y el puerto elegido. Usar TCP para todas las conexiones, incluso la administrativa. En Linux, desactivar el socket Unix del clúster descartable. En Windows, conservar el arranque con log propio y salidas del proceso de control separadas del servidor, como en F06. Si el puerto se ocupa antes del arranque, reintentar de forma acotada con otro puerto para ese clúster.
4. Ejecutar `psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p <puerto> -U preparador -d postgres -f tests/db/preparar.sql`, con `PGPASSWORD` para el preparador y `ORIGEN_TEST_DB_PASSWORD` para el nuevo rol operativo, solo en el entorno del cliente. El script aplica F04 y F06 y crea la marca de P04. Construir una `TEST_DATABASE_URL` propia para `origen_test_app` y entregarla a la instancia HTTP. La corrida no usa el destino de la terminal ni carga `.env.test` para seleccionar la base.
5. Cerrar primero el proceso HTTP propio y esperar su salida para que libere el pool. A continuación ejecutar `pg_ctl -D <datos> -w stop -m fast` y, solo tras confirmar el cierre, retirar el directorio temporal. Ejecutar el mismo cierre en un `finally` ante fallo parcial, error de suite o interrupción gestionable. Si no se puede confirmar el cierre, informar el error y la ubicación temporal para recuperar ese clúster. Los recursos de la corrida se identifican por su proceso y directorio propios.

### Arranque seguro de la instancia E2E

El lanzador ejecuta `node --import tsx src/server.ts` como proceso hijo con canal IPC, `NODE_ENV=test`, la URL recién provisionada, `E2E_FIXTURES_TOKEN` y el directorio temporal de uploads. Solo la combinación de entorno test y configuración explícita de ese token selecciona el perfil E2E. El perfil valida el formato del token y obtiene una conexión operativa real. Verifica la identidad, los permisos, el esquema y el inventario especificados para E03 con el mismo verificador de las mutaciones, antes de habilitar HTTP. Ante una verificación fallida termina con error y cierra los recursos abiertos. Cada mutación verifica nuevamente su propia conexión antes de escribir.

En ese perfil se omite `inicializarBase`. Solo tras superar la verificación se crea la aplicación y se llama a `listen` con host explícito `127.0.0.1` y puerto `0`, para que el sistema asigne uno propio. El proceso comunica por IPC el puerto real de `server.address()` después de `listening`. La comprobación de `GET /api/salud` sobre esa dirección confirma que el entorno está listo. Para cerrar, el lanzador solicita por IPC el cierre ordinario del servidor y espera que terminen el proceso y el pool. Esto usa el mismo mecanismo en Linux y Windows.

El perfil ordinario conserva la inicialización demo, la selección de puerto y su ciclo de arranque actual. La primera preparación E2E mantiene el orden previsto por E05: servidor listo, reset y seed. El cambio de perfil elimina la dependencia de los usuarios demo en ese recorrido.

### Contrato de ejecución para E04 y E05

E03 entrega un helper asíncrono sin dependencia de Playwright, `iniciarEntornoE2E()`, que devuelve `{ baseURL: string, tokenFixtures: string, cerrar: () => Promise<void> }` después de completar el provisionamiento y la comprobación de salud. El propio helper limpia un arranque fallido. `cerrar()` admite llamadas repetidas y resuelve cuando termina la limpieza de la corrida. E03 documenta en el README los prerrequisitos, este contrato, la secuencia de operaciones y el diagnóstico de arranque y cierre.

E04 y E05 acuerdan quién incorpora la única configuración `playwright.config.ts` y el comando `test:e2e`. El setup común inicia el entorno una vez por corrida, distribuye `baseURL` y el token solo al cliente de preparación del ejecutor y registra el cierre en el teardown común. La tarea 1.1 de E05 confirma la adaptación de su arranque previsto a este contrato. El helper E03 es el único que inicia el servidor de la corrida. El setup de cada caso realiza los dos POST de preparación y recién después habilita el recorrido. E04 verifica la compra del cliente. E05 crea por API su pedido y verifica la barra. El token se conserva en el ejecutor y las páginas se autentican con las cuentas sembradas.

### Datos sembrados

| Datos | Contrato |
| --- | --- |
| Productos | Los 20 de `src/catalogo.ts::CATALOGO`, activos, con sus nombres únicos, variedades, tamaños, coeficientes y descripciones. Identificar con la consulta de catálogo e IDs devueltos por la API. El espresso mediano Colombia cuesta $7.360 y el muffin de chocolate $2.500. Dos expresos y un muffin suman $17.220. |
| Mesas | Se conservan las mesas `id=101…110`, con números visibles `1…10`, y la fixture deshabilitada `id=199`, número `99`, provisionadas por F04. E05 usa `mesaId: 104` para la mesa 4. |
| Cliente | Usuario `e2e_cliente`, contraseña de fixture `cliente-e03-solo-test`, rol `cliente` (`CLIENTE`), nombre `Cliente E2E`. |
| Barista | Usuario `e2e_barista`, contraseña de fixture `barista-e03-solo-test`, rol `barista` (`BARISTA`), nombre `Barista E2E`. |
| Pedidos, ítems y comentarios | Vacíos después del seed. E04 crea su pedido desde la interfaz. E05 crea el pendiente con `crearPedido` y usa la barra para avanzarlo. |

Las contraseñas de fixture se persisten con bcrypt, como en F08. El estado observable es reproducible por nombre, composición del catálogo, rol y precio. Los valores asignados por secuencias, las sales bcrypt y las fechas técnicas pueden variar. El token de una corrida y la contraseña de PostgreSQL se generan aparte de estas credenciales de usuario.

### Sesiones, concurrencia y errores

En el proceso que atiende P04, invalidar todas las sesiones existentes inmediatamente después de cada commit exitoso y antes de responder, reutilizando el almacén F08. Una cookie previa pierde su identidad en REST, en GraphQL y en las lecturas vivas de contexto. Un error antes del commit conserva las sesiones. E04 y E05 comienzan cada caso con un contexto de navegador nuevo.

La reserva de PostgreSQL protege una operación de preparación, con exclusión mutua por base. Para aislar el intervalo entre ambos POST y todo el recorrido de usuario, cada corrida usa un P04 descartable propio, una única instancia HTTP, un puerto y una credencial propios y un directorio temporal de uploads. El ejecutor usa `workers: 1`, `fullyParallel: false` y `reuseExistingServer: false`. Cierra el contexto y espera que finalicen las peticiones del caso anterior, incluido el polling de barra, antes de preparar el siguiente. Así no hay logins en curso durante el cambio de usuarios y los procesos Vitest y Playwright no comparten datos. Concurrir dentro de la misma base durante el recorrido de usuario queda fuera del protocolo de E03.

| Condición | Código de error y mensaje público |
| --- | --- |
| Credencial de preparación ausente, inválida o sin configuración | `FORBIDDEN` — «La preparación de datos de prueba no está autorizada.» |
| Identidad o permisos de P04 incorrectos, esquema o inventario incompatibles | `FORBIDDEN` — «El destino de pruebas no está habilitado para esta operación.» |
| Reserva de fixtures ocupada | `TOO_MANY_REQUESTS` — «La base de pruebas está reservada por otra operación.» |
| Siembra solicitada con datos presentes | `BAD_USER_INPUT` — «Ejecutá resetear antes de sembrar.» |
| Fallo de conexión, SQL o transacción inesperado | `INTERNAL_SERVER_ERROR` — «Ocurrió un error interno.» |

Estos son errores de ejecución GraphQL con HTTP 200 y `data: null` por el tipo raíz obligatorio. Fuera de test o ante argumentos ajenos al contrato, F01 y S31 emiten el error de validación público correspondiente con HTTP 400. Los controles de método, origen, tipo de medio, tamaño, batching, costo y alias conservan su propio orden.

### Tipos generados y compatibilidad del banco

Mantener la salida actual de Codegen para el SDL común y agregar una salida de tipos de resolvers de test generada explícitamente a partir del SDL común más la extensión. Reutilizar el tipo de contexto y los mappers del esquema común. El resultado de Codegen se genera desde los mismos archivos en cualquier entorno. Arrancar la fábrica real en test, desarrollo y producción para comprobar el SDL efectivo. En producción, observar el rechazo de documentos con las mutaciones y conservar el bloqueo de introspección de S25.

La cobertura de integración E03 usa un proyecto Vitest acotado que reutiliza el provisionamiento descartable y el contrato de inicio y cierre de E03. El proyecto se incluye en `npm test` y comparte el alias de GraphQL de los proyectos actuales. Las suites HTTP y seguridad existentes conservan `tests/setup-http.ts` y su reserva por archivo. Esto evita que el arnés de E03 solicite una segunda reserva a la base que su propio setup ya bloqueó.

## Risks / Trade-offs

- Las dos mutaciones tienen commits independientes. Los consumidores deben verificar ambos resultados y repetir el par ante un fallo o respuesta incierta.
- Compartir el mismo P04 entre corridas deja la ventana entre reset, seed y la navegación expuesta a cambios ajenos. La configuración compartida de E04 y E05 debe satisfacer el aislamiento documentado, además de usar un solo worker.
- Dar a las cuentas de prueba valores conocidos es deliberado para los recorridos. Esas cuentas se crean exclusivamente en la siembra autorizada de P04. La revisión de E03 confirma los nombres y la entrega del token con los responsables de E04 y E05.

## Migration Plan

E03 usa los permisos y las migraciones F04 y F06 vigentes. Cada corrida provisiona una base nueva y descartable con su rol preparador. Integrar E04 y E05 mediante su setup común después de la revisión de la SPEC y la verificación del contrato de E03.
