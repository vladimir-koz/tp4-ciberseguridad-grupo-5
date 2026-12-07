# Tareas C01

Escribir y ejecutar toda la batería RED antes de agregar el módulo. Vincular cada caso a su CA, registrar el SHA, el comando y el fallo real, y registrar como regresiones los comportamientos que ya pasen. Mantener las expectativas de la especificación aprobada en GREEN.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
| --- | --- | --- |
| C01-CA-01 | `C01-CA-01 normaliza errores con HTTP 200 y fallos de red sin perder estado` | Unitario |
| C01-CA-02 | `C01-CA-02 envía un POST con operación nombrada, variables y credenciales del mismo origen` | Unitario |
| C01-CA-03 | `C01-CA-03 devuelve datos válidos y conserva datos parciales con errores` | Unitario |
| C01-CA-04 | `C01-CA-04 conserva errores GraphQL en HTTP 400 y normaliza los rechazos HTTP` | Unitario |
| C01-CA-05 | `C01-CA-05 controla respuestas inválidas y oculta detalles privados` | Unitario |
| C01-CA-06 | `C01-CA-06 rechaza descriptores y variables inválidos antes de fetch` | Unitario |
| C01-CA-07 | `C01-CA-07 exporta solo consultar y carga sin DOM ni efectos` | Unitario y revisión de CSP |

## 1. RED

- [ ] 1.1 Crear `tests/unit/c01-cliente-graphql.test.ts` con el contrato esperado e importar el módulo JavaScript real desde Vitest. Simular `fetch` con `vi.stubGlobal`, restaurar los globals y usar respuestas `Response` nativas. Cubrir C01-CA-02 y C01-CA-06 con las opciones HTTP exactas, documento fijo, variables omitidas y entradas inválidas, incluido un ciclo. Afirmar una solicitud por llamada válida y cero para los rechazos locales.
- [ ] 1.2 Agregar C01-CA-01/03 con GraphQL HTTP 200, dos errores de campo ordenados, una respuesta válida con campo nulo y una promesa de red rechazada. Usar un consumidor de prueba con estado previo y una propiedad `textContent` para afirmar que el mensaje público se conserva como texto y el estado solo se actualiza al aceptar el resultado.
- [ ] 1.3 Agregar C01-CA-04/05 con errores GraphQL HTTP 400 de S27/S28, el 413 de S32, un fallo HTTP con HTML, ambos tipos de medio JSON admitidos y respuestas exitosas con cuerpo ilegible o forma inválida. Comprobar códigos, estado, precedencia y descarte de extensiones privadas. Agregar C01-CA-07 mediante una importación en entorno Node sin DOM y afirmar que solo se exporta `consultar` y que la importación no invoca `fetch`.
- [ ] 1.4 Ejecutar la suite C01 completa en el proyecto `unitarios` sobre la base integrada previa al módulo. Registrar la evidencia inicial por criterio y completar RED antes de agregar el módulo cliente.

## 2. GREEN

- [ ] 2.1 Incorporar `src/public/js/graphql.js` con la única exportación `consultar`, el envío y la normalización definidos en el diseño. Verificar los siete CA con la misma suite del RED. Mantener las pantallas, los clientes REST, el esquema y las dependencias en su configuración vigente.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Registrar resultados reales y comprobar la selección de los siete CA de C01 en el proyecto `unitarios` y la continuidad de F01, S27, S28, S29, S32 y TP4.
- [ ] 3.2 Revisar que el montaje de estáticos sirve `/js/graphql.js` desde el mismo origen bajo `script-src 'self'` y `connect-src 'self'`. Comprobar la exportación ESM, la ausencia de código inline o evaluación dinámica y que `index.html`, `admin.html` y sus scripts REST no cambiaron. Ejecutar `openspec validate c01-cliente-graphql --strict` y `git diff --check` y registrar la evidencia.

## Workflow follow-up

- C02–C07 importan el cliente desde el mismo origen al migrar sus recorridos. Las validaciones del carrito, el panel y el refresco de barra con pantallas reales corresponden a esos cambios.
