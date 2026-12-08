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

- [ ] 1.1 Confirmar F01, S26 y S31 integradas y la revisión de F08. Registrar SHA base y comprobar P04, PostgreSQL 16, rol restringido, destino de `.env.test` y disponibilidad de puertos antes de operar. Usar fixtures y cuentas de prueba con presupuestos aislados.
- [ ] 1.2 Escribir CA-01, CA-02 y CA-05 sobre la fábrica real. Usar sesión REST para comprobar compatibilidad de `yo` y agregar el recorrido login GraphQL, lectura en ambos transportes, logout, replay y segundo logout. Comparar errores con la misma forma de operación y presupuesto disponible. Afirmar atributos y expiración de la cookie sin imprimir su valor.
- [ ] 1.3 Escribir CA-03, CA-04 y CA-09. Controlar el reloj para 30 minutos y 8 horas, incluida la renovación. Probar regeneración, identidad entre mutaciones seriales e invalidación de sesiones intermedias. Ejecutar por HTTP un login exitoso seguido de otro fallido en la misma mutación y afirmar `data: null`, `UNAUTHENTICATED` en el segundo alias, una única cookie de alta y `yo` válido del primer usuario. Probar revocación después de crear el contexto, repetirla y verificar que una sesión ajena sigue vigente.
- [ ] 1.4 Escribir CA-06, CA-07 y CA-08. Probar las dos direcciones de alternancia y el quinto fallo real por IP, con éxitos intercalados y uno o más campos omitidos tras un error no anulable. Observar llamadas al autenticador. Confirmar bcrypt con hash de fixture y consulta parametrizada. Probar cadenas vacías, coerción inválida y credenciales con espacios significativos sin transformación. Comprobar que una validación Zod rechazada tras la admisión finaliza la reserva como fallo y un rechazo de coerción no la crea.
- [ ] 1.5 Escribir CA-10. Verificar método, origen, lote, tamaño y alias sin invocar el adaptador, la autenticación ni los helpers de escritura de sesión. Inyectar un fallo inesperado y afirmar el formato genérico. Antes de login y de logout GraphQL obtener el token CSRF de cada estado. Después de cada transición usar las cookies actualizadas en una mutación REST protegida, afirmar HTTP 403 con `csrf_invalido` y ausencia de escrituras usando el token anterior, y repetir con éxito tras renovar el token.
- [ ] 1.6 Incluir los archivos F08 en los dos proyectos de seguridad con los patrones acotados del diseño. Listar los archivos descubiertos y confirmar los cuatro previstos. Ejecutar las baterías nuevas, incluida `npm run test:seguridad -- f08-`, y registrar comandos, resultados reales y regresiones por criterio. Cerrar RED antes de tocar código productivo o generar tipos.

```sh
npm exec -- vitest run --project unitarios --project resolvers --project http \
  tests/unit/f08-sesion.test.ts tests/unit/f08-validacion.test.ts \
  tests/resolvers/f08-identidad.test.ts tests/integration/f08-autenticacion.test.ts
npm exec -- vitest list --filesOnly --project seguridad --project seguridad-graphql f08-
npm run test:seguridad -- f08-
```

## 2. GREEN

- [ ] 2.1 Añadir las firmas aprobadas al SDL y regenerar mediante Codegen. Incorporar Zod y el mapeo compartido de `UsuarioSesion` a `Usuario`. Integrar `login` con el adaptador S26 y el servicio existente, y aplicar el contrato de errores F01/S31.
- [ ] 2.2 Reutilizar los helpers para resolver el `sid` efectivo por petición, invalidar sesiones, emitir la actualización final de cookie y exponer la lectura viva de `contexto.usuario`. Implementar logout idempotente y la operación interna de revocación. Preservar REST y sus atributos.
- [ ] 2.3 Reejecutar todos los casos RED con sus expectativas originales y registrar los resultados por criterio. Confirmar que el esquema y los observadores de prueba no se publican en el SDL productivo.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run codegen` dos veces y comprobar reproducibilidad. Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar que la suite de seguridad incluye los cuatro archivos F08 y las regresiones F01, S26, S27–S29, S31, S32 y REST de sesión y CSRF.
- [ ] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Verificar el contrato de identidad y revocación para F06, F07, F09 y S30, y conservar intactos sus artefactos de especificación.
