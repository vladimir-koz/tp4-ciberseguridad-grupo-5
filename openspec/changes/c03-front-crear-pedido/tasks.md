# Tareas C03 — Envío de pedidos del sitio público

## 1. RED

- [ ] 1.1 Registrar el PR y el SHA de la SPEC aprobada por otro integrante, incluida la firma aditiva de `Query.mesas`. Crear la rama de implementación desde `dev` actualizado y verificar los permisos, esquema y destino P04.
- [ ] 1.2 C03-CA-02 · En `tests/integration/c03-mesas.test.ts` usar la fábrica real y la preparación P04 para comprobar el inventario habilitado, ID distinto del número, orden, páginas y límites S28. Probar `UNAUTHENTICATED` por campo al seleccionar `Mesa.pedidos` sin sesión, conservando `id` y `numero`. Si hace falta una mesa deshabilitada, reutilizar la fixture P04 existente.
- [ ] 1.3 C03-CA-01, CA-03 y CA-04 · En `tests/unit/c03-pedido-web.test.ts` importar la entrada pública real, reutilizar el DOM mínimo de C07 y simular `fetch` como en C02. Comprobar el contrato de ambas operaciones, la selección devuelta de mesas, retiro, contacto opcional, ambos formatos de ID y los bordes de cantidades y lista. Contrastar la estimación del carrito con la confirmación de $17.220, el ID mostrado, la modalidad y el vaciado solo después del éxito.
- [ ] 1.4 C03-CA-05 · Con promesas controladas, enviar dos veces y accionar el carrito durante un intento. Simular un rechazo de dominio, datos parciales con errores, respuesta inválida y fallo de red. Verificar envío único, liberación de controles, conservación de datos y ausencia de reintento automático.
- [ ] 1.5 C03-CA-06 · Migrar exclusivamente el caso unitario C02-CA-06 que exige el envío REST desde el formulario, según el delta del carrito. Mantener el caso de reseñas REST y las demás expectativas de C02. Conservar las pruebas del contrato servidor REST de `tests/pedidos.test.ts`. Verificar carga del módulo bajo CSP y mensajes como texto.
- [ ] 1.6 Ejecutar RED sobre el código de `dev` previo a GREEN. Registrar los fallos funcionales por criterio y las regresiones aprobadas. Registrar los archivos de pruebas que quedarán fijados antes de implementar.

## 2. GREEN

- [ ] 2.1 Incorporar `Query.mesas` con `Mesa` y el servicio de lectura parametrizado. Reutilizar S28, S30 y F04. Regenerar ambas salidas Codegen y comprobar que la composición de test conserva sus mutaciones exclusivas.
- [ ] 2.2 Migrar el selector y formulario de pedidos con C01. Enviar solo las variables válidas, reservar el intento antes de llamar a la mutación, conservar el estado ante errores y mostrar el comprobante a partir del resultado confirmado. Preservar C02 y las reseñas REST.
- [ ] 2.3 Revisar el diff de producción frente a los criterios y comprobar byte a byte que los casos del commit RED, incluidas las expectativas migradas de C02, se mantienen durante GREEN.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar las pruebas específicas y las regresiones de C02, F04, S28, S30 y pedidos REST correspondientes. Ejecutar Codegen dos veces y comparar ambas salidas, luego `npm run typecheck` y `npm test`.
- [ ] 3.2 Ejecutar `npm run test:seguridad`, `npm run check:security`, `npm run test:e2e`, `openspec validate --all --strict` y `git diff --check`. Usar P04 verificado y la configuración compartida Playwright y E03/E05. Registrar comandos, resultados y limitaciones reales.

## Workflow follow-up

- Publicar RED y GREEN como commits separados con `git ci-ia`. Con las tareas completas, archivar OpenSpec, validar las especificaciones consolidadas y publicar el archivo como commit separado. El PR de implementación hacia `dev` requiere revisión de otro integrante y merge commit. Registrar la integración fuera del repositorio.
- E04 incorpora el recorrido completo de cliente para C03-CA-01 y reutiliza la configuración y fixtures existentes. C06 podrá tomar el ID público confirmado desde la vista y conserva su propio contrato de lectura.
