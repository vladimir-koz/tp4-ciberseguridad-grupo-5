# Tareas C02 — Catálogo y carrito del sitio público

## 1. RED

- [ ] 1.1 Registrar la SPEC revisada, el SHA base y la conformidad con la proyección aditiva `Producto.descripcion`. Verificar el entorno P04 si se ejecutan pruebas HTTP con PostgreSQL. Mantener el banco E03/E05 para recorridos de navegador.
- [ ] 1.2 C02-CA-01 y C02-CA-06 · En `tests/unit/c02-catalogo-web.test.ts`, simular el catálogo GraphQL y accionar filtros y controles del carrito. Verificar el unitario derivado de la respuesta, la adición a la misma línea, subtotal, total y formato. Al restaurar, cubrir almacenamiento inaccesible, JSON inválido, un valor que no sea arreglo y un arreglo con líneas válidas e inválidas según los campos del diseño. Verificar que se conservan el orden y los valores de las líneas válidas, incluidos un ID numérico de REST y un precio fraccionario. Cubrir el cambio de filtro, la actualización del unitario al agregar de nuevo el mismo ID desde GraphQL, los controles de cantidad y eliminación, e intentar agregar un ID sin producto vigente.
- [ ] 1.3 C02-CA-02 · En `tests/resolvers/c02-descripcion-producto.test.ts`, comprobar la proyección real del SDL con café, pastelería y descripción nula según el delta `specs/catalogo-graphql/spec.md`. En la suite web, comprobar la presentación literal de la descripción persistida y la tarjeta con descripción ausente.
- [ ] 1.4 C02-CA-03 y C02-CA-04 · En la suite web, verificar las llamadas de C01 y sus variables, el selector de variedades activas y los tres filtros combinados con texto literal. Simular páginas llenas, cortas y vacías, cambios de filtro, repetición de IDs y el borde de `offset: 10000`. Comprobar que no se solicitan páginas fuera de rango y que el resumen distingue un resultado vacío de un conteo parcial.
- [ ] 1.5 C02-CA-05 · Con promesas controladas y reloj falso, resolver éxitos y errores atrasados en orden inverso y durante el debounce. Cubrir fallo de red, error GraphQL con HTTP 200 y datos parciales, respuesta inválida y fallo de una página posterior. Verificar que no cambian las tarjetas válidas, sus datos, el resumen ni el carrito persistido y que una respuesta vigente posterior recupera la vista. Cubrir también el fallo independiente de variedades.
- [ ] 1.6 C02-CA-07 · Reusar el DOM mínimo de C07 donde corresponda para verificar texto literal de tarjetas, opciones, búsqueda, carrito y mensajes. En `tests/integration/c02-catalogo-web.test.ts`, verificar desde la fábrica real la carga del módulo externo, las cabeceras CSP y las operaciones de catálogo sobre P04 preparado. Conservar las regresiones del envío y las reseñas REST con sus contratos vigentes.
- [ ] 1.7 Ejecutar las suites nuevas sobre el SHA previo a GREEN. Registrar el resultado real por criterio, con las regresiones aprobadas y las causas de los fallos. Preservar las pruebas existentes. E04 conserva la aceptación completa en Chromium según el seguimiento de esta SPEC.

## 2. GREEN

- [ ] 2.1 Añadir la proyección revisada de descripción, tipar la columna anulable y ejecutar `npm run codegen` para regenerar `src/graphql/generated/resolvers-types.ts` y `src/graphql/generated/resolvers-test-types.ts`. Confirmar la nulabilidad en ambos archivos y que `resetear` y `sembrar` aparecen solo en el de test. Verificar C02-CA-02 y las suites F02/F03 con sus expectativas originales.
- [ ] 2.2 Conectar la entrada modular del sitio a C01. Leer variedades, mapear filtros y recorrer páginas con vigencia por generación. Conservar la publicación conjunta de tarjetas y resumen y el manejo de fallos. Verificar C02-CA-03 a C02-CA-05.
- [ ] 2.3 Validar las líneas recuperadas del carrito según el diseño y conectar las tarjetas válidas con el carrito persistido y el cálculo de subtotales de presentación. Preservar el DOM seguro, CSP y las funciones REST fuera del alcance. Verificar C02-CA-01, C02-CA-06 y C02-CA-07 con los casos de RED.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run codegen`, guardar una copia de cada salida de 2.1, repetir el comando sin cambiar las entradas y comparar ambas salidas byte a byte con sus copias. Registrar el resultado por archivo. Ejecutar las pruebas específicas de C02, `npm run typecheck` y `npm test`. Verificar F01, C01, F02, F03 y S28 sobre sus contratos actuales.
- [ ] 3.2 Ejecutar `npm run test:seguridad`, `npm run check:security` y el `npm run test:e2e` existente para verificar E05 y el banco compartido. Usar los destinos de pruebas autorizados. Ejecutar `openspec validate --all --strict` y `git diff --check`. Registrar comandos, resultados y limitaciones.

## Workflow follow-up

- E04 incorpora la aceptación completa de C02-CA-01 a su recorrido del cliente, reutilizando `playwright.config.ts`, el setup de E03 y `tests/e2e/fixtures.ts`. Antes de agregar el Espresso Mediano Colombia con los filtros combinados, leer `precio` por el fixture `api`; comparar la tarjeta, el carrito y el total. El envío por GraphQL se comprueba cuando C03 esté integrado.
