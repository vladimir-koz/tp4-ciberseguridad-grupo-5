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

Con estas tres se cubren las categorías mínimas. Quedan propuestas, como
sesiones adicionales que respaldarían episodios de
[`USO-DE-IA.md`](../../USO-DE-IA.md):

| Categoría | Tarea propuesta | Responsable de la exportación | Estado |
|---|---|---|---|
| Especificación | Spec de F09 o de C08 (`spec/f09`, PR #77; `spec/c08`, PR #85) | Vladimir | **PENDIENTE** |
| Implementación TDD | F02, RED/GREEN y corrección del PR #45 (`80ed24d`, `8ede182`, `60486b1`) | Jano y Vladimir | **PENDIENTE** |
| Seguridad | S26, S31 o S32 (episodios 3 a 5 de [`USO-DE-IA.md`](../../USO-DE-IA.md)) | Vladimir | **PENDIENTE** |

Las sesiones de Conrado respaldan los episodios 7 a 9 de `USO-DE-IA.md`; las
propuestas, los episodios 1 a 5. Si el responsable tiene la sesión de otra
tarea de la misma categoría, se puede usar en su lugar actualizando esta tabla.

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
