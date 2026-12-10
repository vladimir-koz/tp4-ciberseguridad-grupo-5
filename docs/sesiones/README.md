# Sesiones de IA

Transcripciones reales y depuradas de sesiones de trabajo con agentes de IA. Hay una sesión de spec, una de TDD y una de seguridad. Cada archivo indica integrante, tarea, fecha, herramienta y los commits y PR que produjo.

| Archivo | Integrante | Tarea | Tipo | Herramienta |
|---|---|---|---|---|
| [2026-12-09-conrado-c06-spec.md](2026-12-09-conrado-c06-spec.md) | Conrado Lanusse | C06 — Seguimiento del pedido en el sitio | Spec | Claude Code (`claude-opus-5-5`) |
| [2026-12-08-conrado-f10-tdd.md](2026-12-08-conrado-f10-tdd.md) | Conrado Lanusse | F10 — DataLoader y N+1 | TDD | Claude Code (`claude-opus-5-5`) |
| [2026-12-07-conrado-s30-seguridad.md](2026-12-07-conrado-s30-seguridad.md) | Conrado Lanusse | S30 — Autorización por campo | Seguridad | Claude Code (`claude-opus-5-5`) |

## Cómo se obtuvieron las sesiones de Conrado

Las tres son tramos de una misma sesión larga de Claude Code (extensión de VS Code), en la que se trabajaron S27, S28, F05, F06, S30, F10, C07, E05 y C06. La transcripción original (JSONL local de Claude Code) se recortó por horario a la tarea de cada archivo y se convirtió a Markdown con un script descartable. Los horarios de los encabezados de turno están en UTC.

La depuración conserva y omite lo siguiente:

- **Se conserva:** los mensajes de Conrado, las respuestas visibles del agente, cada uso de herramienta (comando con su descripción, o archivo leído o escrito) y las primeras 25 líneas de cada resultado de comando.
- **Se omite:**
  - el razonamiento interno del agente, que no se muestra en la interfaz;
  - los recordatorios automáticos del sistema y las notas del IDE sobre archivos abiertos;
  - el contenido de los archivos leídos o escritos, que está en los commits indicados;
  - las líneas de resultado que superan el límite, marcadas con `[… N líneas omitidas]`;
  - los resultados que muestran el material interno de planificación del grupo, que no se versiona.
- **Se reemplaza:** correos (`[correo]`), el usuario del sistema en rutas (`<usuario>`), el identificador de la sesión, contraseñas y secretos asignados en variables (`[oculto]`) y tokens hexadecimales de 64 caracteres (`[token]`).

Los commits de Conrado no llevan trailer de coautoría del agente; la atribución de IA de esas tareas queda registrada aquí y en [USO-DE-IA.md](../../USO-DE-IA.md).
