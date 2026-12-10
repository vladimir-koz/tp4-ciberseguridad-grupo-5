# Uso de IA

Episodios reales de revisión crítica del trabajo hecho con agentes de IA durante el TP final. Cada episodio registra el pedido, lo que respondió el agente, el error, cómo se detectó, cómo se corrigió y los commits o PR de referencia. Las transcripciones depuradas están en [docs/sesiones/](docs/sesiones/README.md).

Cada integrante agrega su sección con la herramienta que usó de verdad.

## Conrado Lanusse — Claude Code

**Herramienta:** Claude Code (extensión de VS Code), modelo `claude-opus-5-5`, en todas las tareas de Conrado: S27, S28, F05, F06, S30, F10, C07, E05 y C06. El agente escribió specs, tests e implementación bajo el flujo spec → RED → GREEN. Conrado revisó cada etapa, hizo los commits y abrió los PR hacia `dev`, que revisó otro integrante. Desde el cierre de C06, con su autorización, el agente también hizo commits y push; los PR siguieron a cargo de Conrado. Sus commits no llevan trailer de coautoría del agente: la atribución queda registrada en este archivo y en las sesiones.

Los episodios 1 a 3 corresponden a fallas nuevas de GraphQL (28 y 30).

### 1. S28 — El límite de costo respondía 500 en lugar de 400 (falla 28)

- **Pedido:** implementar en verde S28 (costo máximo 5000 y paginación), con rechazo por HTTP 400 antes de ejecutar resolvers.
- **Respuesta:** un plugin de Apollo (`pluginLimiteDeCosto`) que, en `didResolveOperation`, lanza un `GraphQLError` con `TOO_MANY_REQUESTS` o `BAD_USER_INPUT` y `extensions.http.status: 400`.
- **Error:** tres tests de integración seguían recibiendo HTTP 500 con `INTERNAL_SERVER_ERROR`.
- **Detección:** los tests de S28 con Supertest. Al revisar la causa, se comprobó que dentro de Vitest se cargaban dos copias de `graphql`: el código propio usaba la versión ESM y Apollo la CommonJS. Con dos clases `GraphQLError` distintas, Apollo no reconocía el error del plugin y lo trataba como interno. En producción (`node --import tsx`) hay una sola copia y el problema no ocurre.
- **Corrección:** un alias en `vitest.config.mts` (`resolverComoEnProduccion`) que resuelve `graphql` a la misma copia que en producción, aplicado a todos los proyectos de Vitest. No se modificaron los tests.
- **Referencia:** `900de08` (rojo), `2d91879` (verde), PR #29 y #30.

### 2. S30 — La spec suponía que las lecturas traían el contacto (falla 30)

- **Pedido:** «Prepara la spec de s30» y luego su implementación: `Pedido.cliente` y `Mesa.pedidos` visibles solo para ADMIN, BARISTA y MOZO.
- **Respuesta:** una spec cuyo diseño daba por hecho que las lecturas de pedidos ya seleccionaban la columna `cliente`.
- **Error:** ninguna la seleccionaba (`obtener` de F05, `listarParaPersonal` y `cambiarEstadoAtomico` de F06 y el `RETURNING` de `crearPedido` de F04). Con ese diseño, el campo habría sido siempre `null`, también para el personal. Además, el test F04-CA-13 de Vladimir afirmaba que `Pedido` no tenía el campo `cliente`, lo que contradecía S30.
- **Detección:** al escribir los tests en rojo y revisar los servicios contra el diseño, antes de implementar.
- **Corrección:** primero, un commit de spec que agrega `cliente` a las cuatro lecturas. Para F04, un delta MODIFIED de `creacion-pedidos` y un ajuste mínimo del test, señalado para la revisión de Vladimir. En la implementación, `Pedido.cliente` tiene un resolver explícito envuelto en `soloPersonal`, porque el resolver por defecto de GraphQL entregaría el contacto a cualquiera.
- **Referencia:** `977d227` y `ba225e4` (spec), `4cae51d` (rojo), `3e1e4ec` (test de F04), `a82b734` (verde), PR #60. Sesión: [2026-12-07-conrado-s30-seguridad.md](docs/sesiones/2026-12-07-conrado-s30-seguridad.md).

### 3. F10 — Los loaders rompían la autorización por campo en los tests (falla 30)

- **Pedido:** implementar en verde F10 (DataLoader por petición) sin cambiar el comportamiento de S30.
- **Respuesta:** un módulo de loaders que cargaba los servicios con `import()` dinámico.
- **Error:** S30-CA-02 falló. Cuando una mesa pedía `pedidos` con argumentos distintos en la misma consulta, esas variantes volvían vacías.
- **Detección:** la regresión de S30 durante la corrida verde. Se verificó por separado la lógica de lotes y DataLoader, y ambas daban el resultado correcto. La causa era que `vi.mock` no intercepta de forma confiable los `import()` dinámicos concurrentes: la primera variante llegaba a la simulación y las demás cargaban el servicio real, que leía la base de test vacía.
- **Corrección:** imports estáticos y dos módulos: `loaders.ts`, puro, y `lecturas.ts`, que importa los servicios. El diseño se aclaró en un commit de spec propio. Los tests de S30 no se modificaron.
- **Referencia:** `6bdfa55` (rojo), `e2a17c4` (spec), `88c1652` (verde), PR #61. Sesión: [2026-12-08-conrado-f10-tdd.md](docs/sesiones/2026-12-08-conrado-f10-tdd.md).

### 4. F10 — SQL con una constante interpolada que el checker no detectaba

- **Pedido:** las lecturas agrupadas de mesas por pedido para F10.
- **Respuesta:** la primera versión de `mesas.service.ts` armaba el SQL con una constante interpolada al principio de la plantilla.
- **Error:** no era inyectable (la constante era fija), pero rompía la regla del proyecto de no interpolar en SQL. Pasaba `check:security` solo porque la regla SQLI-01 busca `${` después de una palabra SQL.
- **Detección:** revisión del diff antes del commit verde, sabiendo cómo funciona la regla SQLI-01.
- **Corrección:** las consultas se escribieron completas, como literales con parámetros.
- **Referencia:** `88c1652` (verde), PR #61.

### 5. F06 — Expectativa de nulabilidad mal derivada del diseño

- **Pedido:** tests e implementación de F06 (cola de pedidos y transiciones de estado).
- **Respuesta:** un diseño que decía que un error en `pedidos` deja `data.pedidos: null`, y un test con esa expectativa.
- **Error:** `pedidos` es `[Pedido!]!`, no anulable, como pide la consigna. El error se propaga y deja todo `data` en `null`.
- **Detección:** el test falló en la etapa verde con la implementación correcta.
- **Corrección:** según AGENTS.md, primero se corrigió la spec en un commit propio y después la expectativa del test. La implementación no cambió.
- **Referencia:** `4ad815d` (spec), `1cbccb8` (test), PR #59.

### 6. F05 — Barra invertida perdida en la validación del ID

- **Pedido:** implementar en verde el seguimiento público `pedido(id)`.
- **Respuesta:** una validación del ID con expresión regular.
- **Error:** se perdió una barra invertida (`\d` quedó como `d`), y la validación rechazaba IDs válidos.
- **Detección:** fallaron 5 tests de F05.
- **Corrección:** se corrigió la expresión en el código, sin tocar los tests.
- **Referencia:** `0484867` (verde), PR #58.

### 7. E05 — La spec del E2E suponía un contrato de E03 que no era el real

- **Pedido:** la spec del recorrido E2E de la barista, antes de que E03 estuviera integrado, y luego su implementación.
- **Respuesta:** un diseño con `webServer` de Playwright, la base de `.env.test` y la barista demo que crea `inicializarBase`.
- **Error:** E03 resolvió de otra forma, con un PostgreSQL descartable y un servidor propio por corrida (`iniciarEntornoE2E`), el encabezado `X-E2E-Fixtures-Token` y la cuenta `e2e_barista`, sin usuarios demo.
- **Detección:** la tarea 1.1 de E05, que exigía revisar el contrato real de E03 en `dev` antes de escribir el test.
- **Corrección:** un commit de spec propio que adopta el contrato de E03 (setup global, token solo en el cliente de preparación, credenciales sembradas) antes del commit del test.
- **Referencia:** `3b5823d` (spec), `2e8d21a` (test), PR #69.
