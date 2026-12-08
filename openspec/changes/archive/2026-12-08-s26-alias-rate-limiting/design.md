# Diseño de S26

## Context

La consigna, controles 12 y 26, distingue el límite estructural de alias del conteo por intento de login. La revisión de S26 ratificó el máximo de cinco alias por operación seleccionada y HTTP 400 para el exceso, con `TOO_MANY_REQUESTS`. También ratificó cinco fallos por IP cada quince minutos, HTTP 429 en REST y `TOO_MANY_REQUESTS` como error de ejecución en GraphQL, sin forzar HTTP 429. La matriz de P05 separa el conteo, la política temporal y la prueba con esquema controlado. F01 y S31 ya están integradas.

- `src/routes/auth.routes.ts` aplica `express-rate-limit` a `POST /api/auth/login` con 5 intentos, 15 minutos, `skipSuccessfulRequests: true`, cabeceras estándar y sin cabeceras heredadas. La versión fijada, 7.5.1, usa `req.ip`, reserva al entrar y descuenta las respuestas exitosas al finalizar. Un 400 por entrada incompleta ya cuenta porque lo emite el login después del limitador.
- `usuarios.service.ts::autenticar` hace la consulta parametrizada y devuelve usuario o `null` después de la comparación bcrypt. La ruta controla la respuesta y establece la sesión con los helpers vigentes. El contexto GraphQL ya transporta `req` y `res` de Express. El SDL carece de la mutación `login`.
- S27 comprueba profundidad en la validación de documentos. S28 usa `didResolveOperation` para paginación y costo de la operación seleccionada. S29 y S32 rechazan lotes y cuerpos excedidos en la frontera HTTP. S31 mantiene el único formateador público y omite sugerencias y datos internos en producción.

## Goals / Non-Goals

- Limitar el número de alias estructurales y compartir el presupuesto por IP dentro del despliegue actual, con un proceso de aplicación.
- Proveer a F08 un adaptador que llame a la política existente antes de autenticar y traduzca el bloqueo al código GraphQL acordado.
- F08 conserva el SDL, el resolver de login real, la validación de su entrada, la sesión y la nulabilidad. S26 no requiere cambios de esquema ni dependencias nuevas. El estado distribuido entre réplicas se evaluará si cambia la topología.

## Decisions

### Medición estructural

Tomar la operación que Apollo ya seleccionó por `operationName`. Recorrer su AST y expandir fragments nombrados e inline. Un campo con alias explícito suma una unidad, incluido `__typename`. Cada inclusión de un fragmento aporta en su posición, aunque su conteo se memoice. Los alias de ramas condicionales o de tipos alternativos cuentan como parte del documento seleccionado, independientemente de variables, datos o cardinalidad de listas. Un nombre de campo sin alias aporta cero. Los documentos inválidos siguen el camino estándar de Apollo.

Acotar la acumulación al umbral más uno, reutilizar el conteo saturado de un fragmento y proteger el conjunto de fragments en recorrido. La validación estándar sigue rechazando ciclos, y S27 y el tope de selecciones recursivas conservan su función. La política es estructural y complementa el cálculo de costo de S28.

Componer los prechequeos en la fase `didResolveOperation` con orden explícito. Conservar la ruta de coerción de Apollo si las variables son inválidas. Para la operación validada con variables válidas, aplicar alias antes de paginación y costo. Conservar las reglas de S27 y el router de F01, S29 y S32. Para el rechazo de alias usar el mismo patrón de error previo de `seguridad.ts`, con HTTP 400 y formateo S31.

### Estado compartido y ventana

Una sola instancia de servicio por proceso, con reloj inyectable en pruebas. Tanto REST como el adaptador GraphQL solicitan la clave a partir de `req.ip` en Express. Conservar el modo directo actual y no aceptar valores de cabeceras de forwarding fuera de la política de proxy de Express. Si falta una IP utilizable, el adaptador detiene la autenticación mediante el error genérico correspondiente al transporte. No usar el nombre de usuario, la operación ni el transporte como parte de la clave.

- La primera admisión para la IP inicia una ventana fija de quince minutos. La admisión comprueba fallos vigentes más reservas activas y crea la reserva de manera síncrona y atómica antes de invocar al autenticador.
- Un éxito liquida y libera su reserva. Un fallo de credenciales, un rechazo de entrada después de alcanzar el flujo de login o una excepción posterior a la admisión liquida la reserva como fallo. Una solicitud rechazada por falta de cupo o por controles previos a llegar al login no agrega un fallo. Las excepciones mantienen el tratamiento interno del transporte.
- Al vencer la ventana, caducan los fallos ya contabilizados. Los pendientes siguen ocupando plaza. La primera admisión o el primer fallo que se complete desde ese momento inicia la siguiente ventana. Un fallo tardío convierte su reserva en un fallo de la ventana vigente. Un éxito tardío libera solo su propia plaza. Un resultado tardío o un cierre de la respuesta no puede finalizar dos veces la misma reserva. Si se cierra la conexión con autenticación pendiente, conservar su plaza hasta que se resuelva ese trabajo.
- Eliminar las entradas vencidas sin reservas pendientes aunque la IP no vuelva a realizar solicitudes. Usar como máximo un temporizador de limpieza por instancia compartida, sin retener el proceso (`unref` si se usa un temporizador de Node). Cancelarlo al cerrar la instancia que lo posee. Cada fixture aislada debe cancelar su programador al finalizar. La limpieza conserva las reservas vivas y no necesita un temporizador por IP. Mantener el reloj y la programación controlables en pruebas.

### Frontera reutilizable para F08

El servicio admite una IP y una función asíncrona que ejecuta **un intento**. La función devuelve un resultado explícito de éxito o fallo con el valor que necesite el transporte. El servicio devuelve un resultado discriminado de intento procesado o bloqueo, junto con los metadatos de cuota. Si bloquea, la función no se invoca. Si lanza, la reserva se liquida como fallo y la excepción se propaga. El servicio encapsula la identidad de la reserva y su finalización y no recibe HTTP, tipos de usuario ni contraseñas como parámetros de la política.

| Interfaz propuesta | Contrato de llamada |
| --- | --- |
| `rateLimitLogin(ip, intento)` | `intento` retorna una promesa de `{ resultado: 'exito' \| 'fallo', valor }`. El servicio retorna `{ estado: 'admitido', valor, cuota }` o `{ estado: 'bloqueado', cuota }`. La cuota incluye límite, plazas restantes al decidir y segundos al reinicio. |
| `ejecutarIntentoLoginGraphQL(contexto, intento)` | Obtiene la IP de `contexto.req.ip`, aplica `rateLimitLogin` y retorna el valor del intento admitido. Si el presupuesto está agotado, lanza el error GraphQL público antes de invocar `intento`. |

El adaptador GraphQL recibe el contexto, usa la misma instancia y traduce agotamiento a `GraphQLError` público con `extensions.code: TOO_MANY_REQUESTS`. El contrato de referencia para un bloqueo desde el resolver es un error de ejecución GraphQL, sin forzar HTTP 429 en toda la respuesta. Conservar el HTTP de ejecución, habitualmente 200, y la propagación de nulos del SDL correspondiente. F08 llama al adaptador una vez por invocación admitida del resolver real y utiliza `autenticar` y los helpers de sesión del TP4. Credenciales inválidas conservan `UNAUTHENTICATED` con mensaje indistinguible según P05. F08 conserva la responsabilidad por la firma y demás respuestas de su mutación.

#### Contrato implementado para F08

- `src/services/limite-intentos-login.ts` exporta `rateLimitLogin(ip, intento)`. Usa el presupuesto único del proceso. El callback recibe la cuota calculada al admitir y devuelve `{ resultado: 'exito' | 'fallo', valor }`. Si se bloquea, se devuelve `{ estado: 'bloqueado', cuota }` y el callback queda sin invocar. Si se admite, se devuelve `{ estado: 'admitido', valor, cuota }`. La cuota contiene `limite`, `restantes`, `segundosVentana` y `segundosReinicio`. Una excepción consume una plaza de fallo y se propaga al manejador del transporte.
- `src/graphql/seguridad.ts` exporta `ejecutarIntentoLoginGraphQL(contexto, intento)`. Usa `contexto.req.ip` y devuelve el `valor` del callback admitido. Si se agota el presupuesto, lanza `TOO_MANY_REQUESTS` con «Demasiados intentos fallidos. Probá de nuevo en unos minutos.» como error de campo. F08 debe llamar al adaptador una vez por resolver ejecutado e incluir la autenticación dentro del callback. Si el servicio de usuarios devuelve `null`, el callback debe indicar `fallo`. F08 traduce ese valor al error de credenciales vigente y conserva la nulabilidad de su SDL.
- El servidor detiene la instancia compartida al cerrar el proceso de aplicación. El temporizador de limpieza se inicia con el primer presupuesto, queda sin referencia activa para Node y se cancela cuando el almacén queda vacío o se cierra la instancia. Las pruebas unitarias usan `crearLimitadorLogin({ ahora })` y cierran su instancia aislada.

REST conserva los estados 400, 401, 200 y 429 y sus cuerpos vigentes. En las respuestas que pasan por el limitador mantiene las cabeceras estándar actuales: `RateLimit-Policy: 5;w=900`, `RateLimit-Limit: 5`, `RateLimit-Remaining` como plazas libres al tomar la decisión (incluida la reserva del intento admitido) y `RateLimit-Reset` en segundos hasta el vencimiento, redondeados hacia arriba y con mínimo cero. Un bloqueo informa cuota restante cero y agrega `Retry-After` en segundos. Las respuestas admitidas omiten `Retry-After` y todas omiten las cabeceras heredadas `X-RateLimit-*`. Los controles anteriores al login conservan su respuesta y el bloqueo ocurre antes de verificar credenciales.

### Prueba previa a F08

Para alias, usar el SDL de producción y un esquema pequeño con espías que use la configuración real de validación y prechequeo. Para el presupuesto compartido, conectar en el mismo proceso la ruta REST real y un servidor Apollo de pruebas con un esquema mínimo y un resolver sintético que llama al adaptador de F08. Usar la misma instancia del servicio y el contexto Express, con autenticación controlada y reloj inyectable.

El campo sintético anulable permite observar varias invocaciones dentro de una mutación nombrada sin que un error del campo impida continuar la ejecución serial. Agregar una variante sintética no anulable para comprobar la propagación: los campos posteriores que GraphQL no llega a ejecutar no generan llamadas al adaptador, reservas ni fallos. Medir por las invocaciones observadas, sin deducir el consumo de la cantidad de alias declarados. F08 fija la nulabilidad de `login` y comprueba sus efectos con el SDL real. El esquema controlado queda en el banco de pruebas.

Las rutas de archivo planificadas coinciden con los globs actuales: `seguridad` descubre `tests/integration/s2[5-9]-*.test.ts` y `seguridad-graphql` descubre `tests/{unit,resolvers}/s2[5-9]-*.test.ts`. El script `npm run test:seguridad` ejecuta ambos proyectos. Tras escribir las pruebas, verificar la inclusión de los cinco archivos con el listado de Vitest y comprobar su ejecución en el comando integrado.

## Risks / Trade-offs

- **Identidad y topología.** La clave de Express conserva la política del despliegue directo actual. Si se incorpora un proxy, el equipo debe acordar los saltos confiables de `trust proxy` antes de usar la IP de cliente. Si se incorporan réplicas, la garantía de presupuesto compartido entre ellas requiere un almacén común y queda fuera de S26.
- **Concurrencia.** Mientras haya reservas activas, puede haber un bloqueo temporal aunque todavía no hayan fallado cinco intentos. El cupo se recupera al completar un éxito o al expirar los fallos vigentes. El tratamiento de excepciones conserva la política conservadora del login REST.
