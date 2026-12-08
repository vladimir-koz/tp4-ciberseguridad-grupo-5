# Tareas de S31

| Criterio | Prueba prevista | Clasificación esperada antes del cambio |
| --- | --- | --- |
| S31-CA-01 | `tests/integration/s31-errores-seguros.test.ts`, Supertest contra `POST /graphql` y la fábrica real en modo producción. Casos separados de campo desconocido, argumento desconocido, enum literal, enum por variable y valor anidado de tipo incorrecto por variable. | Regresión probable por el formateador vigente. |
| S31-CA-02 | `tests/unit/s31-errores-seguros.test.ts`, pruebas del formateador central con errores de protocolo, de dominio, de controles previos y fallos internos. Ejecutar también F01-CA-05. | Regresión probable. |
| S31-CA-03 | `tests/integration/s31-errores-seguros.test.ts`, observar las opciones que la fábrica entrega al constructor real. Comprobar por separado opción nativa, flag de trazas y referencia al formateador. | RED esperado en la opción nativa. Las otras dos afirmaciones son regresiones probables. |
| S31-CA-04 | `tests/integration/s31-errores-seguros.test.ts`, una consulta nombrada válida en producción y una mutación con entrada GQL válida que falla en la validación de dominio de F04. Reejecutar las pruebas vigentes de F01, F02, F03, F04, S27, S28, S29 y S32. | Regresión probable. |

## 1. RED

- [ ] 1.1 Registrar el SHA base. Verificar PostgreSQL 16, entorno P04 dedicado y disponibilidad de puertos antes de iniciar servicios. Usar las instrucciones de Testing del README. Preparar pruebas aisladas que ejerciten la configuración de producción conservando el acceso exclusivo a P04.
- [ ] 1.2 Escribir S31-CA-01. Usar casos cuyo nombre cercano y literal inválido se distingan del mensaje esperado. En coerción cubrir el enum por variable, un valor anidado con marcador sintético y los bordes de variable requerida omitida o nula. Afirmar HTTP 400, mensajes y códigos exactos, ausencia de `data`, cero llamadas al resolver y ausencia de valores y sugerencias en todos los errores serializados.
- [ ] 1.3 Escribir S31-CA-02. Probar preservación del código, mensaje público, ruta y ubicación cuando existen. Cubrir al menos protocolo, `BAD_USER_INPUT` de dominio con ruta y `TOO_MANY_REQUESTS` previo a la ejecución sin ruta. Usar fallos inesperados y extensiones internas sintéticas, y afirmar el mensaje genérico y la lista permitida de campos.
- [ ] 1.4 Escribir S31-CA-03. Inspeccionar las opciones de la instancia que construye la fábrica real en producción. Verificar la activación nativa aunque S31-CA-01 ya pase. Afirmar la conservación del flag de trazas y del formateador sin registrar opciones ajenas.
- [ ] 1.5 Escribir la cobertura de producción de S31-CA-04. Usar `yo` sin sesión como operación válida y una cantidad de pedido fuera del rango Zod pero válida para el tipo GraphQL como rechazo de dominio. Afirmar HTTP 200, resultado o nulabilidad según el caso, código y mensaje público de F04.
- [ ] 1.6 Ejecutar los nuevos casos y F01-CA-05 antes de tocar producción. Registrar comandos, resultados por criterio y motivos reales. Clasificar las pruebas que ya pasan como regresiones. Cerrar RED antes de empezar GREEN.

```sh
npm exec -- vitest run --project unitarios --project http tests/unit/s31-errores-seguros.test.ts tests/unit/f01-errores.test.ts tests/integration/s31-errores-seguros.test.ts
```

## 2. GREEN

- [ ] 2.1 Activar `hideSchemaDetailsFromClientErrors` para producción en `src/app.ts`. Conservar los flags existentes, las reglas de validación y plugins vigentes, y el formateador único de `src/graphql/seguridad.ts`.
- [ ] 2.2 Reejecutar el comando de RED sin cambiar sus expectativas. Registrar los resultados de S31-CA-01 a S31-CA-04.

## 3. Verificación integrada

- [ ] 3.1 Ejecutar `npm run typecheck`, `npm test`, `npm run test:seguridad` y `npm run check:security`. Confirmar F01, catálogo y paginación F02, precio y nulabilidad F03, alta y errores F04, profundidad S27, costo S28, batching S29, y tamaño de cuerpo, gzip y carga REST S32. Registrar las salidas y fallos reales.
- [ ] 3.2 Ejecutar `openspec validate --all --strict` y `git diff --check`. Confirmar que el SDL, los tipos generados, las dependencias y los contratos previos se conservaron.
