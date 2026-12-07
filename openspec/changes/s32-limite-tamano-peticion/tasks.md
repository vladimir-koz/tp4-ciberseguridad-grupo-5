# Tareas S32

Ejecutar la fase RED completa sobre la implementación existente antes de tocar el parser. Registrar por criterio el SHA, el comando y el resultado inicial. Registrar como regresiones los casos que ya pasen. Mantener las expectativas de F01, S27, S28 y S29.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| S32-CA-01 | `S32-CA-01 admite 102399 y 102400 bytes y rechaza 102401 antes de Apollo` | HTTP con Supertest |
| S32-CA-02 | `S32-CA-02 conserva los límites y controles de la carga REST` | HTTP con Supertest y P04 |
| S32-CA-03 | `S32-CA-03 cuenta bytes UTF-8 en el cuerpo JSON` | HTTP con Supertest |
| S32-CA-04 | `S32-CA-04 conserva la precedencia de los controles de transporte` | HTTP con Supertest |

## 1. RED

- [ ] 1.1 Agregar `tests/integration/s32-tamano-peticion.test.ts` usando la fábrica real, P04 y Supertest. Cubrir S32-CA-01 con los tres cuerpos y S32-CA-03 con longitudes de cadena iguales y los bordes multibyte. Verificar los tamaños del JSON serializado con `Buffer.byteLength`. Para las aceptadas afirmar HTTP 200, los datos y una llamada a Apollo. Para las excedidas afirmar el HTTP 413 exacto y cero llamadas a Apollo. Restaurar el espía y cerrar la fábrica. Ejecutar los casos con 1 MiB aún configurado y registrar sus resultados reales.
- [ ] 1.2 Agregar S32-CA-04 con solicitudes excedidas que aíslen método, origen y tipo de medio, y arreglos JSON a ambos lados del límite. Afirmar la precedencia y los cuerpos públicos vigentes, con cero invocaciones de Apollo. Ejecutar contra la base y registrar qué casos pasan como regresión.
- [ ] 1.3 Agregar S32-CA-02 en la misma suite con el endpoint REST vigente, la sesión y el token de P04 y un directorio temporal. Cubrir 512 KiB decodificados exactos, un byte más, el límite del parser general y los rechazos por rol y CSRF. Afirmar que los mensajes 413 de REST se conservan y solo el caso admitido escribe un archivo. Ejecutar y registrar el resultado inicial.
- [ ] 1.4 Ejecutar toda la suite de S32 sobre la misma base y guardar la evidencia por CA. El exceso de 102401 bytes en un objeto válido es el caso esperado de RED real. Mantener las expectativas aprobadas y completar esta fase antes de editar el código de aplicación.

## 2. GREEN

- [ ] 2.1 Cambiar únicamente el límite de `express.json` en `src/graphql/http.ts` a 102400 bytes. Reutilizar `manejarErrorJson` y mantener el orden de la frontera. Ejecutar la suite S32 completa y comprobar los cuatro CA con las expectativas registradas en RED.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar S32 en los proyectos `http` y `seguridad` y conservar las regresiones de F01/S27/S28/S29 y TP4. Ejecutar `npm run test:smoke:docker` sobre el proyecto aislado para incluir F01-CA-06.
- [ ] 3.2 Ejecutar `openspec validate s32-limite-tamano-peticion --strict` y `git diff --check`. Verificar el diff de implementación contra la evidencia RED. Preservar los tests de F01 y los parsers, rutas y controles de REST. Registrar los resultados reales.

## Workflow follow-up

- Vincular la evidencia a la reflexión de la falla 32 en D05. La regresión REST puede reutilizarse en C05-CA-02 cuando se integre su recorrido de cliente.
