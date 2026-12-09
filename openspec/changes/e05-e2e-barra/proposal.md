# E05 — E2E de la barista

## Why

La consigna pide al menos dos recorridos E2E con la API real, con reset y seed antes de cada test: un cliente que arma y envía un pedido (E04) y la barista que lo ve en la cola y lo pasa a `LISTO` (E05). La barra (C07), la cola y las transiciones (F06), la sesión (F08) y la carga agrupada (F10) ya están integradas y probadas por separado; falta comprobarlas juntas en un navegador real, con la CSP y el JavaScript que recibe el usuario.

## What Changes

- Agregar `tests/e2e/barra.spec.ts` con Playwright: la barista inicia sesión en `/barra.html`, ve el pedido pendiente, lo pasa a `EN_PREPARACION` y luego a `LISTO`, y el pedido sale de la cola activa.
- Comprobar el refresco automático de la cola (un pedido creado después de cargar la pantalla aparece sin recargar) controlando el reloj del navegador, sin esperas reales de 10 segundos.
- Verificar que el recorrido no produce errores de consola ni violaciones de CSP.
- Ejecutar reset y seed de test (E03) antes de cada test, contra la API real que levanta el entorno descartable de E03 (`iniciarEntornoE2E`) con `NODE_ENV=test`.
- Compartir con E04 la configuración de Playwright (`playwright.config.ts`) y el script `npm run test:e2e`.

## Capabilities

### New Capabilities

- `e2e-barra`: recorrido de punta a punta de la barra con la API real, que demuestra el flujo de la barista hasta `LISTO`.

### Modified Capabilities

Ninguna. El recorrido usa los contratos existentes de `barra-pedidos`, `cola-pedidos`, `autenticacion-graphql` y `creacion-pedidos`.

## Impact

- Pruebas: `tests/e2e/barra.spec.ts`; `playwright.config.ts`, el setup global `tests/e2e/preparacion-global.ts`, los fixtures comunes `tests/e2e/fixtures.ts` y el script `test:e2e`, compartidos con E04 (los crea E05, que se integra primero).
- Dependencias: `@playwright/test@1.65.2` fijado como dependencia de desarrollo (candidato P05) y el navegador Chromium que instala Playwright, fuera del repositorio. A coordinar el lockfile con Vladimir.
- Datos: solo el PostgreSQL 16 descartable de cada corrida, mediante `resetear` y `sembrar` de E03, que existen únicamente con `NODE_ENV=test` y exigen el token de preparación del ejecutor.
- Sin cambios de producción esperados: si el recorrido pasa desde el primer momento, se registra como regresión.
- Dependencias de tareas: E03 (reset y seed de test) y C07 integrados.
