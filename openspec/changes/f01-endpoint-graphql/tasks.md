# Tareas F01

Las casillas corresponden a la implementación posterior a la revisión de la spec. Implementar cada caso automatizado de la tabla con el identificador literal del CA en el nombre del test. Registrar RED real antes del código que lo resuelve. Si un comportamiento seguro ya cumple el criterio, registrarlo como regresión con su resultado real.

## Cobertura automatizada por criterio

| Criterio | Nombre del caso Vitest | Nivel |
|---|---|---|
| F01-CA-01 | `F01-CA-01 ejecuta POST JSON y proyecta solo usuario con la sesión REST` | HTTP con Supertest |
| F01-CA-02 | `F01-CA-02 rechaza métodos distintos de POST y anuncia Allow` | HTTP con Supertest |
| F01-CA-03 | `F01-CA-03 bloquea un origen ajeno antes de resolver` | HTTP con Supertest |
| F01-CA-04 | `F01-CA-04 regenera tipos reproducibles y verifica TypeScript estricto` | Verificación automatizada con Vitest |
| F01-CA-05 | `F01-CA-05 conserva errores esperados y enmascara fallos internos` | Unitario |
| F01-CA-06 | `F01-CA-06 arranca la imagen fuera del cwd de la app y conserva GraphQL, sitio, panel, salud y cabeceras` | Integración de arranque con Vitest y Docker |
| F01-CA-07 | `F01-CA-07 devuelve yo nulo sin una sesión válida` | Resolver con `executeOperation` |
| F01-CA-08 | `F01-CA-08 rechaza tipo de medio o cuerpo inválido sin resolver` | HTTP con Supertest |
| F01-CA-09 | `F01-CA-09 inicia Apollo y cierra los recursos según su propiedad` | Integración del ciclo de vida |

## 1. Base y tipos

- [ ] 1.1 Sobre `b550237`, con P04 ya integrada, resolver las versiones del diseño en Node 22 con el lockfile. Verificar `npm ci --engine-strict` y `npm ls @apollo/server graphql @graphql-codegen/cli @graphql-codegen/typescript @graphql-codegen/typescript-resolvers`.
- [ ] 1.2 Incorporar el SDL inicial y el contexto de la consulta, configurar Codegen y resolver los tipos del subpath de Express. Automatizar F01-CA-04 en Vitest. Generar dos veces en un directorio temporal, comparar bytes con el artefacto versionado, comprobar la configuración `strict` y la salida exitosa de `npm run typecheck`, y afirmar con el AST de TypeScript la ausencia de `any` explícito en el código manual de F01.

## 2. Fábrica, sesión y ejecución

- [ ] 2.1 Separar la composición del entrypoint. Probar F01-CA-09 construyendo y cerrando la fábrica sin seed ni listener y verificando el orden de inicio/parada y un único cierre de los recursos del proceso.
- [ ] 2.2 Adaptar la sesión real y el resolver de `yo`. Para F01-CA-07, usar `executeOperation` con los contextos que devuelve el mismo constructor de producción para cookie ausente o sesión vencida. Afirmar `data.yo: null` y ausencia de `errors`.
- [ ] 2.3 Montar Apollo en la frontera HTTP. Para F01-CA-01, iniciar sesión por REST con un agente Supertest del entorno P04, conservar la cookie y enviar el POST nombrado del diseño con origen válido y `application/json; charset=utf-8`. Afirmar HTTP 200, proyección exclusiva del campo y valor esperado.
- [ ] 2.4 Incorporar los rechazos previos a Apollo. En la misma suite HTTP, parametrizar método y cabecera `Allow` para F01-CA-02, origen ajeno o `null` para F01-CA-03 y tipo/cuerpo inválido para F01-CA-08. Usar un contador o espía del resolver para verificar cero ejecuciones y afirmar ausencia de cabeceras de permiso CORS para el origen ajeno.
- [ ] 2.5 Incorporar el formateo de errores conectado a Apollo. Cubrir F01-CA-05 con un unitario parametrizado para un error público esperado y uno inesperado con detalles internos de fixture. Afirmar código, mensaje y ausencia de SQL, stack y extensiones privadas.

## 3. Continuidad y verificación integrada

- [ ] 3.1 Automatizar F01-CA-06 bajo `npm run test:smoke:docker`. Construir y arrancar la imagen en Compose aislado, sin montar el código y con el proceso en un cwd distinto al de la app. Afirmar HTTP 200 y `data.yo: null` para un POST anónimo sin errores, HTML de sitio y panel, contrato de `/api/salud` y cabeceras vigentes. Asegurar plazo de espera y limpieza de los recursos propios aun ante fallo.
- [ ] 3.2 Ejecutar como regresión transversal `npm test` sin Docker con PostgreSQL de P04, `npm run test:seguridad` y `npm run check:security`, conservando la cobertura de REST, CSRF y cabeceras.
