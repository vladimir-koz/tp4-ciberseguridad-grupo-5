# F08 — Autenticación GraphQL

## Why

F01 ya expone `yo` y vincula GraphQL con la cookie de sesión del TP4. F08 completa el inicio y cierre de sesión requeridos por la consigna. Los resolvers de una misma petición necesitan consultar la identidad vigente después de un inicio, cierre o revocación, incluso cuando la cabecera Cookie original ya no representa la sesión efectiva.

## What Changes

- Agregar `login(usuario: String!, contrasena: String!): Usuario!` y `logout: Boolean!` en el SDL vigente. Reutilizar `yo: Usuario` de F01 y la proyección pública del usuario.
- Validar las entradas con Zod y reutilizar la autenticación por SQL parametrizado y bcrypt, los helpers de sesión y `ejecutarIntentoLoginGraphQL` de S26. Mantener el presupuesto común con REST y los errores públicos existentes.
- Regenerar el identificador al autenticar, invalidarlo al cerrar y conservar las cookies y vencimientos TP4. Mantener la identidad efectiva durante la ejecución serial y proveer una operación interna de revocación por usuario para los consumidores autorizados.
- Verificar los contratos por HTTP y mediante resolvers controlados. Cubrir la sesión que conserva el primer login cuando un campo posterior falla, y el rechazo de tokens CSRF previos a cada cambio de sesión en la siguiente petición REST.
- Incluir las pruebas de F08 en `npm run test:seguridad` con patrones propios de F08 en los dos proyectos de seguridad de Vitest.

## Capabilities

### New Capabilities

- `autenticacion-graphql` define login, logout, identidad y revocación sobre la sesión compartida.

### Modified Capabilities

Ninguna. El contrato público de `yo` y los requisitos de F01, S26 y S31 siguen vigentes.

## Impact

La futura implementación afecta el SDL y los tipos generados de GraphQL, la proyección compartida de usuario, el contexto y el middleware de sesión. El modelo de datos, la política de contraseñas y los contratos REST se conservan. F06, F07, F09 y S30 quedan como consumidores de la identidad y revocación. Sus reglas de autorización y operaciones de negocio siguen en sus funcionalidades. No requiere dependencias nuevas.
