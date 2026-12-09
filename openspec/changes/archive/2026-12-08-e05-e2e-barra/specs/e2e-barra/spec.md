# E05 — E2E de la barra

## Purpose

Demostrar en un navegador real, con la API y la base de test, que la barista puede ver la cola y llevar un pedido hasta `LISTO` desde la pantalla de la barra.

## ADDED Requirements

### Requirement: Datos de test repetibles antes de cada recorrido

Cada test E2E de la barra SHALL comenzar con la base de test restaurada mediante `resetear` y `sembrar` de E03, ejecutados con el token de preparación del ejecutor contra la API real que levanta el entorno descartable de E03 con `NODE_ENV=test`. Los datos propios del recorrido (por ejemplo, el pedido pendiente) SHALL crearse por la API pública después del seed.

#### Scenario: E05-CA-01 — Barista lleva un pedido pendiente hasta LISTO

- **GIVEN** (Dado) la base de test restaurada con reset y seed, la barista sembrada por E03 (`e2e_barista`) y un pedido `PENDIENTE` de la mesa 4 creado con `crearPedido` por la API.
- **WHEN** (Cuando) la barista abre `/barra.html`, inicia sesión, usa «Empezar» sobre ese pedido y luego «Listo».
- **THEN** (Entonces) el pedido aparece primero en «Pendientes» con «Mesa 4» y sus ítems, después en «En preparación», y finalmente sale de la cola activa; el seguimiento `pedido(id)` por la API devuelve `estado: LISTO`.

### Requirement: Refresco automático de la cola

La barra SHALL mostrar sin recargar la página un pedido creado después de cargarla, en el siguiente ciclo de 10 segundos.

#### Scenario: E05-CA-02 — Pedido nuevo visible en el siguiente ciclo

- **GIVEN** (Dado) la barista con la barra abierta, la cola vacía y el reloj del navegador controlado por el test.
- **WHEN** (Cuando) se crea un pedido por la API y el reloj avanza 10 segundos.
- **THEN** (Entonces) el pedido aparece en «Pendientes» sin recargar la página, y antes de avanzar el reloj no aparece.

### Requirement: Recorrido sin errores de navegador

El recorrido de la barra SHALL completarse sin errores de consola, sin violaciones de la Content Security Policy y sin respuestas HTTP 5xx de la API.

#### Scenario: E05-CA-03 — Consola y red limpias durante el recorrido

- **GIVEN** (Dado) el navegador escuchando mensajes de consola, errores de página y respuestas de red.
- **WHEN** (Cuando) se ejecutan los recorridos de E05-CA-01 y E05-CA-02.
- **THEN** (Entonces) no se registran errores de consola ni de página, ningún mensaje menciona `Content Security Policy`, y ninguna respuesta de `/graphql` tiene estado 5xx.
