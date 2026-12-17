# C08 — Retiro de REST legado: implementación TDD

- **Integrante:** Vladimir
- **Agente:** Codex (extensión de VS Code, CLI `0.173.0-alpha.4.1`), modelo `gpt-6.2-sol`.
- **Fecha:** 10/12/2026, 14:55:36 a 15:20:20 (hora de Argentina; tramo `2026-12-10T17:55:36Z` a `2026-12-10T18:20:20Z`).
- **Tarea:** C08 — Retiro de REST legado
- **PR y commits:** #86, `290b8ee` (RED), `dc0329d` (GREEN), `b4a2981` (archivado).
- **Método de exportación:** script local en Python 3 que leyó el registro JSONL de Codex VS Code, seleccionó el tramo indicado y copió en orden los mensajes `response_item/message` de usuario y asistente. Se incluyeron 3 mensajes de usuario, 6 actualizaciones y 3 respuestas finales.
- **Limitaciones del método:** recorte de una sesión más extensa. Incluye los mensajes de conversación, con horarios UTC; excluye razonamiento interno, solicitudes y resultados de herramientas, aprobaciones automáticas y metadatos de entorno. Las referencias al sistema local pueden quedar incompletas por la depuración.
- **Omisiones por depuración:** Sustituciones por `[OMITIDO]`: ruta local del usuario (8). Los turnos de otras tareas se excluyeron por alcance. Se omitieron los identificadores y las rutas originales del registro local.

---

### Vladimir · 2026-12-10 17:55:36 UTC

SPEC C08 integrada.

Actualizá dev mediante fast-forward y creá la rama feat/retirar-rest.

Ejecutá exclusivamente la fase RED según la SPEC aprobada. Acreditá la equivalencia de los 57 casos originales del TP4, preservá las aserciones existentes y cubrí ambos criterios de aceptación.

Registrá fallos reales, regresiones aprobadas y resultados por criterio. Realizá el commit local mediante git ci-ia.

Entregá el diff completo y la evidencia de ejecución.

No modificar código productivo, no iniciar GREEN, no hacer push ni ampliar el alcance de C08.


### Codex · actualización · 2026-12-10 17:55:39 UTC

Voy a verificar la integración de la SPEC y crear `feat/retirar-rest` desde `dev`. En RED voy a conservar las pruebas originales y registrar qué aserciones ya tienen un equivalente y cuáles necesitan cobertura nueva.

### Codex · actualización · 2026-12-10 17:55:58 UTC

La SPEC está integrada en `dbbe801` por el PR #85. Voy a usar `openspec-apply-change` para la fase RED de `c08-retirar-rest`; `$openspec-apply-change` permite seleccionar otro cambio cuando corresponda. Las pruebas HTTP usarán la fábrica real y el banco P04.

### Codex · actualización · 2026-12-10 18:01:03 UTC

Las primeras corridas confirmaron el RED esperado: las rutas legadas siguen respondiendo y el checker todavía depende de las fuentes REST. Ya pasaron los seis recorridos de Chromium. Estoy cerrando el recuento con las variantes originales del TP4 incluidas en la batería final.

### Codex · respuesta final · 2026-12-10 18:02:48 UTC

El RED de C08 quedó en el commit local `290b8eea40b09fc3d1edc4416f96c52469ef5626`, sobre `feat/retirar-rest`. `dev` avanzó por fast-forward a `dbbe801`, que integra la SPEC mediante el PR #85. El árbol quedó limpio.

| Criterio | Regresiones aprobadas | Fallos RED |
|---|---:|---:|
| C08-CA-01 — Superficie HTTP | 2 | 28 |
| C08-CA-02 — Equivalencia y checker | 11 | 6 |

Los 28 fallos de CA-01 confirman que las rutas legadas siguen montadas. Los seis de CA-02 confirman que el checker aún depende de las fuentes REST y no detecta los cambios probados en la superficie GraphQL. La evidencia vincula los **57 casos originales del TP4** con sus comprobaciones de negocio y seguridad. Las pruebas anteriores y el código productivo quedaron intactos.

La suite general obtuvo **727/761** y seguridad **428/462**, con los mismos 34 fallos esperados y todas las pruebas anteriores aprobadas. También pasaron Chromium **6/6**, TypeScript, el checker base **37/37**, OpenSpec estricto **24/24** y `git diff --check`.

[Diff completo]([OMITIDO]/C08-RED.diff) · [Resultados y comandos]([OMITIDO]/tp4-ciberseguridad-grupo-5/openspec/changes/c08-retirar-rest/tasks.md) · [Equivalencia de los 57 casos]([OMITIDO]/tp4-ciberseguridad-grupo-5/openspec/changes/c08-retirar-rest/evidencia-equivalencia.md)

### Vladimir · 2026-12-10 18:06:24 UTC

RED de C08 revisado y aprobado en 290b8ee.

Continuá exclusivamente con GREEN en feat/retirar-rest, siguiendo la SPEC aprobada mediante PR #85.

Retirá REST legado, migrá las dependencias REST de las pruebas existentes y adaptá el checker. Conservá las aserciones originales aplicables, las 32 defensas y los 37 controles críticos.

No modifiques las expectativas de los 47 casos nuevos del RED. Las adaptaciones de pruebas anteriores deben limitarse a la migración prevista en la SPEC y quedar documentadas.

Ejecutá todas las validaciones previstas y realizá el commit GREEN mediante git ci-ia.

Entregá el diff completo, resultados y matriz de equivalencia definitiva para revisión.

No archivar todavía, no hacer push, no modificar el SDL ni incorporar correcciones ajenas a C08.


### Codex · actualización · 2026-12-10 18:06:27 UTC

Voy a retomar desde `290b8ee` con `openspec-apply-change`. Primero voy a retirar las rutas y adaptar el checker. Después voy a migrar las dependencias REST de las suites y verificar que los 47 casos RED sigan intactos.

### Codex · actualización · 2026-12-10 18:10:35 UTC

La aplicación ya expone solo GraphQL, salud e imágenes. El checker actualizado volvió a marcar 37/37 controles críticos. Estoy verificando que las pruebas migradas sigan comprobando sus efectos originales, especialmente la revocación de sesión y el rechazo de tokens anteriores.

### Codex · respuesta final · 2026-12-10 18:13:26 UTC

GREEN de C08 quedó en el commit local `dc0329d56f878f894acbc1105882c79cc19c671e`, en `feat/retirar-rest`. El árbol quedó limpio y OpenSpec sigue activo para revisión.

Se retiraron las rutas REST legadas, el diagnóstico, el token legado y el alias de subida. Se conservaron `POST /graphql`, salud, imágenes y los recursos estáticos. Los **47 casos RED** quedaron intactos, al igual que el SDL y Codegen. La matriz documenta el destino de los **57 casos originales del TP4** y las adaptaciones de las suites.

| Verificación | Resultado |
|---|---:|
| C08-CA-01 · Superficie HTTP | 30/30 |
| C08-CA-02 · Equivalencia y checker | 17/17 |
| Suite general | 706/706 |
| Suite de seguridad | 448/448 |
| Checker crítico | 37/37 |
| Chromium | 6/6 |
| Smoke Docker aislado | 1/1 |
| OpenSpec estricto | 24/24 |

También pasaron TypeScript y `git diff --check`. El checker conserva dos recomendaciones preexistentes. El recuento de pruebas cambió al consolidar equivalentes y ampliar su descubrimiento en la suite de seguridad.

[Diff GREEN completo]([OMITIDO]/C08-GREEN.diff) · [Matriz definitiva]([OMITIDO]/tp4-ciberseguridad-grupo-5/openspec/changes/c08-retirar-rest/evidencia-equivalencia.md) · [Evidencia de ejecución]([OMITIDO]/tp4-ciberseguridad-grupo-5/openspec/changes/c08-retirar-rest/tasks.md)

### Vladimir · 2026-12-10 18:19:44 UTC

GREEN de C08 revisado y aprobado en dc0329d.

Completá el archivado OpenSpec según la SPEC aprobada, actualizá los propósitos transitorios previstos y realizá el commit local mediante git ci-ia.

Validá OpenSpec estricto y git diff --check. Confirmá que el archivado no modifica código productivo ni pruebas.

Actualizá el informe de seguimiento. No hagas push ni PR.


### Codex · actualización · 2026-12-10 18:19:47 UTC

Voy a archivar C08 con OpenSpec, actualizar los dos propósitos previstos y comprobar que el commit contenga solo documentación.

### Codex · respuesta final · 2026-12-10 18:20:20 UTC

C08 quedó archivado en el commit local `b4a29817bc2764326e8ebbc89ca037670ef71535`. Consolidé los requisitos aprobados y actualicé los propósitos de `endpoint-graphql` y `limite-intentos-login`.

Pasaron **OpenSpec estricto 23/23** y `git diff --check`. La comparación con GREEN `dc0329d` confirmó que el commit solo modifica OpenSpec. El árbol quedó limpio y todo quedó local, sin push ni PR.

[Archivo de C08]([OMITIDO]/tp4-ciberseguridad-grupo-5/openspec/changes/archive/2026-12-10-c08-retirar-rest/tasks.md) · [Informe actualizado]([OMITIDO]/INFORME-F09-C05-E04.md)
