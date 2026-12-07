# C01 — Cliente común GraphQL

## Why

El sitio público y el panel tienen clientes REST separados. La consigna pide un punto común para el transporte GraphQL, incluida la lectura de errores con HTTP 200, antes de migrar las pantallas y agregar la barra.

## What Changes

- Definir `src/public/js/graphql.js` como módulo de navegador con una única exportación pública, `consultar(operacion, variables)`.
- Enviar una operación nombrada por POST JSON a `/graphql`, con credenciales del mismo origen y los valores del usuario en variables separadas.
- Entregar un resultado uniforme para datos completos, datos parciales y errores. Conservar los códigos públicos del servidor y ofrecer mensajes en castellano para mostrar con `textContent`.
- Dejar al consumidor la decisión de actualizar su estado. Mantener los clientes REST vigentes durante la transición.

## Capabilities

### New Capabilities

- `cliente-graphql` — transporte GraphQL de navegador y contrato común de resultados para C02–C07.

### Modified Capabilities

Ninguna. El cliente consume los contratos HTTP y GraphQL ya definidos.

## Impact

- La implementación futura incorpora el módulo y sus unitarios Vitest con `fetch` simulado. Usa JavaScript nativo, sin dependencias nuevas ni cambios de CSP o SDL.
- C01 establece la interfaz para el sitio, el panel y la futura barra. C02–C07 incorporan sus llamadas y deciden cuándo actualizar sus vistas. La subida de imágenes y el resto de recorridos REST se mantienen en esta fase.
