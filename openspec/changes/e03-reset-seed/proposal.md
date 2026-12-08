# E03 — Reset y siembra para pruebas E2E

## Why

La consigna exige que los recorridos E04 y E05 usen la API real y comiencen con un reset y una siembra reproducibles. P04 ya identifica y protege una base PostgreSQL dedicada, pero la API GraphQL todavía carece de operaciones de preparación para el ejecutor E2E.

## What Changes

- Definir `resetear: Boolean!` y `sembrar: Boolean!` sin argumentos en una extensión del esquema disponible exclusivamente en `NODE_ENV=test`.
- Reutilizar la verificación efectiva de P04 antes de escribir, con el rol operativo y una transacción por mutación. Autorizar el comando de preparación con una credencial generada para cada corrida.
- Restituir el catálogo TP4 y las identidades de cliente y barista sobre el inventario de mesas provisionado por F04. E04 y E05 crean sus pedidos mediante la API pública después de la preparación.
- Invalidar las sesiones de la instancia E2E tras cada preparación exitosa. Aislar cada corrida por destino, proceso y credencial, y serializar los casos que comparten sus fixtures.
- Entregar un contrato documentado para provisionar y cerrar un P04 descartable en Linux y Windows, y arrancar la API E2E en loopback tras verificar el destino efectivo con el rol operativo.

## Capabilities

### New Capabilities

- `preparacion-e2e` — Preparación transaccional de una base de pruebas identificada para recorridos E2E reproducibles.

### Modified Capabilities

## Impact

Requiere F04, F06 y F08 integradas. La futura implementación alcanza la composición GraphQL y sus tipos de test, el verificador P04 y el servicio de fixtures. E03 entrega y documenta el ciclo de vida del entorno. E04 y E05 lo consumen desde una única configuración Playwright compartida y mantienen sus recorridos por separado. El provisionamiento reutiliza los scripts P04, Node.js y los binarios nativos de PostgreSQL 16.
