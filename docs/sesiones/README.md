# Sesiones de trabajo exportadas

La consigna pide al menos tres sesiones reales exportadas: una de
especificación, una de implementación con TDD y una de seguridad. Esta carpeta
las reúne y las vincula con la tarea, el PR y los commits que produjeron.

## Estado

| Categoría | Tarea propuesta | Responsable de la exportación | Archivo | Estado |
|---|---|---|---|---|
| Especificación | Spec de F09 o de C08 (`spec/f09`, PR #77; `spec/c08`, PR #85) | Vladimir | — | **PENDIENTE** |
| Implementación TDD | F02, RED/GREEN y corrección del PR #45 (`80ed24d`, `8ede182`, `60486b1`) | Jano y Vladimir | — | **PENDIENTE** |
| Seguridad | S26, S31 o S32 (episodios 3 a 5 de [`USO-DE-IA.md`](../../USO-DE-IA.md)) | Vladimir | — | **PENDIENTE** |

Las tareas propuestas coinciden con los episodios documentados en
`USO-DE-IA.md`, para que la bitácora y la sesión se respalden entre sí. Si el
responsable tiene la sesión de otra tarea de la misma categoría, se puede usar
en su lugar actualizando esta tabla.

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
