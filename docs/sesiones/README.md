# Sesiones de trabajo exportadas

La consigna pide al menos tres sesiones reales exportadas: una de
especificación, una de implementación con TDD y una de seguridad. Esta carpeta
las reúne y las vincula con la tarea, el PR y los commits que produjeron.

## Estado

| Categoría | Tarea | Integrante y agente | Archivo | Estado |
|---|---|---|---|---|
| Especificación | C06, seguimiento del pedido en el sitio (PR #82, `0611bdb`) | Conrado, Claude Code | [2026-12-09-c06-especificacion.md](2026-12-09-c06-especificacion.md) | Exportada |
| Implementación TDD | F10, DataLoader y N+1 (PR #61, rojo `6bdfa55`, verde `88c1652`) | Conrado, Claude Code | [2026-12-08-f10-implementacion-tdd.md](2026-12-08-f10-implementacion-tdd.md) | Exportada |
| Seguridad | S30, autorización por campo (PR #36 y #60, rojo `4cae51d`, verde `a82b734`) | Conrado, Claude Code | [2026-12-07-s30-seguridad.md](2026-12-07-s30-seguridad.md) | Exportada |
| Especificación | C08, retiro de REST legado (PR #85, `b2f848b`) | Vladimir, Codex | [2026-12-10-c08-especificacion.md](2026-12-10-c08-especificacion.md) | Exportada |
| Implementación TDD | C08, retiro de REST legado (PR #86, RED `290b8ee`, GREEN `dc0329d`, archivado `b4a2981`) | Vladimir, Codex | [2026-12-10-c08-implementacion-tdd.md](2026-12-10-c08-implementacion-tdd.md) | Exportada |
| Seguridad | S26, alias y límite de intentos (PR #51, RED `7c7f8c7`, GREEN `c10215b`, archivado `5d65dbb`) | Vladimir, Codex | [2026-12-08-s26-seguridad.md](2026-12-08-s26-seguridad.md) | Exportada |

Las exportaciones de Vladimir contienen tramos de conversaciones originales guardadas por Codex en VS Code. Cada archivo indica qué mensajes incluye y qué datos se depuraron. S26 respalda el episodio 3 de [`USO-DE-IA.md`](../../USO-DE-IA.md#episodio-3-s26-alias-y-límite-de-intentos-falla-26); los dos tramos de C08 documentan su SPEC revisada y la secuencia RED, GREEN y archivo.

| Categoría | Tarea propuesta | Responsable de la exportación | Estado |
|---|---|---|---|
| Implementación TDD adicional | F02, RED/GREEN y corrección del PR #45 (`80ed24d`, `8ede182`, `60486b1`) | Jano y Vladimir | **PENDIENTE** |

Las sesiones de Conrado respaldan los episodios 7 a 9 de [`USO-DE-IA.md`](../../USO-DE-IA.md).

## Qué tiene que incluir cada archivo

Nombre: `AAAA-MM-DD-<tarea>-<categoria>.md`, por ejemplo
`2026-12-08-f02-implementacion-tdd.md`. Cada archivo empieza con este
encabezado:

```markdown
# <Tarea>: <categoría>

- **Integrante:** <nombre>
- **Agente:** <herramienta y modelo>
- **Fecha:** <dd/mm/aaaa>
- **Tarea:** <ID y nombre>
- **PR y commits:** <#PR>, <SHA>
- **Método de exportación:** <comando o función usada>
- **Limitaciones del método:** <por ejemplo, no incluye las salidas de las herramientas>
- **Omisiones por depuración:** <qué se quitó y por qué>
```

Debajo va la exportación real, sin reescribirla. Tiene que mostrar el pedido,
las respuestas y las etapas relevantes (spec, RED, GREEN o revisión, según la
categoría). Un resumen redactado después no sirve como sesión.

## Depuración antes de subir

Antes de hacer commit, revisar y reemplazar por `[OMITIDO]`:

- contraseñas, tokens, cookies (`sid`), valores de `SESSION_SECRET` y URLs de
  base de datos con credenciales;
- contenido de `.env` o `.env.test`;
- rutas personales del sistema que no aporten (por ejemplo,
  `C:\Users\<nombre>\...`);
- datos personales que no sean del proyecto (mails, teléfonos).

Registrar cada omisión en el encabezado. No subir exportaciones crudas.
