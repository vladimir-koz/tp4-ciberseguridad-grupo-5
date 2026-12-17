# F10 — Carga agrupada de pedidos

## Purpose

Garantizar que las consultas sobre pedidos y sus relaciones ejecuten una cantidad de consultas SQL que no crece con la cantidad de pedidos, ítems o mesas devueltos.

## ADDED Requirements

### Requirement: Consultas SQL independientes de la cantidad de pedidos

Una operación que pide pedidos con sus ítems, los productos de esos ítems y sus mesas SHALL ejecutar la misma cantidad de consultas SQL para 1 y para 20 pedidos, como máximo una por relación más la de la lista: 4 en total.

#### Scenario: F10-CA-01 — Misma selección con 1 y 20 pedidos

- **GIVEN** (Dado) la base de test con 20 pedidos repartidos en 5 mesas, con 3 ítems de productos distintos cada uno, uno de esos productos dado de baja, y una barista con sesión.
- **WHEN** (Cuando) envía por `POST /graphql` la operación `pedidos(limit: N) { id estado total creadoEn mesa { numero } items { cantidad subtotal producto { nombre precio variedad { nombre } } } }` con N = 1 y con N = 20, contando las consultas SQL de cada petición.
- **THEN** (Entonces) ambas respuestas están completas y coinciden con los datos de la base, incluido el producto dado de baja, y las dos peticiones ejecutan la misma cantidad de consultas, que no supera 4.

#### Scenario: F10-CA-05 — Pedidos de las mesas en una lista

- **GIVEN** (Dado) los mismos datos y un mozo con sesión.
- **WHEN** (Cuando) pide `pedidos(limit: N) { id mesa { numero pedidos(estado: PENDIENTE, limit: 3) { id } } }` con N = 1 y con N = 20, contando las consultas.
- **THEN** (Entonces) cada mesa trae como mucho 3 de sus pedidos pendientes en orden de llegada, igual que sin agrupar, y las dos peticiones ejecutan la misma cantidad de consultas, que no supera 3.

### Requirement: Resultados por clave en orden y con faltantes

Cada lectura agrupada SHALL devolver un resultado por clave en el mismo orden en que se pidieron, aunque las claves lleguen repetidas o desordenadas. Una clave sin datos SHALL resolverse como lista vacía (relaciones a muchos) o `null` (relaciones a uno). Las claves con argumentos SHALL resolverse con sus propios filtros y página.

#### Scenario: F10-CA-02 — Claves repetidas, faltantes, desordenadas y con argumentos

- **GIVEN** (Dado) funciones de lote con una lectura de datos simulada, y claves `[3, 1, 3, 99]` donde 99 no existe, más claves de pedidos por mesa con distinto estado y página.
- **WHEN** (Cuando) cada función resuelve su lote.
- **THEN** (Entonces) devuelve un resultado por clave en el orden pedido, el mismo valor para la clave repetida, vacío o `null` para 99, cada clave de mesa con sus propios filtros y página, y la lectura simulada se invoca una vez por lote (una por combinación de argumentos en pedidos por mesa).

### Requirement: Loaders por petición sin autoridad propia

Cada petición SHALL usar loaders nuevos, sin caché compartido con otras peticiones. Los loaders SHALL carecer de autorización propia: los campos protegidos por S30 SHALL controlar el rol antes de invocarlos.

#### Scenario: F10-CA-03 — Dos identidades con los mismos datos

- **GIVEN** (Dado) un contexto de mozo y otro de anónimo construidos para dos peticiones distintas sobre el mismo pedido.
- **WHEN** (Cuando) el mozo pide `cliente` y `mesa { pedidos { id } }`, y después el anónimo pide lo mismo.
- **THEN** (Entonces) los dos contextos tienen instancias de loaders distintas, el mozo recibe los datos, y el anónimo recibe `null` con `UNAUTHENTICATED` en ambos campos sin que su loader de pedidos por mesa se invoque.

### Requirement: Carga solo de lo seleccionado

Un loader SHALL invocarse solo si se selecciona el campo que lo usa.

#### Scenario: F10-CA-04 — Pedido sin relaciones seleccionadas

- **GIVEN** (Dado) loaders instrumentados en el contexto de una petición.
- **WHEN** (Cuando) se pide `pedido(id) { id estado total }` y luego `pedido(id) { items { cantidad } }`.
- **THEN** (Entonces) la primera no invoca ningún loader y la segunda invoca solo el de ítems, sin el de productos ni el de mesas.
