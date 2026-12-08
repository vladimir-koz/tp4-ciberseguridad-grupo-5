# Tareas de F08

Cada caso automatizado lleva su identificador literal. Las pruebas que aprueben en la base se registran como regresiones.

| Criterio | Cobertura prevista |
| --- | --- |
| F08-CA-01 | `tests/integration/f08-autenticacion.test.ts`. Supertest con cookie de GraphQL en `yo` y REST. Cierre repetido, replay de la cookie anterior y proyección de campos públicos. |
| F08-CA-02 | `tests/integration/f08-autenticacion.test.ts`. Equivalencia de error, ausencia de nueva sesión y conservación de sesión anterior. |
| F08-CA-03 | `tests/unit/f08-sesion.test.ts` y `tests/integration/f08-autenticacion.test.ts`. Reloj controlado, bordes de inactividad y máximo absoluto, regeneración y sesión ajena intacta. |
| F08-CA-04 | `tests/resolvers/f08-identidad.test.ts` y `tests/integration/f08-autenticacion.test.ts`. Identidad entre mutaciones seriales y cookie final. Login exitoso seguido de login fallido, con `data: null` y sesión del primero todavía válida. |
| F08-CA-05 | `tests/integration/f08-autenticacion.test.ts`. Alta y borrado de cookie en desarrollo y producción con entorno aislado. |
| F08-CA-06 | `tests/integration/f08-autenticacion.test.ts`. Presupuesto común con S26, alternancia REST/GraphQL, éxitos y login no anulable. |
| F08-CA-07 | `tests/integration/f08-autenticacion.test.ts` y regresiones REST de login. Fixture con bcrypt y observación de consulta parametrizada sin cambiar el servicio. |
| F08-CA-08 | `tests/unit/f08-validacion.test.ts` y `tests/integration/f08-autenticacion.test.ts`. Coerción frente a Zod, dos argumentos, exactitud de entrada y reservas. |
| F08-CA-09 | `tests/unit/f08-sesion.test.ts` y `tests/resolvers/f08-identidad.test.ts`. Revocación por usuario con dos sesiones, contextos ya creados y una sesión ajena. |
| F08-CA-10 | `tests/integration/f08-autenticacion.test.ts` y suites vigentes. Rechazos previos, error interno genérico y comprobación REST de token CSRF anterior y renovado después de login y logout GraphQL. |

## 1. RED

- [x] 1.1 Confirmar F01, S26 y S31 integradas y la revisión de F08. Registrar SHA base y comprobar P04, PostgreSQL 16, rol restringido, destino de `.env.test` y disponibilidad de puertos antes de operar. Usar fixtures y cuentas de prueba con presupuestos aislados.
- [x] 1.2 Escribir CA-01, CA-02 y CA-05 sobre la fábrica real. Usar sesión REST para comprobar compatibilidad de `yo` y agregar el recorrido login GraphQL, lectura en ambos transportes, logout, replay y segundo logout. Comparar errores con la misma forma de operación y presupuesto disponible. Afirmar atributos y expiración de la cookie sin imprimir su valor.
- [x] 1.3 Escribir CA-03, CA-04 y CA-09. Controlar el reloj para 30 minutos y 8 horas, incluida la renovación. Probar regeneración, identidad entre mutaciones seriales e invalidación de sesiones intermedias. Ejecutar por HTTP un login exitoso seguido de otro fallido en la misma mutación y afirmar `data: null`, `UNAUTHENTICATED` en el segundo alias, una única cookie de alta y `yo` válido del primer usuario. Probar revocación después de crear el contexto, repetirla y verificar que una sesión ajena sigue vigente.
- [x] 1.4 Escribir CA-06, CA-07 y CA-08. Probar las dos direcciones de alternancia y el quinto fallo real por IP, con éxitos intercalados y uno o más campos omitidos tras un error no anulable. Observar llamadas al autenticador. Confirmar bcrypt con hash de fixture y consulta parametrizada. Probar cadenas vacías, coerción inválida y credenciales con espacios significativos sin transformación. Comprobar que una validación Zod rechazada tras la admisión finaliza la reserva como fallo y un rechazo de coerción no la crea.
- [x] 1.5 Escribir CA-10. Verificar método, origen, lote, tamaño y alias sin invocar el adaptador, la autenticación ni los helpers de escritura de sesión. Inyectar un fallo inesperado y afirmar el formato genérico. Antes de login y de logout GraphQL obtener el token CSRF de cada estado. Después de cada transición usar las cookies actualizadas en una mutación REST protegida, afirmar HTTP 403 con `csrf_invalido` y ausencia de escrituras usando el token anterior, y repetir con éxito tras renovar el token.
- [x] 1.6 Incluir los archivos F08 en los dos proyectos de seguridad con los patrones acotados del diseño. Listar los archivos descubiertos y confirmar los cuatro previstos. Ejecutar las baterías nuevas, incluida `npm run test:seguridad -- f08-`, y registrar comandos, resultados reales y regresiones por criterio. Cerrar RED antes de tocar código productivo o generar tipos.

```sh
npm exec -- vitest run --project unitarios --project resolvers --project http \
  tests/unit/f08-sesion.test.ts tests/unit/f08-validacion.test.ts \
  tests/resolvers/f08-identidad.test.ts tests/integration/f08-autenticacion.test.ts
npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql f08-
npm run test:seguridad -- f08-
```

### Evidencia RED del 8 de diciembre de 2026

Base `129acde29b364cd6cd73dbb9fe2f557a4ef13405`, rama `feat/f08-implementacion`, Node.js `v24.14.0` y Vitest `4.1.12`. Se verificaron los puertos con `ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434`. El P04 de `.env.test` en `127.0.0.1:5434` confirmó PostgreSQL 16.15, la marca `cafeteria-origen:testing`, la base `origen_test`, el rol restringido `origen_test_app`, sus permisos de solo lectura sobre `mesas`, las diez mesas habilitadas y la fixture `199/99` deshabilitada. Se reutilizó ese P04 con fixtures locales y se aisló el presupuesto por caso. No se ejecutaron migraciones.

Se ejecutaron los tres comandos de la sección RED. Los comandos con pruebas HTTP usaron `env -u TEST_DATABASE_URL` para tomar el destino verificado de `.env.test`. La primera batería agregó `--reporter=verbose`. Vitest descubrió los cuatro archivos nuevos, uno en `seguridad` y tres en `seguridad-graphql`. Tanto la batería de cuatro archivos como `npm run test:seguridad -- f08-` terminaron con código `1`: **27 fallos RED y 5 regresiones aprobadas de 32 casos**.

| Criterio | Resultado observado |
| --- | --- |
| F08-CA-01 | **2 RED.** La fábrica devuelve HTTP 400 para el login y para el cierre anónimo por ausencia de ambos campos en el SDL. **Regresión compartida con CA-10:** una cookie emitida por REST sigue autenticando `yo` con el DTO público. |
| F08-CA-02 | **2 RED.** Usuario inexistente y contraseña incorrecta se rechazan antes de autenticar, aun con sesión previa. Todavía no se llega a `UNAUTHENTICATED`. |
| F08-CA-03 | **1 RED.** La regeneración cruzada de REST a GraphQL se detiene en la validación de `login`. **2 regresiones aprobadas:** la sesión vence a los 30 minutos de inactividad, una sesión independiente se conserva y la renovación respeta el límite absoluto de 8 horas. |
| F08-CA-04 | **6 RED.** El contexto existente conserva su instantánea anónima tras crear sesión y el cierre no encuentra el nuevo ID porque relee la cookie original. Las dos secuencias controladas se detienen por falta de resolvers. Las tres secuencias HTTP, incluido login exitoso seguido de login fallido, se rechazan al validar. La identidad serial y la única actualización final de `sid` quedan sin verificarse contra la implementación. |
| F08-CA-05 | **2 RED.** El login devuelve HTTP 400 antes de emitir cookie tanto en desarrollo como con la configuración de producción sobre P04. |
| F08-CA-06 | **2 RED.** Ambas direcciones de alternancia quedan sin completar porque la operación GraphQL no ejecuta el resolver ni llega al adaptador S26. |
| F08-CA-07 | **1 RED.** El login devuelve HTTP 400 antes de autenticar la fixture bcrypt. Las regresiones REST de autenticación pasaron. |
| F08-CA-08 | **6 RED.** Cinco unitarios esperan el esquema Zod de login, todavía ausente. El caso HTTP devuelve `GRAPHQL_VALIDATION_FAILED` por el campo inexistente antes de la coerción de variables o de que el resolver pueda reservar y validar. |
| F08-CA-09 | **2 RED.** Falta la operación interna `revocarSesionesDeUsuario`. |
| F08-CA-10 | **3 RED.** La operación de logout con seis alias devuelve `GRAPHQL_VALIDATION_FAILED` antes del guard de S26. La inyección de un fallo de autenticación y la rotación CSRF con GraphQL quedan bloqueadas por el SDL. **3 regresiones aprobadas**, una compartida con CA-01: se comprobó la identidad de la sesión REST, el rechazo de método, origen, lotes y tamaño sin efectos, y la rotación de tokens previa y posterior a login y logout REST. Los tokens anteriores dieron 403 sin escritura y los renovados permitieron crear el pedido de prueba. |

Se ejecutaron además las siguientes regresiones existentes. Las primeras aprobaron **20 de 20** y las segundas **29 de 29**, ambas con código `0`.

```sh
env -u TEST_DATABASE_URL npm exec -- vitest run --project http \
  tests/auth.test.ts tests/integration/f01-endpoint.test.ts
env -u TEST_DATABASE_URL npm exec -- vitest run --project seguridad \
  tests/seguridad-login.test.ts tests/seguridad-fuerza-bruta.test.ts tests/seguridad.test.ts
```

Pasaron `npm run typecheck`, `openspec validate --all --strict` y `git diff --check`. En `vitest.config.mts` solo se agregaron los dos patrones aprobados para descubrimiento. Las pruebas nuevas toman `esquemaLogin` en `src/graphql/validaciones/login.ts` como punto de verificación unitario y usan resolvers reales en el esquema de observación cuando estén disponibles. El SDL, los tipos generados, el código productivo y las pruebas anteriores conservan su contenido.

## 2. GREEN

- [x] 2.1 Añadir las firmas aprobadas al SDL y regenerar mediante Codegen. Incorporar Zod y el mapeo compartido de `UsuarioSesion` a `Usuario`. Integrar `login` con el adaptador S26 y el servicio existente, y aplicar el contrato de errores F01/S31.
- [x] 2.2 Reutilizar los helpers para resolver el `sid` efectivo por petición, invalidar sesiones, emitir la actualización final de cookie y exponer la lectura viva de `contexto.usuario`. Implementar logout idempotente y la operación interna de revocación. Preservar REST y sus atributos.
- [x] 2.3 Reejecutar todos los casos RED con sus expectativas originales y registrar los resultados por criterio. Confirmar que el esquema y los observadores de prueba no se publican en el SDL productivo.

### Evidencia GREEN del 8 de diciembre de 2026

Base RED `483c7d0572ac76cafd3bbe4a08511b629c5b42bf`, rama `feat/f08-implementacion`. Antes de ejecutar pruebas se verificaron los puertos con `ss -ltn` y `pg_isready -h 127.0.0.1 -p 5434`. Las consultas de lectura confirmaron PostgreSQL 16.15, base `origen_test`, marca `cafeteria-origen:testing`, rol restringido `origen_test_app` con solo lectura sobre `mesas`, diez mesas habilitadas y fixture `199/99` deshabilitada. Se reutilizó ese P04. Las baterías HTTP usaron `env -u TEST_DATABASE_URL` para tomar el destino de `.env.test`.

La primera corrida dio 29 de 32 casos aprobados. Los dos casos seriales de resolvers mostraron que Apollo copia las propiedades propias del contexto y conserva su prototipo, por lo que el getter inicial se convertía en un valor fijo. El getter de `usuario` pasó al prototipo del contexto. El caso de producción conservaba la copia del modo desarrollo de su mock de Vitest después de recargar los módulos. Se ajustó solo el acceso a `nodeEnv` en esa fixture y se conservaron los datos P04 y todas las expectativas RED.

La batería RED de cuatro archivos, ejecutada con `--reporter=verbose`, terminó con código `0` y **32 de 32 casos aprobados**.

| Criterio | Resultado observado |
| --- | --- |
| F08-CA-01 | **3 aprobadas**, una compartida con CA-10. Login y `yo` proyectaron el DTO público. REST reconoció la cookie y los cierres repetidos invalidaron el identificador anterior. |
| F08-CA-02 | **2 aprobadas.** Ambos errores devolvieron `UNAUTHENTICATED`, el mismo mensaje y `data: null`. La sesión previa siguió válida y no hubo una cookie nueva. |
| F08-CA-03 | **3 aprobadas.** Se regeneró el identificador, se conservó la sesión independiente y se comprobaron los bordes de 30 minutos y 8 horas. |
| F08-CA-04 | **6 aprobadas.** La identidad se actualizó entre campos seriales y se invalidaron los identificadores intermedios. Cada respuesta conservó solo la actualización final de `sid` y las otras cookies. Un segundo login fallido devolvió `data: null` y la cookie del primero siguió autenticando a su usuario. |
| F08-CA-05 | **2 aprobadas.** Se conservaron los atributos de alta y borrado, incluido `Secure` en producción. |
| F08-CA-06 | **2 aprobadas.** REST y GraphQL compartieron los cinco fallos en ambos órdenes. S26 bloqueó antes de autenticar y los campos omitidos por nulabilidad no consumieron cupo. |
| F08-CA-07 | **1 aprobada.** El servicio recibió las credenciales exactas, usó una consulta parametrizada y comprobó bcrypt. El hash quedó fuera de los DTO. |
| F08-CA-08 | **6 aprobadas.** Los rechazos de coerción no reservaron cupo. Zod corrió dentro del intento admitido, rechazó cadenas vacías sin autenticar y conservó los espacios significativos. |
| F08-CA-09 | **2 aprobadas.** La revocación eliminó las sesiones objetivo y los contextos existentes observaron el cambio. La sesión ajena siguió vigente. |
| F08-CA-10 | **6 aprobadas**, una compartida con CA-01. Los rechazos de transporte y de alias carecieron de efectos, el fallo interno devolvió el mensaje genérico y los tokens CSRF anteriores a login y logout se rechazaron. Los renovados permitieron el mismo pedido REST. |

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run codegen` dos veces y comprobar reproducibilidad. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar que la suite de seguridad incluye los cuatro archivos F08 y las regresiones F01, S26, S27–S29, S31, S32 y REST de sesión y CSRF.
- [x] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Verificar el contrato de identidad y revocación para F06, F07, F09 y S30, y conservar intactos sus artefactos de especificación.


### Resultados integrados

Todos los comandos de verificación finalizaron con código `0`.

| Comando | Resultado |
| --- | --- |
| `npm run codegen`, dos veces | El archivo generado fue idéntico en ambas ejecuciones. SHA-256 `0b95345e65b131b1d23e571f617568fb99b86560bc6402c897f3e1016453ed07`. |
| `npm run typecheck` | Pasó. |
| `npm test` | 230 aprobadas en 39 archivos. |
| `npm run test:seguridad` | 153 aprobadas en 23 archivos. |
| `npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql f08-` y `npm run test:seguridad -- f08-` | Los cuatro archivos F08 fueron descubiertos. Los 32 casos aprobaron en los proyectos de seguridad. |
| `npm run check:security` | 37 de 37 controles críticos aprobados. Avisos previos `AUTH-13` y `CFG-05`. |
| `openspec validate --all --strict` y `git diff --check` | Pasaron. OpenSpec informó 12 elementos válidos. |

Se conservaron el transporte y las regresiones de F01, S26, S27–S29, S31 y S32, y los controles REST de sesión y CSRF. El diseño documenta la lectura viva y la revocación interna para los consumidores posteriores. Sus especificaciones y operaciones permanecen fuera del diff.
