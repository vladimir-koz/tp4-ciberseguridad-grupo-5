# C05 — Transporte compartido de la excepción de imágenes

## MODIFIED Requirements

### Requirement: Módulo externo compatible con la CSP

El módulo SHALL exportar únicamente `consultar` y `subirImagen` desde `src/public/js/graphql.js`. `subirImagen` transporta la excepción REST de C05 y conserva el contrato de `consultar`. El módulo SHALL importarse desde el mismo origen, sin depender del DOM, de estado global de aplicación ni de dependencias nuevas. Sus mensajes SHALL poder asignarse directamente a `textContent`.

#### Scenario: C01-CA-07 — Importación y carga compatibles con el navegador

- **GIVEN** (Dado) la CSP de F01 y un consumidor cargado como módulo externo del mismo origen.
- **WHEN** (Cuando) el consumidor importa el módulo y usa `consultar` y el panel importa `subirImagen` para la excepción REST.
- **THEN** (Entonces) ambas exportaciones están disponibles sin scripts inline, evaluación dinámica o cambios en la CSP. La importación por sí sola no dispara solicitudes ni cambia el DOM o el almacenamiento de la pantalla.
