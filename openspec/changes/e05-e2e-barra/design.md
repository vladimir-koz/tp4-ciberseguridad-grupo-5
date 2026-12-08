# Diseño E05

## Context

- La barra (C07) vive en `src/public/barra.html` y `src/public/js/barra.js`: consulta `IdentidadActual`, pide la cola con `ColaBarra` cada 10 s con `setTimeout` encadenado y avanza pedidos con `CambiarEstadoPedido`. Sus unitarios usan un DOM simulado; falta el navegador real.
- La app arranca con `node --import tsx src/server.ts`, escucha en `PORT` (3000 por defecto) y, con `NODE_ENV=test`, usa la base de pruebas de `TEST_DATABASE_URL` (P04). El entrypoint siembra los datos del TP4 al iniciar (`inicializarBase`), incluida la barista de demostración.
- E03 (Vladimir) agrega `resetear` y `sembrar`, presentes solo con `NODE_ENV=test`. Al escribir esta spec E03 no está integrado: su contrato exacto (argumentos, datos sembrados, credenciales) se confirma en la tarea 1.1.
- El proyecto no tiene Playwright. E04 (Jano) también lo necesita.

La motivación está en [proposal.md](proposal.md) y el contrato en la [spec](specs/e2e-barra/spec.md).

## Goals / Non-Goals

**Goals**

- Un recorrido E2E corto, determinista y con la API real, que demuestre el flujo de la barista y el refresco de la cola.
- Configuración de Playwright compartida y reproducible en Windows y Linux.

**Non-Goals**

- Volver a probar en E2E las reglas que ya cubren unitarios, resolvers e integración (transiciones inválidas, roles, inyección): E05 recorre el camino feliz y verifica la ausencia de errores del navegador.
- El recorrido del cliente (E04) y otros navegadores además de Chromium.

## Decisions

### Configuración compartida (`playwright.config.ts`)

Propuesta, a acordar con Jano (E04); la incorpora quien se integre primero:

- `testDir: 'tests/e2e'`, `workers: 1` y `fullyParallel: false`: los tests comparten la base de test y la restauran antes de cada uno.
- Un solo proyecto con Chromium.
- `webServer`: `node --import tsx src/server.ts` con `NODE_ENV=test`, un `PORT` propio (por ejemplo 3100) y las variables de `.env.test` (cargadas con `process.loadEnvFile`), esperando `GET /api/salud`. `reuseExistingServer: false`, para no apuntar nunca a una app de desarrollo.
- `use.baseURL` en `http://127.0.0.1:<PORT>`; `trace: 'retain-on-failure'`.
- Script `"test:e2e": "playwright test"`. Vitest no toma `tests/e2e` porque sus proyectos listan carpetas explícitas.

### Datos del recorrido

- `beforeEach`: `resetear` y `sembrar` por `POST /graphql` con el `request` de Playwright (mismo origen, JSON). Se usan tal como los defina E03.
- El pedido pendiente se crea con la mutación pública `crearPedido` (F04), con un producto del catálogo sembrado y la mesa 4 (`mesaId` 104 del inventario de F04). Así el recorrido no depende de que el seed traiga pedidos.
- Las credenciales de la barista salen del seed. Si E03 no siembra usuarios, se usa la barista que crea `inicializarBase`; se confirma en 1.1 y se ajusta esta spec si hace falta.

### Reloj controlado

E05-CA-02 usa `page.clock.install()` antes de abrir la página y `page.clock.runFor(10_000)` para disparar el siguiente ciclo. Playwright reemplaza `setTimeout` en la página, así el test no espera 10 s reales y es determinista. E05-CA-01 no necesita reloj: cada acción refresca la cola apenas responde.

### Selectores y aserciones

Se ubican elementos por rol y texto visibles (`getByRole('button', { name: 'Empezar' })`, `getByLabel('Usuario')`) dentro de cada lista (`#lista-pendientes`, `#lista-en-preparacion`) y del ítem del pedido (`li.pedido[data-id="…"]`). El estado final se confirma también por la API con `pedido(id) { estado }`.

### Errores del navegador

Un fixture registra `console` de tipo `error`, `pageerror` y las respuestas de `/graphql` con estado ≥ 500; al terminar cada test se afirma que las tres listas están vacías y que ningún mensaje menciona `Content Security Policy`.

### Estrategia de pruebas

| CA | Archivo | Nivel |
|---|---|---|
| E05-CA-01, E05-CA-02, E05-CA-03 | `tests/e2e/barra.spec.ts` | E2E con Playwright, API real y base de test |

La funcionalidad ya existe (C07): si el recorrido pasa en el primer intento, se registra como regresión. El RED esperable es el de la infraestructura faltante (sin Playwright o sin E03), que se registra con su motivo real.

## Risks / Trade-offs

- [Contrato de E03 todavía no definido] → La tarea 1.1 lo confirma antes de escribir el test; si cambia algo de esta spec, se corrige en un commit propio.
- [Descarga del navegador en Windows y en CI] → `npx playwright install chromium` documentado en el README; el navegador queda fuera del repositorio.
- [Conflicto con E04 por la configuración] → Un solo `playwright.config.ts`; se acuerda quién lo crea y el otro lo reutiliza.
- [Siembra al arrancar el servidor (`inicializarBase`) y reset de E03 sobre la misma base] → Se usa solo la base de test verificada; el orden (arranque, luego reset y seed por test) lo valida 1.1.

## Migration Plan

Solo pruebas, configuración y una dependencia de desarrollo; no cambia la app ni los datos de producción.
