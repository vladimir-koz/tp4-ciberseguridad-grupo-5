# Diseño F01

## Context

`src/app.ts` construye Express de forma síncrona, configura Helmet y los parsers generales, y monta CSRF bajo `/api`. `src/server.ts` prepara los datos con `inicializarBase()` y escucha al ejecutarse. `src/middleware/sesion.ts::obtenerSesion` valida el `sid`, aplica los vencimientos y renueva la actividad. `src/db.ts` tiene un pool compartido. El contrato completo está en la [spec del cambio](specs/endpoint-graphql/spec.md).

## Goals / Non-Goals

**Objetivos**

- Incorporar una fábrica asíncrona, un contexto de sesión tipado y una salida de errores común para GraphQL.
- Mantener el bootstrap HTTP y la propiedad de los recursos explícitos para producción y pruebas.

**Fuera del alcance**

- Las mutaciones de sesión pertenecen a F08, con S26 integrado antes de habilitar `login`. Las demás operaciones de dominio y la migración del cliente quedan en sus respectivos cambios.
- Las políticas específicas S25–S32 y el retiro de REST tienen sus propios cambios. F01 conserva los controles TP4 y usa los defaults seguros que correspondan, como batching desactivado.

## Decisions

### SDL y adaptación inicial

El SDL inicial de `src/graphql/schema.graphql` declara una única consulta de aplicación y reutiliza el contrato compartido de identidad. Evita incorporar un tipo de negocio ajeno a F01.

```graphql
enum Rol {
  ADMIN
  BARISTA
  MOZO
  CLIENTE
}

type Usuario {
  id: ID!
  usuario: String!
  rol: Rol!
  nombre: String
}

type Query {
  yo: Usuario
}
```

Ejemplo de cuerpo para el caso F01-CA-01.

```json
{"operationName":"IdentidadActual","query":"query IdentidadActual { yo { usuario } }","variables":{}}
```

`contexto.ts` recibe `req` y `res` tipados de Express y obtiene `UsuarioSesion | null` desde el helper vigente. `resolvers/Query.ts` adapta `id` a cadena y `username` a `usuario`, aplica un mapeo explícito de los cuatro roles y conserva `nombre` nullable. Usa una lista de campos explícita. `yo` no hace consultas de PostgreSQL ni cambia la cookie. La validación de entradas de dominio con Zod empieza en las operaciones que reciben argumentos o inputs.

### Composición y ciclo de vida

- Montar `expressMiddleware` del subpath `@apollo/server/express4` sobre la app del TP4, con un `ApolloServer` que recibe el SDL desde una ruta relativa al módulo. Mantener el servicio de archivos estáticos relativo al módulo. La app puede montarse solo después de esperar `apollo.start()`.
- Conservar una composición Express reutilizable para las pruebas REST vigentes al adaptar el bootstrap. Las pruebas de GraphQL construyen la fábrica y cierran Apollo. La composición de aplicación no crea listeners ni siembra datos. En el entrypoint se conserva el seed de arranque y se posee el servidor HTTP y el pool. La parada drena HTTP, cierra Apollo y libera el pool una sola vez. Evitar el cierre del pool compartido desde el teardown de una fábrica de prueba, porque P04 ya gestiona ese pool.
- Mantener Helmet por delante de las rutas. Montar la frontera de GraphQL antes de los parsers generales, con su parser JSON propio. Los parsers, CSRF y routers REST conservan su orden relativo y sus controles. Durante F01 se mantiene el límite JSON vigente de 1 MiB. S32 define el límite específico definitivo. Usar el mismo proceso Express para conservar la sesión en memoria y el origen de la UI. [Integración Express de Apollo Server 4.13.0](https://github.com/apollographql/apollo-server/blob/@apollo/server@4.13.0/packages/server/src/express4/index.ts).

### Frontera HTTP y errores

Aplicar los controles en este orden: método, origen, tipo de medio, parseo y ejecución. Comparar `Origin` con el origen efectivo del servicio, incluyendo esquema y puerto. La topología directa actual usa protocolo y autoridad de la petición. Una topología con proxy requiere origen configurado o datos del proxy confiables. No habilitar confianza indiscriminada en cabeceras reenviadas. Activar `csrfPrevention: true` y mantener SameSite. Las peticiones del mismo origen conservan la cookie. No habilitar CORS para orígenes ajenos.

| Resultado | HTTP | Cuerpo |
|---|---:|---|
| Método distinto de POST | 405 | `{ "error": "Método no permitido." }` y `Allow: POST`. HEAD sin cuerpo. |
| Origen ajeno o `null` explícito | 403 | `{ "error": "Origen no permitido." }` |
| Tipo de medio ausente o distinto de `application/json` | 415 | `{ "error": "Se requiere application/json." }` |
| JSON ausente o mal formado, o transporte sin una consulta válida | 400 | Error controlado. El guard de la ruta usa `{ "error": "Solicitud JSON inválida." }` para fallos de parseo o forma básica. |
| Cuerpo por encima del límite JSON vigente | 413 | Error de transporte controlado, sin ejecutar. |
| Operación GraphQL válida ejecutada | 200 | `data` y, cuando corresponda, `errors`. |
| Documento GraphQL no parseable o inválido para el SDL | 400 | `errors` de GraphQL. Conservar los códigos estándar de parseo y validación. |

`seguridad.ts` centraliza `formatError`. Conservar solo el mensaje público de fallos de dominio conocidos, con `path`, `locations` y `extensions.code` cuando correspondan. Ocultar extensiones internas, stack y SQL en todos los entornos. Para fallos inesperados emitir `INTERNAL_SERVER_ERROR` con «Ocurrió un error interno.». La regresión de sugerencias de esquema en producción corresponde a S31. Mantener el batching deshabilitado con el default seguro y su verificación específica en S29.

### Codegen y resolución de módulos

- Fijar en el manifiesto `@apollo/server@4.13.0`, `graphql@16.15.0`, y los candidatos P05 `@graphql-codegen/cli@5.0.7`, `@graphql-codegen/typescript@4.1.6` y `@graphql-codegen/typescript-resolvers@4.5.2`. Verificar resolución del lockfile, engines, peers y una única instancia de GraphQL sobre Node 22 antes de integrar la implementación.
- `codegen.ts` lee el SDL versionado y apunta `npm run codegen` a `src/graphql/generated/resolvers-types.ts` con `typescript`, `typescript-resolvers` y `contextType` enlazado al contexto real. Mantener el DTO público de `Usuario` separado de la fila con hash. Incluir el artefacto generado en el chequeo y comprobar que la regeneración no produce diferencias. [Configuración oficial de TypeScript Resolvers](https://the-guild.dev/graphql/codegen/plugins/typescript/typescript-resolvers).
- Conservar `strict` y el comportamiento CommonJS. Usar `module` y `moduleResolution` en `Node16` si el subpath exportado de Apollo lo requiere. Quitar el `any` explícito de `db.query` y mantener los genéricos con filas tipadas existentes.

### Verificación automatizada

Cada criterio se vincula con al menos un caso de Vitest cuyo nombre literal incluye el identificador `F01-CA-xx`. Los comandos de instalación y las regresiones generales acompañan esa trazabilidad.

- **F01-CA-04.** El caso de verificación de Codegen corre con los unitarios de P04 y sin PostgreSQL ni Docker. Ejecuta Codegen dos veces sobre una copia temporal de los inputs con la misma disposición relativa y la configuración del proyecto. Compara ambas salidas entre sí y con el archivo generado del árbol de trabajo, destinado a versionarse. Afirma que `strict` está activo, que `typecheck` termina correctamente y, mediante el AST de TypeScript, que el código manual de F01 carece de `AnyKeyword` explícito. El caso falla con una diferencia o un chequeo fallido e incluye el diagnóstico. La generación de prueba no sobreescribe archivos del repositorio.
- **F01-CA-06.** El caso de arranque usa una configuración de Vitest separada, `vitest.smoke.config.mts`, ejecutable con `npm run test:smoke:docker`. Construye y levanta un proyecto Compose aislado, con credenciales de prueba, volumen independiente y puerto efímero publicado en loopback. Inicia el proceso de la imagen desde un directorio de trabajo distinto al de la aplicación, usando el entrypoint de la imagen mediante rutas que no dependan del cwd. Sin montar el código fuente, espera salud con un plazo acotado y afirma POST GraphQL exitoso, HTML de sitio y panel, contrato de salud y cabeceras del TP4. El caso informa fallo si no puede ejecutar la verificación y limpia solo sus recursos al finalizar. `npm test` y `npm run test:todo` conservan la ejecución sin Docker.

## Risks / Trade-offs

- El cambio de orden de parsers podría alterar los rechazos REST. La regresión debe ejecutar las dos baterías TP4 y el checker, además de verificar las cabeceras desde Express.
- La composición asíncrona y el pool compartido tienen ciclos distintos. Probar el arranque y el cierre sin cerrar dos veces la conexión de P04.
- Apollo 4 está fuera de soporte y es el major exigido por la consigna. Se fija el parche acordado y la implementación verifica la resolución real del lockfile. [Migración oficial de Apollo Server 4](https://www.apollographql.com/docs/apollo-server/migration).

## Migration Plan

La base `b550237` ya integra P04 y aporta los proyectos de Vitest, PostgreSQL de pruebas y el lockfile. Verificar la imagen sin montar el árbol de código. Durante la coexistencia, las pantallas siguen usando los routers existentes. La publicación del endpoint depende de que los controles GraphQL aplicables de la hoja de ruta estén activos. Volver a la imagen anterior revierte la incorporación de GraphQL, sin migración de datos.
