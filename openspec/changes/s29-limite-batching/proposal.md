# S29 — Límite de batching HTTP en GraphQL

## Why

La falla 29 de la consigna exige acotar la cantidad de operaciones que se pueden ejecutar en un solo POST. El proyecto eligió deshabilitar el batching en F01. S29 fija el rechazo como contrato de transporte y define la regresión HTTP que lo comprueba con S27 y S28 integrados.

## What Changes

- Especificar que un arreglo JSON como cuerpo de `POST /graphql` se rechaza con HTTP 400 y el error de transporte vigente. Ningún elemento se ejecuta, incluso si el arreglo tiene una sola operación válida.
- Verificar que un objeto JSON sigue ejecutando una única operación seleccionada por `operationName` cuando corresponde. Reutilizar F01-CA-01 para la compatibilidad con la sesión REST.
- Registrar los casos que pasen sobre la implementación existente como regresiones desde su primera ejecución.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `endpoint-graphql` incorpora el requisito explícito de una operación por solicitud HTTP y los escenarios de rechazo y selección.

## Impact

- La implementación prevista consiste en añadir cobertura HTTP a los proyectos Vitest existentes. La fábrica y el router de GraphQL ya incorporan las protecciones que se busca verificar.
- Se conservan el SDL, el contrato de errores de F01 y los límites de profundidad, costo y paginación de S27 y S28. La política de tamaño de cuerpo de S32 se trata en su propio cambio.
- El plan reutiliza Apollo, Express, Vitest y Supertest y la configuración de pruebas P04.
