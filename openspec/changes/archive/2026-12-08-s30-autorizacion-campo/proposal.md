# S30 — Autorización por campo

## Why

La falla 30 de la consigna describe cómo una consulta pública llega a datos privados a través de una relación, por ejemplo `pedido { mesa { pedidos } }`: el seguimiento por ID es público (F05), pero desde ese pedido se podría navegar a todos los pedidos de la mesa y a los datos de contacto de otros clientes. El control de rol en la consulta raíz no alcanza; cada campo sensible tiene que controlar el rol en su propio resolver. S30 incorpora `Mesa.pedidos` y `Pedido.cliente` con esa autorización desde el primer commit que los agrega.

## What Changes

- Agregar `Mesa.pedidos(estado, limit, offset)` y `Pedido.cliente`, ambos anulables y reservados a ADMIN, BARISTA y MOZO.
- Controlar el rol dentro del resolver de cada uno de esos campos, antes de cualquier lectura, sin importar por qué raíz, alias o fragment se llegó a ellos.
- Ante un solicitante sin permiso, devolver `null` en el campo protegido con su error (`UNAUTHENTICATED` o `FORBIDDEN`) y conservar los campos públicos de la misma respuesta.
- Aplicar a `Mesa.pedidos` los filtros, la página de S28 y el orden de F06.
- Agregar sobre el SDL real las regresiones pendientes de S27 (profundidad con la relación recursiva) y S28 (paginación anidada fuera de rango).

## Capabilities

### New Capabilities

- `autorizacion-por-campo`: campos sensibles del grafo que exigen rol en su propio resolver, con la nulabilidad y los errores que permiten respuestas parciales seguras.

### Modified Capabilities

- `creacion-pedidos`: la proyección compartida de F04 aclara que la salida pública omite el contacto aunque exista `Pedido.cliente`, porque ese campo solo se resuelve para el personal. F04-CA-13 deja de exigir que el campo no exista en el SDL.

`limites-consultas-graphql` se aplica sin cambios; S30 solo suma pruebas de regresión sobre la relación real.

## Impact

- SDL: `Mesa.pedidos` y `Pedido.cliente`. Reutiliza `Mesa`, `Pedido` y `EstadoPedido` de F04/F05.
- Código: resolvers de `Mesa` y `Pedido`, un envoltorio de resolvers protegidos sobre `exigirRol` (F06) en `src/graphql/autorizacion.ts`, y la lista de `pedidos.service.ts` de F06 para `Mesa.pedidos`.
- Datos: sin migraciones.
- Pruebas: unitarios del envoltorio, resolvers con contextos de los cinco perfiles e integración HTTP con PostgreSQL de test. Incluye la aserción de contacto del caso TP4 `pedidos.test.ts` que F05 dejó para S30.
- Dependencias: F06 integrado (helper de roles, lista filtrada y paginada) y, por F06, F04/F05. Sin paquetes nuevos.
- Coordinación: F10 reemplaza las lecturas de `Mesa.pedidos` por loaders; la autorización queda en el resolver, nunca en el loader. C05 y C07 piden `cliente` solo desde pantallas de personal.
