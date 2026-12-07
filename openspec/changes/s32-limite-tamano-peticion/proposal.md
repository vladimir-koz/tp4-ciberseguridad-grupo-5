# S32 — Límite de tamaño de petición GraphQL

## Why

La falla 32 de la consigna pide limitar el cuerpo de la petición antes de ejecutar GraphQL. F01 separó su parser del general de Express y dejó ambos en 1 MiB. S32 fija un presupuesto de 100 KiB para GraphQL y conserva el espacio que necesita la carga REST de imágenes.

## What Changes

- **BREAKING.** Reducir a 102400 bytes el máximo inclusivo del cuerpo JSON de `POST /graphql`.
- Reutilizar la respuesta HTTP 413 de F01 para el exceso y rechazarlo antes de Apollo.
- Verificar los tres tamaños alrededor del límite, el conteo en bytes UTF-8 y la precedencia de los controles de transporte.
- Verificar que el límite general de 1 MiB y el límite de 512 KiB decodificados de la carga REST siguen rigiendo esa ruta.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `endpoint-graphql` incorpora el límite de bytes del cuerpo JSON y los escenarios de aislamiento respecto de REST.

## Impact

- El cambio previsto en la aplicación se limita a la configuración del parser local de `src/graphql/http.ts`. Se reutiliza el manejador HTTP 413 existente.
- Se conservan el SDL, los códigos de error GraphQL, el orden de los controles de F01 y los contratos de S27, S28 y S29.
- Se prevé una suite de integración HTTP con Vitest y Supertest, seleccionada por los proyectos de pruebas vigentes.
