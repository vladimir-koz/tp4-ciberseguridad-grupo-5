# Diseño E05

## Context

- La barra (C07) vive en `src/public/barra.html` y `src/public/js/barra.js`: consulta `IdentidadActual`, pide la cola con `ColaBarra` cada 10 s con `setTimeout` encadenado y avanza pedidos con `CambiarEstadoPedido`. Sus unitarios usan un DOM simulado; falta el navegador real.
- E03 (Vladimir) está integrado. Entrega `iniciarEntornoE2E()` en `tests/fixtures/entorno-e2e.ts`: crea un PostgreSQL 16 descartable con `tests/db/preparar.sql`, lanza `node --import tsx src/server.ts` con `NODE_ENV=test`, un token de preparación propio y escucha en un puerto efímero de `127.0.0.1`. Devuelve `{ baseURL, tokenFixtures, cerrar }` después de comprobar `GET /api/salud`. En ese perfil el servidor omite `inicializarBase`, por lo que no hay usuarios demo.
- `resetear` y `sembrar` no llevan argumentos y exigen el encabezado `X-E2E-Fixtures-Token`. El seed carga los 20 productos TP4 y las cuentas `e2e_cliente` / `cliente-e03-solo-test` y `e2e_barista` / `barista-e03-solo-test` (nombre «Barista E2E»); pedidos, ítems y comentarios quedan vacíos. Cada preparación confirmada revoca las sesiones.
- El proyecto no tenía Playwright. E04 (Jano) depende de C03 y C04, todavía no integrados, así que E05 incorpora la configuración común.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/e2e-barra/spec.md).

## Goals / Non-Goals

**Goals**

- Un recorrido E2E corto, determinista y con la API real, que demuestre el flujo de la barista y el refresco de la cola.
- Configuración de Playwright compartida y reproducible en Windows y Linux, que consuma el contrato de E03 sin duplicarlo.

**Non-Goals**

- Volver a probar en E2E las reglas que ya cubren unitarios, resolvers e integración (transiciones inválidas, roles, inyección): E05 recorre el camino feliz y verifica la ausencia de errores del navegador.
- El recorrido del cliente (E04) y otros navegadores además de Chromium.

## Decisions

### Configuración compartida (`playwright.config.ts`)

- `testDir: 'tests/e2e'`, `testMatch: '**/*.spec.ts'`, `workers: 1`, `fullyParallel: false`, `retries: 0` y `forbidOnly: true`: los casos comparten la instancia y la base de la corrida y las restauran antes de cada uno.
- Un solo proyecto con Chromium; `trace: 'retain-on-failure'`.
- Sin `webServer`: `globalSetup: './tests/e2e/preparacion-global.ts'` llama una vez por corrida a `iniciarEntornoE2E()`, publica `baseURL` y el token en variables de entorno del ejecutor (`ORIGEN_E2E_BASE_URL`, `ORIGEN_E2E_TOKEN`), que Playwright hereda a los workers, y devuelve `cerrar()` como teardown común. Así nunca se apunta a una app de desarrollo ni a la base de la terminal.
- Script `"test:e2e": "playwright test"`. Vitest no toma `tests/e2e` porque sus proyectos listan carpetas explícitas y archivos `.test.ts`. `test-results/` y `playwright-report/` quedan en `.gitignore`.

### Fixtures comunes (`tests/e2e/fixtures.ts`)

- `baseURL` se sobrescribe con la dirección publicada por el setup global.
- `preparacion` (automático): crea un `APIRequestContext` propio con `X-E2E-Fixtures-Token`, ejecuta `mutation PrepararReset { resetear }` y `mutation PrepararSeed { sembrar }`, comprueba HTTP 200, ausencia de `errors` y `true` en cada uno, y lo descarta. El token no llega a la página ni al cliente público.
- `api`: cliente de la API pública sin token, para crear pedidos y consultar el seguimiento.
- `errores` (automático): registra `console` de tipo `error`, `pageerror`, mensajes que mencionan `Content Security Policy` y respuestas de `/graphql` con estado ≥ 500; al terminar cada caso afirma que las cuatro listas están vacías (E05-CA-03).
- Playwright cierra el contexto del navegador al terminar cada caso, antes de preparar el siguiente, así el polling de la barra no se cruza con el reset.

### Datos del recorrido

- El pedido pendiente se crea con la mutación pública `crearPedido` (F04): dos «Espresso Mediano Colombia» y un «Muffin de chocolate», identificados por nombre en `productos`, para la mesa 4 (`mesaId` 104 del inventario de F04). El recorrido no depende de que el seed traiga pedidos.
- La barista inicia sesión con `e2e_barista` / `barista-e03-solo-test` desde el formulario de la barra.

### Reloj controlado

E05-CA-02 usa `page.clock.install()` antes de abrir la página y `page.clock.pauseAt()` con el formulario de acceso visible, antes del login: desde ahí el temporizador de la cola solo avanza con el test. Después de crear el pedido, `runFor(9_000)` comprueba que todavía no aparece y `runFor(1_000)` dispara el ciclo de 10 s. E05-CA-01 no necesita reloj: cada acción refresca la cola apenas responde.

### Selectores y aserciones

Se ubican elementos por rol y texto visibles (`getByRole('button', { name: 'Empezar' })`, `getByLabel('Usuario')`) dentro de cada lista (`#lista-pendientes`, `#lista-en-preparacion`) y del ítem del pedido (`li.pedido[data-id="…"]`). El estado final se confirma también por la API con `pedido(id) { estado }`.

### Estrategia de pruebas

| CA | Archivo | Nivel |
|---|---|---|
| E05-CA-01, E05-CA-02, E05-CA-03 | `tests/e2e/barra.spec.ts` (con `tests/e2e/fixtures.ts`) | E2E con Playwright, API real y base E03 descartable |

La funcionalidad ya existe (C07): si el recorrido pasa en el primer intento, se registra como regresión, y se comprueba que el test detecta defectos introducidos a propósito y revertidos (intervalo de la cola, error de consola).

## Risks / Trade-offs

- [Descarga del navegador en Windows y en CI] → `npx playwright install chromium` documentado en el README; el navegador queda fuera del repositorio.
- [Requisitos de E03] → La corrida necesita los binarios de PostgreSQL 16 en el `PATH` (`pg_config`), como el proyecto Vitest `e03`. Sin ellos el setup global falla antes de abrir el navegador, con el mensaje de E03.
- [Conflicto con E04 por la configuración] → Un solo `playwright.config.ts` y los mismos fixtures; E04 agrega su `*.spec.ts` y reutiliza `preparacion` y `errores`.
- [Un fallo reinicia el worker] → El entorno es único por corrida (setup global), así un worker nuevo reutiliza la misma instancia y vuelve a preparar los datos.

## Migration Plan

Solo pruebas, configuración y una dependencia de desarrollo; no cambia la app ni los datos de producción.
