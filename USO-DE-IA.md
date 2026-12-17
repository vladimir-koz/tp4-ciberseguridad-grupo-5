# Uso de IA

Bitácora de episodios reales con agentes. Se armó leyendo `dev` en `c2e1734` (10/12/2026): commits, PR y los `tasks.md` archivados de OpenSpec. La bitácora resume episodios. Las conversaciones originales exportadas están en `docs/sesiones/`. Cuando un tramo aún no se ha exportado, se indica en su episodio. Los episodios 6 a 12 los agregó Conrado a partir de sus commits y de la transcripción de su sesión de Claude Code, exportada en parte en [`docs/sesiones/`](docs/sesiones/README.md).

| # | Tarea | Agente | Falla 25–32 | Defecto en una frase |
|---|---|---|---|---|
| 1 | F02 catálogo | Jano, asistido por Claude; revisó Vladimir (Codex) | No | Filtro `precioMax` en coma flotante, REST alterado y paginación en memoria |
| 2 | F08 login GraphQL | Codex (Vladimir) | Relacionada con 26 | Getter de `usuario` convertido en valor fijo por Apollo |
| 3 | S26 alias y límite | Codex (Vladimir) | 26 | Expectativa de cookie errónea y falso positivo del verificador |
| 4 | S31 errores seguros | Codex (Vladimir) | 31 | Columna mal indicada en una prueba nueva |
| 5 | S32 tamaño de petición | Codex (Vladimir) | 32 | Prueba de diagnóstico mal construida para el cuerpo gzip |
| 6 | S28 costo y paginación | Claude Code (Conrado) | 28 | El límite de costo respondía 500 en lugar de 400 en los tests |
| 7 | S30 autorización por campo | Claude Code (Conrado) | 30 | La spec suponía que las lecturas ya traían el contacto del cliente |
| 8 | F10 DataLoader | Claude Code (Conrado) | Relacionada con 30 | Los `import()` dinámicos rompían la regresión de S30 en los tests |
| 9 | F10 DataLoader | Claude Code (Conrado) | No | SQL con una constante interpolada que el verificador no detectaba |
| 10 | F06 cola de pedidos | Claude Code (Conrado) | No | Expectativa de nulabilidad mal derivada del diseño |
| 11 | F05 seguimiento | Claude Code (Conrado) | No | Barra invertida perdida en la validación del ID |
| 12 | E05 E2E de la barista | Claude Code (Conrado) | No | La spec suponía un contrato de E03 que no era el real |

## Episodio 1: F02, catálogo y filtros

- **Fecha:** 07/12/2026 (RED) a 08/12/2026 (corrección).
- **Integrante y agente:** Jano, con Claude como asistente. La revisión la hizo Vladimir con Codex.
- **Pedido original:** Jano trabajó F02 a partir de la spec ya revisada y le pidió a Claude una propuesta de RED y de GREEN. Jano aplicó los cambios, ejecutó las pruebas y los controles, y realizó los commits. La spec exigía filtrar por `precioMax` con el precio del dominio antes de paginar.
- **Propuesta recibida:** `Query.productos` traía todas las filas, filtraba con `p.precio <= precioMax` (precio de `calcularPrecio`, con `number`) y cortaba con `slice`. Además modificaba el servicio compartido: escapaba los comodines de `LIKE` y agregaba `activo = true` a `variedades`, y ambos cambios alcanzaban también a REST.
- **Defectos detectados:**
  1. Un producto de 100 g a $0,07 vale 7,00 en PostgreSQL, pero en coma flotante da `7.000000000000001`: con `precioMax: 7` quedaba afuera (devolvió `[]`).
  2. REST dejó de listar una variedad con productos solo inactivos (faltó Etiopía).
  3. REST dejó de tratar `_` como comodín (`Texto A_` devolvió 1 coincidencia en lugar de 2).
  4. Sin `precioMax`, PostgreSQL devolvía todas las filas (2 para `limit: 1`, `offset: 1`) y el recorte se hacía en memoria.
  5. El archivado dejó `Purpose: TBD` y `openspec validate --all --strict` pasó de 10/10 a 9/10.
- **Cómo se detectó:** en la revisión del PR #45, Vladimir escribió pruebas de regresión en rojo (`16d8b34`, `tests/integration/f02-regresiones-catalogo.test.ts`): 4 fallos de aserción y 3 regresiones aprobadas. La validación de OpenSpec detectó el `Purpose`.
- **Decisión de secuencia:** al corregir la spec de F03 (`ece4088` y `016e747`, caso F03-CA-05) ya se había identificado el riesgo de comparar precios en coma flotante. Se decidió dejar el arreglo para F03. Pero F03 la implementó otra persona antes y F02 llegó a revisión con el defecto. Lección: un riesgo detectado en un criterio compartido se corrige donde se detecta.
- **Corrección:** `60486b1`. Agrega `precioEnCentavos`, la comparación en centavos antes de paginar, `LIMIT/OFFSET` en SQL cuando no hay `precioMax` y un camino GraphQL aparte que no cambia REST. También completa el `Purpose` de la spec.
- **Resultado:** 7 pruebas de regresión y 6 casos originales aprobados. `npm test` 130 aprobadas, `test:seguridad` 86/86, `check:security` 37/37, `openspec validate --all --strict` 10/10.
- **Referencias:** PR #45. RED original `80ed24d`, GREEN `8ede182`, archivado `fe9bd0f`. Evidencia detallada en `openspec/changes/archive/2026-12-08-f02-catalogo-filtros/tasks.md`.
- **Sesión:** la de Claude (Jano) y la de Codex (Vladimir), no exportadas al repositorio. Las tres sesiones exigidas están en [`docs/sesiones/`](docs/sesiones/README.md).

## Episodio 2: F08, autenticación GraphQL

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Vladimir con Codex (tráiler `Co-Authored-By: Codex` en los commits).
- **Pedido original:** implementar F08 (`login`, `logout`, `yo`) con la sesión compartida con REST y el cupo de intentos de S26. Texto del pedido: no disponible en el repositorio (sesión de Vladimir).
- **Respuesta generada:** un contexto de Apollo con un getter propio de `usuario`.
- **Defecto detectado:** Apollo copia las propiedades propias del contexto y conserva su prototipo, así que el getter se convertía en un valor fijo y la sesión no se actualizaba. También un caso de producción conservaba la copia del modo desarrollo de su mock de Vitest.
- **Cómo se detectó:** primera corrida del GREEN: 29 de 32 casos aprobados. Fallaron dos casos seriales de resolvers.
- **Corrección:** el getter de `usuario` pasó al prototipo del contexto. En la fixture solo se ajustó el acceso a `nodeEnv`; se conservaron las expectativas del RED.
- **Resultado:** los casos de F08 aprobaron en la corrida final registrada en el archivo de la tarea.
- **Referencias:** PR #53, RED `483c7d0`, GREEN `feb1fbb`. Evidencia en `openspec/changes/archive/2026-12-08-f08-autenticacion-graphql/tasks.md`.
- **Sesión:** sesión de Codex de Vladimir, no exportada al repositorio.

## Episodio 3: S26, alias y límite de intentos (falla 26)

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Vladimir con Codex.
- **Pedido original:** limitar los alias a 5 por operación y compartir el cupo de 5 fallos de login entre REST y GraphQL. El pedido original y sus ajustes están en la sesión enlazada abajo.
- **Respuesta generada:** pruebas del RED y la implementación del límite.
- **Defectos detectados:**
  1. Una prueba nueva del login REST esperaba una política `SameSite` distinta de la real.
  2. En `npm run check:security`, el verificador marcó como SQL la forma en que se armaba la cabecera `RateLimit-Policy`.
- **Cómo se detectó:** en la primera corrida del RED y en la primera corrida de `check:security`.
- **Corrección:** la expectativa se ajustó a `SameSite=Lax`, tras confirmarla en el middleware vigente. El armado de la cabecera se cambió sin modificar el verificador.
- **Resultado:** 19/19 casos específicos de S26, 25/25 en la batería que incluye seis casos de autenticación y 37/37 controles críticos.
- **Referencias:** PR #51, RED `7c7f8c7`, GREEN `c10215b`. Evidencia en `openspec/changes/archive/2026-12-08-s26-alias-rate-limiting/tasks.md`.
- **Sesión:** [Transcripción de Codex de Vladimir](docs/sesiones/2026-12-08-s26-seguridad.md), con SPEC, RED, GREEN y archivado.

## Episodio 4: S31, mensajes de error seguros (falla 31)

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Vladimir con Codex.
- **Pedido original:** probar en producción que los errores no sugieren nombres del esquema. Texto del pedido: no disponible en el repositorio (sesión de Vladimir).
- **Respuesta generada:** pruebas del RED, que incluían un caso nuevo para F04.
- **Defecto detectado:** la prueba nueva de F04 indicaba mal la columna del error en el documento de prueba.
- **Cómo se detectó:** primera corrida del RED.
- **Corrección:** se corrigió la coordenada del documento y se repitió la batería.
- **Resultado:** 1 fallo y 16 aprobadas de 17. La mayoría de los criterios ya pasaban por el formateador de errores previo, y quedaron registrados como regresión.
- **Referencias:** PR #49, RED `a5fa5fd`, GREEN `99ae3ce`. Evidencia en `openspec/changes/archive/2026-12-08-s31-errores-seguros/tasks.md`.
- **Sesión:** sesión de Codex de Vladimir, no exportada al repositorio.

## Episodio 5: S32, tamaño de petición (falla 32)

- **Fecha:** 07/12/2026.
- **Integrante y agente:** Vladimir con Codex.
- **Pedido original:** limitar el cuerpo de `/graphql` a 102400 bytes, también comprimido. Texto del pedido: no disponible en el repositorio (sesión de Vladimir).
- **Respuesta generada:** pruebas del RED, con una ampliación para cuerpos gzip.
- **Defecto detectado:** una corrida de diagnóstico serializaba el búfer gzip como JSON, así que no probaba un cuerpo comprimido real.
- **Cómo se detectó:** al revisar la corrida de diagnóstico; el archivo de la tarea la excluye de los resultados.
- **Corrección:** las pruebas enviaron el búfer como binario con `Content-Encoding: gzip`, tras afirmar la longitud UTF-8 del JSON.
- **Resultado:** en el RED, 10 de 14 casos aprobados y 4 fallos; en el GREEN, el caso S32-CA-01 pasó 5/5.
- **Referencias:** PR #40, RED `d6ee2df`, GREEN `291d7e6`. Evidencia en `openspec/changes/archive/2026-12-07-s32-limite-tamano-peticion/tasks.md`.
- **Sesión:** sesión de Codex de Vladimir, no exportada al repositorio.

## Episodio 6: S28, costo y paginación (falla 28)

- **Fecha:** 06/12/2026.
- **Integrante y agente:** Conrado con Claude Code (`claude-opus-5-5`). Los commits de Conrado no llevan tráiler de coautoría; la atribución queda en esta bitácora y en `docs/sesiones/`.
- **Pedido original:** implementar en verde S28, con el rechazo por HTTP 400 antes de ejecutar resolvers.
- **Respuesta generada:** un plugin de Apollo (`pluginLimiteDeCosto`) que en `didResolveOperation` lanza un `GraphQLError` con `TOO_MANY_REQUESTS` o `BAD_USER_INPUT` y `extensions.http.status: 400`.
- **Defecto detectado:** tres tests de integración recibían HTTP 500 con `INTERNAL_SERVER_ERROR`. Dentro de Vitest se cargaban dos copias de `graphql`: el código propio usaba la versión ESM y Apollo la CommonJS. Con dos clases `GraphQLError` distintas, Apollo trataba el error del plugin como interno. En producción (`node --import tsx`) hay una sola copia.
- **Cómo se detectó:** los tests de S28 con Supertest en la corrida verde.
- **Corrección:** un alias en `vitest.config.mts` (`resolverComoEnProduccion`) que resuelve `graphql` a la misma copia que en producción, en todos los proyectos de Vitest. No se modificaron los tests.
- **Resultado:** los casos de S28 aprobados con HTTP 400.
- **Referencias:** PR #29 y #30, RED `900de08`, GREEN `2d91879`.
- **Sesión:** transcripción de Claude Code de Conrado (tramo no exportado).

## Episodio 7: S30, autorización por campo (falla 30)

- **Fecha:** 07/12/2026 (spec) a 08/12/2026 (RED y GREEN).
- **Integrante y agente:** Conrado con Claude Code.
- **Pedido original:** «Prepara la spec de s30» y luego su implementación: `Pedido.cliente` y `Mesa.pedidos` solo para ADMIN, BARISTA y MOZO.
- **Respuesta generada:** una spec cuyo diseño daba por hecho que las lecturas de pedidos ya seleccionaban la columna `cliente`.
- **Defectos detectados:**
  1. Ninguna lectura la seleccionaba (`obtener` de F05, `listarParaPersonal` y `cambiarEstadoAtomico` de F06 y el `RETURNING` de `crearPedido` de F04): el campo habría sido siempre `null`, también para el personal.
  2. El test F04-CA-13 afirmaba que `Pedido` no tenía `cliente`, lo que contradecía S30.
- **Cómo se detectó:** al escribir los tests en rojo y revisar los servicios contra el diseño, antes de implementar.
- **Corrección:** primero un commit de spec que agrega `cliente` a las cuatro lecturas (`977d227`). Para F04, un delta MODIFIED de `creacion-pedidos` (`ba225e4`) y un ajuste mínimo del test (`3e1e4ec`), señalado para la revisión de Vladimir. `Pedido.cliente` tiene un resolver explícito con `soloPersonal`, porque el resolver por defecto entregaría el contacto a cualquiera.
- **Resultado:** casos de S30 aprobados; el anónimo recibe `null` con `UNAUTHENTICATED` en los campos protegidos.
- **Referencias:** PR #36 y #60, RED `4cae51d`, GREEN `a82b734`.
- **Sesión:** [`docs/sesiones/2026-12-07-s30-seguridad.md`](docs/sesiones/2026-12-07-s30-seguridad.md).

## Episodio 8: F10, loaders y la regresión de S30 (relacionada con 30)

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Conrado con Claude Code.
- **Pedido original:** implementar en verde F10 (DataLoader por petición) sin cambiar el comportamiento de S30.
- **Respuesta generada:** un módulo de loaders que cargaba los servicios con `import()` dinámico.
- **Defecto detectado:** S30-CA-02 falló: cuando una mesa pedía `pedidos` con argumentos distintos en la misma consulta, esas variantes volvían vacías. `vi.mock` no interceptaba de forma confiable los `import()` dinámicos concurrentes: la primera variante llegaba a la simulación y las demás cargaban el servicio real, que leía la base de test vacía.
- **Cómo se detectó:** la regresión de S30 en la corrida verde. Se verificó por separado que la lógica de lotes y DataLoader daba el resultado correcto.
- **Corrección:** imports estáticos y dos módulos, `loaders.ts` (puro) y `lecturas.ts` (importa los servicios). El diseño se aclaró en un commit de spec propio (`e2a17c4`). Los tests de S30 no se modificaron.
- **Resultado:** F10 y S30 aprobados; leer 20 pedidos con detalle pasó de 101 consultas SQL a 4.
- **Referencias:** PR #61, RED `6bdfa55`, GREEN `88c1652`.
- **Sesión:** [`docs/sesiones/2026-12-08-f10-implementacion-tdd.md`](docs/sesiones/2026-12-08-f10-implementacion-tdd.md).

## Episodio 9: F10, SQL con una constante interpolada

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Conrado con Claude Code.
- **Pedido original:** las lecturas agrupadas de mesas por pedido para F10.
- **Respuesta generada:** la primera versión de `mesas.service.ts` armaba el SQL con una constante interpolada al principio de la plantilla.
- **Defecto detectado:** no era inyectable (la constante era fija), pero rompía la regla del proyecto de no interpolar en SQL. Pasaba `check:security` solo porque la regla SQLI-01 busca `${` después de una palabra SQL.
- **Cómo se detectó:** revisión del diff antes del commit verde.
- **Corrección:** las consultas se escribieron completas, como literales con parámetros.
- **Resultado:** `check:security` sin hallazgos y sin interpolación en SQL.
- **Referencias:** PR #61, GREEN `88c1652`.
- **Sesión:** [`docs/sesiones/2026-12-08-f10-implementacion-tdd.md`](docs/sesiones/2026-12-08-f10-implementacion-tdd.md).

## Episodio 10: F06, nulabilidad de la lista de pedidos

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Conrado con Claude Code.
- **Pedido original:** tests e implementación de F06 (cola de pedidos y transiciones).
- **Respuesta generada:** un diseño que decía que un error en `pedidos` deja `data.pedidos: null`, y un test con esa expectativa.
- **Defecto detectado:** `pedidos` es `[Pedido!]!`, no anulable: el error se propaga y deja todo `data` en `null`.
- **Cómo se detectó:** el test falló en la etapa verde con la implementación correcta.
- **Corrección:** según AGENTS.md, primero la spec en un commit propio (`4ad815d`) y después la expectativa del test (`1cbccb8`). La implementación no cambió.
- **Resultado:** casos de F06 aprobados.
- **Referencias:** PR #59.
- **Sesión:** transcripción de Claude Code de Conrado (tramo no exportado).

## Episodio 11: F05, validación del ID

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Conrado con Claude Code.
- **Pedido original:** implementar en verde el seguimiento público `pedido(id)`.
- **Respuesta generada:** una validación del ID con expresión regular.
- **Defecto detectado:** se perdió una barra invertida (`\d` quedó como `d`) y la validación rechazaba IDs válidos.
- **Cómo se detectó:** fallaron 5 tests de F05.
- **Corrección:** se corrigió la expresión en el código, sin tocar los tests.
- **Resultado:** 26/26 tests de F05.
- **Referencias:** PR #58, GREEN `0484867`.
- **Sesión:** transcripción de Claude Code de Conrado (tramo no exportado).

## Episodio 12: E05, contrato de E03

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Conrado con Claude Code.
- **Pedido original:** la spec del E2E de la barista antes de integrar E03, y luego su implementación.
- **Respuesta generada:** un diseño con `webServer` de Playwright, la base de `.env.test` y la barista demo de `inicializarBase`.
- **Defecto detectado:** E03 resolvió con un PostgreSQL descartable y un servidor propio por corrida (`iniciarEntornoE2E`), el encabezado `X-E2E-Fixtures-Token` y la cuenta `e2e_barista`, sin usuarios demo.
- **Cómo se detectó:** la tarea 1.1 de E05 exigía revisar el contrato real de E03 en `dev` antes de escribir el test.
- **Corrección:** un commit de spec propio (`3b5823d`) que adopta el contrato de E03 antes del commit del test (`2e8d21a`).
- **Resultado:** E05-CA-01 a 03 aprobados en Chromium.
- **Referencias:** PR #69.
- **Sesión:** transcripción de Claude Code de Conrado (tramo no exportado).

## Evidencia adicional de Vladimir: C08, retiro de REST legado

- [Especificación y corrección solicitada en revisión](docs/sesiones/2026-12-10-c08-especificacion.md). PR #85, SPEC revisada en `b2f848b`.
- [Implementación TDD y archivado](docs/sesiones/2026-12-10-c08-implementacion-tdd.md). PR #86, RED `290b8ee`, GREEN `dc0329d` y archivo `b4a2981`.
- [Evidencia de pruebas y matriz de equivalencia](openspec/changes/archive/2026-12-10-c08-retirar-rest/tasks.md).

## Candidatos pendientes

| Tarea | Qué falta | Responsable |
|---|---|---|
| S29 (falla 29) | El control ya estaba activo y solo se agregó una regresión. No hay defecto de IA registrado. | Vladimir |
| S25 | Revisar si hubo hallazgos en su RED o en la revisión del PR. | Vladimir |

**Resueltos por Conrado.** S30 quedó documentado en los episodios 7 y 8. En S27 no hubo defecto de IA: la variante sin memoización fue un script descartable de Claude Code para comprobar que S27-CA-04 distingue la regla memoizada (16 ms) de una sin memoria (1,7 s), el 06/12/2026 antes del GREEN `0da8f0b`.

## Lo que mostraron estos episodios

- Que una prueba pase no alcanza: en F02 los seis casos originales pasaban con el filtro `precioMax` roto, porque ninguno probaba un importe con decimales en el tope.
- Un cambio en un servicio compartido necesita regresiones de todos sus consumidores, no solo del nuevo.
- Los agentes también se equivocan en las pruebas y en las fixtures. Verlas fallar primero (RED) permitió encontrar esos errores antes de escribir el código.