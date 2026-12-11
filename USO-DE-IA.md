# Uso de IA

Bitácora de episodios reales con agentes. Se armó leyendo `dev` en `c2e1734` (10/12/2026): commits, PR y los `tasks.md` archivados de OpenSpec. No se copió ninguna conversación. Cuando un dato solo vive en una sesión que no tenemos, figura como **PENDIENTE** con su responsable.

| # | Tarea | Agente | Falla 25–32 | Defecto en una frase |
|---|---|---|---|---|
| 1 | F02 catálogo | Jano, asistido por Claude; revisó Vladimir (Codex) | No | Filtro `precioMax` en coma flotante, REST alterado y paginación en memoria |
| 2 | F08 login GraphQL | Codex (Vladimir) | Relacionada con 26 | Getter de `usuario` convertido en valor fijo por Apollo |
| 3 | S26 alias y límite | Codex (Vladimir) | 26 | Expectativa de cookie errónea y falso positivo del verificador |
| 4 | S31 errores seguros | Codex (Vladimir) | 31 | Columna mal indicada en una prueba nueva |
| 5 | S32 tamaño de petición | Codex (Vladimir) | 32 | Prueba de diagnóstico mal construida para el cuerpo gzip |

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
- **Sesión:** la de Claude (Jano) y la de Codex (Vladimir). **PENDIENTE:** exportarlas y guardarlas en `docs/sesiones/`. Responsables: Jano y Vladimir.

## Episodio 2: F08, autenticación GraphQL

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Vladimir con Codex (tráiler `Co-Authored-By: Codex` en los commits).
- **Pedido original:** implementar F08 (`login`, `logout`, `yo`) con la sesión compartida con REST y el cupo de intentos de S26. Texto del pedido: **PENDIENTE** (sesión de Vladimir).
- **Respuesta generada:** un contexto de Apollo con un getter propio de `usuario`.
- **Defecto detectado:** Apollo copia las propiedades propias del contexto y conserva su prototipo, así que el getter se convertía en un valor fijo y la sesión no se actualizaba. También un caso de producción conservaba la copia del modo desarrollo de su mock de Vitest.
- **Cómo se detectó:** primera corrida del GREEN: 29 de 32 casos aprobados. Fallaron dos casos seriales de resolvers.
- **Corrección:** el getter de `usuario` pasó al prototipo del contexto. En la fixture solo se ajustó el acceso a `nodeEnv`; se conservaron las expectativas del RED.
- **Resultado:** los casos de F08 aprobaron en la corrida final registrada en el archivo de la tarea.
- **Referencias:** PR #53, RED `483c7d0`, GREEN `feb1fbb`. Evidencia en `openspec/changes/archive/2026-12-08-f08-autenticacion-graphql/tasks.md`.
- **Sesión:** **PENDIENTE** (Vladimir).

## Episodio 3: S26, alias y límite de intentos (falla 26)

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Vladimir con Codex.
- **Pedido original:** limitar los alias a 5 por operación y compartir el cupo de 5 fallos de login entre REST y GraphQL. Texto del pedido: **PENDIENTE**.
- **Respuesta generada:** pruebas del RED y la implementación del límite.
- **Defectos detectados:**
  1. Una prueba nueva del login REST esperaba una política `SameSite` distinta de la real.
  2. En `npm run check:security`, el verificador marcó como SQL la forma en que se armaba la cabecera `RateLimit-Policy`.
- **Cómo se detectó:** en la primera corrida del RED y en la primera corrida de `check:security`.
- **Corrección:** la expectativa se ajustó a `SameSite=Lax`, tras confirmarla en el middleware vigente. El armado de la cabecera se cambió sin modificar el verificador.
- **Resultado:** 25 de 25 casos de la batería aprobados y 37/37 controles críticos.
- **Referencias:** PR #51, RED `7c7f8c7`, GREEN `c10215b`. Evidencia en `openspec/changes/archive/2026-12-08-s26-alias-rate-limiting/tasks.md`.
- **Sesión:** **PENDIENTE** (Vladimir).

## Episodio 4: S31, mensajes de error seguros (falla 31)

- **Fecha:** 08/12/2026.
- **Integrante y agente:** Vladimir con Codex.
- **Pedido original:** probar en producción que los errores no sugieren nombres del esquema. Texto del pedido: **PENDIENTE**.
- **Respuesta generada:** pruebas del RED, que incluían un caso nuevo para F04.
- **Defecto detectado:** la prueba nueva de F04 indicaba mal la columna del error en el documento de prueba.
- **Cómo se detectó:** primera corrida del RED.
- **Corrección:** se corrigió la coordenada del documento y se repitió la batería.
- **Resultado:** 1 fallo y 16 aprobadas de 17. La mayoría de los criterios ya pasaban por el formateador de errores previo, y quedaron registrados como regresión.
- **Referencias:** PR #49, RED `a5fa5fd`, GREEN `99ae3ce`. Evidencia en `openspec/changes/archive/2026-12-08-s31-errores-seguros/tasks.md`.
- **Sesión:** **PENDIENTE** (Vladimir).

## Episodio 5: S32, tamaño de petición (falla 32)

- **Fecha:** 07/12/2026.
- **Integrante y agente:** Vladimir con Codex.
- **Pedido original:** limitar el cuerpo de `/graphql` a 102400 bytes, también comprimido. Texto del pedido: **PENDIENTE**.
- **Respuesta generada:** pruebas del RED, con una ampliación para cuerpos gzip.
- **Defecto detectado:** una corrida de diagnóstico serializaba el búfer gzip como JSON, así que no probaba un cuerpo comprimido real.
- **Cómo se detectó:** al revisar la corrida de diagnóstico; el archivo de la tarea la excluye de los resultados.
- **Corrección:** las pruebas enviaron el búfer como binario con `Content-Encoding: gzip`, tras afirmar la longitud UTF-8 del JSON.
- **Resultado:** en el RED, 10 de 14 casos aprobados y 4 fallos; en el GREEN, el caso S32-CA-01 pasó 5/5.
- **Referencias:** PR #40, RED `d6ee2df`, GREEN `291d7e6`. Evidencia en `openspec/changes/archive/2026-12-07-s32-limite-tamano-peticion/tasks.md`.
- **Sesión:** **PENDIENTE** (Vladimir).

## Candidatos pendientes

| Tarea | Qué falta | Responsable |
|---|---|---|
| S27 (falla 27) | `SEGURIDAD-GRAPHQL.md` informa que una versión sin memoización de fragments tardó 1,7 s y la final 16 ms. Falta saber qué agente la generó y el registro de esa medición. | Conrado |
| S29 (falla 29) | El control ya estaba activo y solo se agregó una regresión. No hay defecto de IA registrado. | Vladimir |
| S25 y S30 | Revisar si hubo hallazgos en sus RED o en las revisiones de PR. | Vladimir y Conrado |

## Lo que mostraron estos episodios

- Que una prueba pase no alcanza: en F02 los seis casos originales pasaban con el filtro `precioMax` roto, porque ninguno probaba un importe con decimales en el tope.
- Un cambio en un servicio compartido necesita regresiones de todos sus consumidores, no solo del nuevo.
- Los agentes también se equivocan en las pruebas y en las fixtures. Verlas fallar primero (RED) permitió encontrar esos errores antes de escribir el código.