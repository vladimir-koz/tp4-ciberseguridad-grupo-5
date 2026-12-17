# C08 — Retiro de REST legado: especificación

- **Integrante:** Vladimir
- **Agente:** Codex (extensión de VS Code, CLI `0.173.0-alpha.4.1`), modelo `gpt-6.2-sol`.
- **Fecha:** 10/12/2026, 14:43:41 a 14:53:18 (hora de Argentina; tramo `2026-12-10T17:43:41Z` a `2026-12-10T17:53:18Z`).
- **Tarea:** C08 — Retiro de REST legado
- **PR y commits:** #85, `b2f848b` (SPEC revisada).
- **Método de exportación:** script local en Python 3 que leyó el registro JSONL de Codex VS Code, seleccionó el tramo indicado y copió en orden los mensajes `response_item/message` de usuario y asistente. Se incluyeron 3 mensajes de usuario, 3 actualizaciones y 2 respuestas finales.
- **Limitaciones del método:** recorte de una sesión más extensa. Incluye los mensajes de conversación, con horarios UTC; excluye razonamiento interno, solicitudes y resultados de herramientas, aprobaciones automáticas y metadatos de entorno. Las referencias al sistema local pueden quedar incompletas por la depuración.
- **Omisiones por depuración:** Sustituciones por `[OMITIDO]`: ruta local del usuario (2). Los turnos de otras tareas se excluyeron por alcance. Se omitieron los identificadores y las rutas originales del registro local.

---

### Vladimir · 2026-12-10 17:43:41 UTC

Descartamos la SPEC local de conformidad por exceso de alcance. Conservar su rama sin publicar ni integrar.

Continuar exclusivamente con C08 según el plan original y la consigna.

Preparar la SPEC de C08 desde dev actualizado: retiro de REST legado, conservación de salud e imágenes, migración de las pruebas originales y adaptación del checker de seguridad.

Preservar las funcionalidades, contratos y protecciones ya integradas. No incorporar las correcciones de conformidad en esta tarea.

Mantener el flujo SDD/TDD habitual. Entregar commit local de SPEC y diff para revisión. Sin push, PR ni implementación todavía.


### Codex · actualización · 2026-12-10 17:43:45 UTC

Voy a conservar `spec/conformidad` y preparar C08 en una rama nueva desde `dev`. Voy a usar `openspec-propose` para definir el retiro de REST, las excepciones y la migración de pruebas y del checker.

### Vladimir · 2026-12-10 17:46:07 UTC

acabo de eliminar la rama conformidad, porque no nos sirve, pero sigamos con c08 como el plan indica


### Codex · actualización · 2026-12-10 17:46:10 UTC

Sigo únicamente en `spec/c08`, desde `dev`. El trabajo de C08 no depende de la rama de conformidad. La revisión confirmó que varias suites GraphQL todavía usan REST para preparar datos o sesiones, así que la SPEC explicita cómo preservar esas comprobaciones al retirar las rutas.

### Codex · respuesta final · 2026-12-10 17:49:21 UTC

La SPEC de C08 quedó en `spec/c08`, desde `dev` `fb9c965`, en el commit local `ede81ea01157067c1126da05b0d1ed9bf52eb45a`. El árbol quedó limpio.

La propuesta delimita el retiro de las rutas REST de negocio, diagnóstico, token legado y alias de subida. Conserva salud, la subida protegida de imágenes y los contratos GraphQL vigentes. También traza los **57 casos originales del TP4** y define cómo adaptar el checker sin rebajar sus **37 controles críticos**.

**Validación:** OpenSpec estricto **24/24**, simulación de archivado aprobada en una copia temporal y `git diff --check` limpio. El commit contiene únicamente la SPEC de C08. Todo quedó local para revisión, antes de RED.

[Diff completo]([OMITIDO]/C08-SPEC.diff) · [Trazabilidad]([OMITIDO]/tp4-ciberseguridad-grupo-5/openspec/changes/c08-retirar-rest/trazabilidad.md)

### Vladimir · 2026-12-10 17:52:59 UTC

Eliminá la última cláusula AND de C03-CA-06 en el delta envio-pedido-web, porque contradice el retiro REST de C08. Completá mediante amend del commit local, validá OpenSpec y git diff --check. No hagas otros cambios.


### Codex · actualización · 2026-12-10 17:53:02 UTC

Voy a quitar únicamente la última cláusula AND de C03-CA-06, validar el delta y registrar la corrección con amend.

### Codex · respuesta final · 2026-12-10 17:53:18 UTC

Eliminé únicamente la última cláusula AND de C03-CA-06. El amend quedó en `b2f848bc6f064facde860c26843813f422aede5c`, con la atribución conservada y el árbol limpio.

Pasaron OpenSpec estricto **24/24** y `git diff --check`.
