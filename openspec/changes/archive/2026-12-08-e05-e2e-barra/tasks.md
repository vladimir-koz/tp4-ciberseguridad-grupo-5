# Tareas E05

Las casillas corresponden a la implementación posterior a la revisión de la spec y a la integración de E03 (integrado en `dev` con `iniciarEntornoE2E`). Cada caso automatizado lleva el identificador literal del CA en el nombre del test. Si el recorrido pasa desde el primer intento (la barra ya existe), registrarlo como regresión con su resultado real.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Playwright | Nivel |
|---|---|---|
| E05-CA-01 | `E05-CA-01 la barista lleva un pedido pendiente hasta LISTO` | E2E |
| E05-CA-02 | `E05-CA-02 un pedido nuevo aparece en el siguiente ciclo sin recargar` | E2E |
| E05-CA-03 | Verificado en ambos casos mediante el fixture de errores del navegador | E2E |

## 1. Preparación y pruebas

- [x] 1.1 Confirmar sobre `dev` actualizado que E03 está integrado y revisar el contrato de `resetear` y `sembrar` (argumentos, datos y credenciales sembradas). Acordar con Jano (E04) quién incorpora `playwright.config.ts` y `test:e2e`. Si algo difiere del diseño, corregir esta spec en un commit propio. Resultado: E03 entrega su propio entorno descartable y token de preparación, sin usuarios demo; el diseño pasa de `webServer` a un setup global con `iniciarEntornoE2E()` y a las cuentas `e2e_*`. E04 depende de C03 y C04, así que E05 incorpora la configuración común.
- [x] 1.2 Si todavía no existe: agregar `@playwright/test@1.65.2` fijado, `playwright.config.ts`, `tests/e2e/preparacion-global.ts`, `tests/e2e/fixtures.ts`, el script `test:e2e` y las salidas de Playwright en `.gitignore`, coordinando el lockfile; instalar Chromium con `npx playwright install chromium`. Verificar con `npx playwright --version`. Resultado: `Version 1.65.2`.
- [x] 1.3 Escribir `tests/e2e/barra.spec.ts` con E05-CA-01 y E05-CA-02, usando los fixtures automáticos de reset y seed y de errores del navegador (E05-CA-03). Ejecutar `npm run test:e2e` y registrar el resultado real (rojo por infraestructura faltante o regresión si pasa). Resultado: regresión, 2/2 en verde desde el primer intento (commit `2e8d21a`). Control: con el intervalo de la barra en 20 s y un `console.error` agregado a propósito, fallan ambos casos; el código se restauró.

## 2. Implementación en verde

- [x] 2.1 Si el recorrido revela un defecto, corregirlo en el código de la barra o de la API sin modificar el test, con su commit verde. Verificar con `npm run test:e2e`. Resultado: no hizo falta, el recorrido no reveló defectos.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `npm run test:e2e`, `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`, y registrar los resultados reales. Resultado: `test:e2e` 2/2 en tres corridas (~15 s, sin clústeres temporales remanentes); `typecheck` limpio; `npm test` 455/459 con las 4 fallas conocidas de Windows (F01-CA-04, F01-CA-09, F04-CA-08, F04-CA-12), iguales en `dev`; `test:seguridad` 258/258; `check:security` 41/41.
- [x] 3.2 Ejecutar `openspec validate e05-e2e-barra --strict` y `git diff --check`. Documentar en el README cómo instalar el navegador y correr `npm run test:e2e`. Resultado: válido y sin diferencias de espacios; sección «Recorridos E2E con Playwright (E05)» en el README.

## Workflow follow-up

- PR de spec hacia `dev`, revisado por otro integrante.
- PR de implementación hacia `dev` con el resultado del recorrido y la evidencia (traza de Playwright si falla). Archivar con `openspec archive e05-e2e-barra`.
- E06 incluye `npm run test:e2e` en la validación final.
