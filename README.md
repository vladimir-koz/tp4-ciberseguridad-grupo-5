# Cafetería Origen

Aplicación para el trabajo final de Programación IV de UTN FRBB. El sitio permite consultar el catálogo, armar un pedido y publicar reseñas. El panel administrativo reúne los pedidos, productos, reportes y usuarios. La aplicación expone una API GraphQL en `POST /graphql` (Express 4, Apollo Server 4, GraphQL 16 y TypeScript), una interfaz en JavaScript y PostgreSQL 16. Las únicas rutas REST que se conservan son `GET /api/salud` y `POST /api/admin/imagenes`.

La base del proyecto está identificada por el tag `tp4-final`. Su [documentación histórica](docs/tp4/README.md) y su [informe](docs/tp4/informe/INFORME.md) quedan en `docs/tp4/`.

## Video de presentación

[Ver video de presentación del trabajo final](https://drive.google.com/drive/folders/1_tpsLu1lg2pPIdc1UXBe8cpImUXFDUV0?usp=sharing)

Presentamos el desarrollo de la funcionalidad F10, la resolución
del problema N+1 mediante DataLoader, el proceso SDD y TDD y la
detección y corrección de un error del agente de IA.

## Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Docker con Compose v2 | Actual | Ejecutar la aplicación y su base (`docker compose`). |
| Node.js | `^22.20.0` o `>=24.0.0` (campo `engines` de `package.json`) | Instalar dependencias, Codegen, typecheck y pruebas fuera de Docker. |
| npm | El incluido con Node.js (lockfile v3) | `npm ci` reproduce exactamente `package-lock.json`. |
| PostgreSQL | **16**, con `psql`, `pg_config`, `initdb` y `pg_ctl` | Base dedicada de pruebas (P04) y clústeres temporales de las suites. |
| OpenSpec | 1.16.1 | Validar las especificaciones (ver [Desarrollo con OpenSpec](#desarrollo-con-openspec)). |
| Chromium de Playwright | El de `@playwright/test` 1.65.2 | Recorridos E2E (`npm run test:e2e`). |

La aplicación con Docker no necesita Node.js ni PostgreSQL en el host. Las
pruebas, en cambio, corren **sin Docker**: usan Node.js local y una instancia
local de PostgreSQL 16, separada de la base del contenedor.

## Instalación y configuración

Para ejecutar la aplicación, usá Docker con Compose. Desde la raíz del repositorio, en una instalación nueva, copiá la plantilla:

```bash
cp .env.example .env
```

En Windows con PowerShell:

```powershell
Copy-Item .env.example .env
```

Completá `.env` con estos valores.

| Variable | Uso |
|---|---|
| `POSTGRES_PASSWORD` | Contraseña del administrador de PostgreSQL. |
| `DB_PASSWORD` | Contraseña del rol de aplicación `origen_app`. Usá un valor aleatorio distinto del anterior. |
| `APP_PORT` | Puerto publicado en el host. Usa 8080 por defecto. Si está ocupado, elegí un puerto libre. |
| `SESSION_SECRET` | Opcional. Si se configura, debe tener al menos 32 caracteres. |

Podés generar cada contraseña con `openssl rand -hex 32`. En PowerShell, sin
OpenSSL, este bloque produce un valor equivalente con el generador criptográfico
de .NET:

```powershell
$b = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
-join ($b | ForEach-Object { $_.ToString('x2') })
```

Mantené `.env` fuera de Git. Los scripts de inicialización de PostgreSQL se ejecutan cuando el volumen está vacío. Si ya existe un volumen, cambiar `.env` requiere actualizar las credenciales de la base por separado.

## Ejecución

```bash
docker compose config -q
docker compose up -d --build --wait
```

Con el puerto predeterminado, abrí [el sitio](http://localhost:8080/) o [el panel](http://localhost:8080/admin.html). El endpoint de salud es [`/api/salud`](http://localhost:8080/api/salud). Si cambiaste `APP_PORT`, usá ese puerto en las URL.

Para consultar el estado y los logs de la aplicación:

```bash
docker compose ps
docker compose logs app
```

## API GraphQL

El contrato está en [`src/graphql/schema.graphql`](src/graphql/schema.graphql).
Todas las operaciones van por `POST /graphql` con cuerpo JSON
`{ "operationName", "query", "variables" }`. El sitio y el panel usan el mismo
transporte, centralizado en [`src/public/js/graphql.js`](src/public/js/graphql.js).

### Reglas del transporte

| Situación | Respuesta |
|---|---|
| Método distinto de `POST` | HTTP 405 con `Allow: POST` |
| Cabecera `Origin` de otro sitio | HTTP 403 `Origen no permitido.` |
| `Content-Type` distinto de `application/json` | HTTP 415 |
| JSON inválido o sin `query` | HTTP 400 |
| Cuerpo mayor a 100 KiB (S32) | HTTP 413 |
| Más de una operación en un arreglo (batching, S29) | Rechazado antes de ejecutar |

Además, el servidor limita cada operación antes de ejecutarla: profundidad
máxima 6 (S27), costo máximo 5000 (S28), como máximo 5 alias (S26) y listas
paginadas con `limit` entre 1 y 50 (20 si se omite) y `offset` desde 0. En
producción (`NODE_ENV=production`) la introspección está desactivada (S25) y
los errores no incluyen sugerencias del esquema ni trazas (S31).

### Errores con HTTP 200

Cuando la operación es válida y falla al ejecutarse (sin sesión, sin permiso,
datos inválidos o recurso inexistente), la respuesta es HTTP 200 y el fallo
aparece en `errors`, con un código en `extensions.code`:

```json
{
  "errors": [
    {
      "message": "Necesitás iniciar sesión.",
      "path": ["pedidos"],
      "extensions": { "code": "UNAUTHENTICATED" }
    }
  ],
  "data": null
}
```

| Código | HTTP | Significado |
|---|---|---|
| `UNAUTHENTICATED` | 200 | No hay sesión válida, o usuario y contraseña incorrectos en `login`. |
| `FORBIDDEN` | 200 | Hay sesión, pero el rol no alcanza. |
| `BAD_USER_INPUT` | 200 | Datos rechazados por la validación (por ejemplo, cantidad fuera de 1–20). |
| `NOT_FOUND` | 200 | El recurso pedido no existe. |
| `TOO_MANY_REQUESTS` | 200 / 400 | 200 al superar los intentos de `login`; 400 si la operación supera alias, paginación o costo y se rechaza antes de ejecutarse. |
| `BAD_USER_INPUT` | 400 | Variables que no coinciden con el tipo declarado. |
| `GRAPHQL_PARSE_FAILED` / `GRAPHQL_VALIDATION_FAILED` | 400 | Sintaxis inválida, campo inexistente o profundidad mayor a 6. |

Por eso un cliente no debe mirar solo el código HTTP: aun con 200 tiene que
revisar si la respuesta trae `errors`.

### Sesión y roles

`login` crea la sesión y devuelve la cookie `sid` (`HttpOnly`,
`SameSite=Lax`, `Secure` en producción). El navegador la reenvía sola en las
siguientes peticiones del mismo origen. Con `curl` hay que guardarla y
reenviarla:

```bash
curl -s -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"operationName":"IniciarSesion","query":"mutation IniciarSesion($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { usuario rol } }","variables":{"usuario":"<usuario>","contrasena":"<contraseña>"}}' \
  http://localhost:8080/graphql

curl -s -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"operationName":"QuienSoy","query":"query QuienSoy { yo { usuario rol } }","variables":{}}' \
  http://localhost:8080/graphql
```

Los roles son `ADMIN`, `BARISTA`, `MOZO` y `CLIENTE`. En las tablas
siguientes, "Pública" significa que no requiere sesión. El campo
`Pedido.cliente` y la relación `Mesa.pedidos` devuelven `FORBIDDEN` si quien
consulta no es `ADMIN`, `BARISTA` ni `MOZO` (S30).

### Consultas

| Operación | Rol |
|---|---|
| `yo` | Pública (devuelve `null` sin sesión) |
| `productos`, `producto`, `variedades`, `mesas`, `resenas` | Pública |
| `pedido(id)` | Pública (seguimiento) |
| `pedidos` | `ADMIN`, `BARISTA`, `MOZO` |
| `usuarios`, `usuariosPaginados`, `productosAdmin`, `variedadesAdmin` | `ADMIN` |
| `facturacion`, `cantidadVendidaPorTipo`, `masVendido`, `ticketPromedio`, `ventasPorVariedad`, `reportePorOrigen` | `ADMIN` |

```graphql
query Catalogo($filtro: FiltroProductos, $limit: Int, $offset: Int) {
  productos(filtro: $filtro, limit: $limit, offset: $offset) {
    id tipo nombre tamanio gramosCafe precio
    variedad { nombre }
  }
}
```

```json
{ "filtro": { "tipo": "EXPRESO", "precioMax": 5000 }, "limit": 10, "offset": 0 }
```

```graphql
query DetalleProducto($id: ID!) {
  producto(id: $id) { id nombre descripcion precio variedad { nombre descripcion } }
}
```

```json
{ "id": "1" }
```

```graphql
query Origenes { variedades { nombre descripcion } }

query Mesas($limit: Int) { mesas(limit: $limit) { id numero } }

query Resenas($limit: Int, $offset: Int) {
  resenas(limit: $limit, offset: $offset) { id autor texto puntaje creadaEn }
}
```

```graphql
query Seguimiento($id: ID!) {
  pedido(id: $id) {
    id estado total creadoEn
    mesa { numero }
    items { cantidad subtotal producto { nombre } }
  }
}
```

```json
{ "id": "12" }
```

```graphql
query ColaDePedidos($estado: EstadoPedido, $mesaId: Int, $limit: Int) {
  pedidos(estado: $estado, mesaId: $mesaId, limit: $limit) {
    id estado total creadoEn cliente
    mesa { numero }
    items { cantidad producto { nombre } }
  }
}
```

```json
{ "estado": "PENDIENTE", "limit": 20 }
```

Consultas de administración (`ADMIN`):

```graphql
query Usuarios($limit: Int, $offset: Int) {
  usuariosPaginados(limit: $limit, offset: $offset) { id usuario rol nombre }
}

query ProductosAdministrados($activo: Boolean, $limit: Int) {
  productosAdmin(activo: $activo, limit: $limit) {
    id nombre tipo variedad tamanio gramosCafe activo precioBase precioPorGramo precio
  }
}

query Reportes {
  facturacion { facturado pedidos }
  cantidadVendidaPorTipo { tipo unidades }
  masVendido { id nombre tipo unidades }
  ticketPromedio { promedio }
}

query VentasDeUnOrigen($variedad: String!) {
  ventasPorVariedad(variedad: $variedad) { variedad nombre unidades total }
}

query ReportePorOrigen($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}
```

`usuarios` y `variedadesAdmin` se consultan igual, sin argumentos.

### Mutaciones

| Operación | Rol |
|---|---|
| `login`, `logout`, `crearPedido` | Pública |
| `crearResena` | Cualquier sesión (el autor sale de la sesión) |
| `cambiarEstadoPedido` | `ADMIN`, `BARISTA` |
| `eliminarResena` y todas las de administración | `ADMIN` |

```graphql
mutation IniciarSesion($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol nombre }
}

mutation CerrarSesion { logout }
```

```graphql
mutation EnviarPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id estado total
    items { cantidad subtotal producto { nombre } }
  }
}
```

```json
{ "input": { "mesaId": 104, "items": [{ "productoId": "1", "cantidad": 2 }] } }
```

`mesaId` es el `id` de la mesa que devuelve `mesas` (por ejemplo, la mesa
número 4 tiene `id` 104), no su número. Sin `mesaId` el pedido es para
retirar; `cliente` es opcional (2 a 40 caracteres). Cada pedido
lleva entre 1 y 20 ítems, con cantidades de 1 a 20. El precio lo calcula el
servidor; el cliente nunca lo envía.

```graphql
mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}
```

```json
{ "id": "12", "estado": "EN_PREPARACION" }
```

```graphql
mutation PublicarResena($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
}

mutation BorrarResena($id: ID!) { eliminarResena(id: $id) }
```

```json
{ "texto": "Muy buen cortado.", "puntaje": 5 }
```

La reseña admite de 1 a 500 caracteres y un puntaje de 1 a 5.

Mutaciones de administración (`ADMIN`):

```graphql
mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
  cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol }
}

mutation EditarUsuario($usuarioId: ID!, $input: ActualizarUsuarioInput!) {
  actualizarUsuario(usuarioId: $usuarioId, input: $input) { id usuario nombre }
}

mutation NuevoProducto($input: ProductoAdministradoInput!) {
  crearProducto(input: $input) { id nombre tipo precio activo }
}

mutation EditarProducto($productoId: ID!, $input: ActualizarProductoInput!, $activo: Boolean) {
  actualizarProducto(productoId: $productoId, input: $input, activo: $activo) { id nombre precio activo }
}

mutation BajaProducto($productoId: ID!) {
  desactivarProducto(productoId: $productoId) { id activo }
}

mutation CambiarMiContrasena($nueva: String!) { cambiarContrasenaPropia(nueva: $nueva) }

mutation ProbarConexion($host: String!) { probarConexion(host: $host) }

mutation TokenParaImagenes { csrfTokenImagenes }
```

```json
{
  "input": {
    "nombre": "Cortado",
    "tipo": "EXPRESO",
    "variedad": "Colombia",
    "tamanio": "Pocillo",
    "gramosCafe": 18,
    "precioBase": "1500",
    "precioPorGramo": "100"
  }
}
```

Un `ADMIN` no puede cambiar su propio rol con `cambiarRol`.

### Excepciones REST

| Ruta | Uso |
|---|---|
| `GET /api/salud` | Estado del servicio, sin sesión. Lo usa el healthcheck de Docker. |
| `POST /api/admin/imagenes` | Subida de imágenes de productos. Requiere sesión `ADMIN` y la cabecera `X-CSRF-Token` con el valor de `csrfTokenImagenes`. Acepta JSON `{ "nombre", "contenidoBase64" }` con PNG, JPG o WEBP de hasta 512 KB. |

La subida queda en REST porque GraphQL sobre JSON no tiene un mecanismo
estándar para archivos.

### Operaciones solo de prueba

`resetear` y `sembrar` existen únicamente en `src/graphql/schema.test.graphql`.
Las carga el entorno E2E descartable y exigen el token de fixtures (ver
[Entorno E2E descartable](#entorno-e2e-descartable-e03)). No forman parte de la
API de producción.

## Testing

Usá Node.js 22.20 o superior dentro de la serie 22, o Node.js 24+, y ejecutá
`npm ci --no-audit --no-fund` desde la raíz. Las suites HTTP y de seguridad
usan PostgreSQL **16** en loopback. Las pruebas de migración de F04 también
requieren `pg_config` apuntando a PostgreSQL 16, con `initdb`, `pg_ctl` y
`psql` disponibles en su directorio de binarios. Vitest debe ejecutarse como
usuario sin privilegios de sistema para que pueda iniciar sus clústeres temporales.

### P04 nuevo con F04

Con PostgreSQL 16 activo, elegí el puerto de la instancia de prueba y usá
su rol de preparación autorizado. En Linux, este ejemplo usa el administrador
local `postgres` y el puerto 5432. Ejecutá el bloque desde la raíz del repositorio.

```bash
puerto_p04=5432
export ORIGEN_TEST_DB_PASSWORD=$(openssl rand -hex 24)
sudo -u postgres env ORIGEN_TEST_DB_PASSWORD="$ORIGEN_TEST_DB_PASSWORD" \
  psql -X -p "$puerto_p04" -d postgres -f tests/db/preparar.sql &&
export TEST_DATABASE_URL="postgresql://origen_test_app:$ORIGEN_TEST_DB_PASSWORD@127.0.0.1:$puerto_p04/origen_test"
unset ORIGEN_TEST_DB_PASSWORD
```

El script crea la base dedicada `origen_test` y el rol `origen_test_app`, y
aplica la migración F04. Si cualquiera de esos nombres ya existe en la
instancia, se detiene. La variable exportada basta para ejecutar los tests
desde la misma terminal. Vitest también puede leer una URL propia desde
`.env.test`, si se prefiere conservarla localmente.

#### P04 nuevo en Windows (PowerShell)

Con el instalador oficial, PostgreSQL 16 queda como servicio y sus binarios en
`C:\Program Files\PostgreSQL\16\bin`. Antes de preparar nada, comprobá el
servicio, la versión y el puerto efectivo; no asumas el 5432 ni el de otro
integrante.

```powershell
Get-Service *postgres*
$env:Path = "C:\Program Files\PostgreSQL\16\bin;$env:Path"
pg_config --version
psql -X -U postgres -h 127.0.0.1 -p 5432 -d postgres -c "SHOW port; SELECT version();"
```

`psql` pide la contraseña del administrador `postgres` definida al instalar;
no es la del rol de pruebas `origen_test_app`, que genera el bloque siguiente.
Ajustá `$puerto_p04` al puerto que informó `SHOW port`.

```powershell
$puerto_p04 = 5432
$b = New-Object byte[] 24
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
$env:ORIGEN_TEST_DB_PASSWORD = -join ($b | ForEach-Object { $_.ToString('x2') })
psql -X -U postgres -h 127.0.0.1 -p $puerto_p04 -d postgres -f tests/db/preparar.sql
if ($LASTEXITCODE -eq 0) {
  $env:TEST_DATABASE_URL = "postgresql://origen_test_app:$($env:ORIGEN_TEST_DB_PASSWORD)@127.0.0.1:$puerto_p04/origen_test"
}
Remove-Item Env:ORIGEN_TEST_DB_PASSWORD
```

Si el script informa que los nombres ya existen, no lo repitas: revisá primero
si `origen_test` es un P04 previo (comentario `cafeteria-origen:testing`) y,
en ese caso, seguí con la actualización de la sección siguiente.

### Actualizar un P04 existente a F04

Confirmá que tenés autorización para actualizar esa base dedicada de pruebas.
Conservá sus credenciales y el mismo `TEST_DATABASE_URL` o `.env.test`.
Desde la raíz del repositorio, ejecutá la migración con el rol de preparación.

```bash
puerto_p04=5432
p04_admin=(sudo -u postgres psql -X -p "$puerto_p04")
"${p04_admin[@]}" -d origen_test -f tests/db/actualizar-f04.sql
```

El mismo script se invoca al preparar un P04 nuevo. Verifica PostgreSQL 16,
la marca de P04 y el rol de pruebas antes de aplicar cambios. Reutiliza
la reserva de las suites HTTP y solo aplica `001-f04-mesas` si aún falta en
el registro de migraciones. Conserva las filas del TP4 y se detiene ante
fechas incompatibles. El inventario habilitado es `101/1` a `110/10`. El
script agrega la mesa `199/99` deshabilitada como fixture, o verifica que la
fila existente conserva esos atributos. El rol operativo mantiene el acceso
DML a las tablas de fixtures y el uso de sus secuencias. Sobre `mesas` solo
recibe `SELECT` y conserva la restricción de DDL.

### Instancia descartable para reproducir cualquiera de los recorridos

Si necesitás aislarte del PostgreSQL existente, podés iniciar un clúster
nativo temporal de la misma versión. Verificá que el puerto elegido esté libre.
El siguiente ejemplo usa un socket privado para el rol de preparación y
SCRAM para la conexión TCP del rol de pruebas.

```bash
puerto_p04=55404
ss -ltn
p04_temporal=$(mktemp -d)
bin_pg16=$(pg_config --bindir)
"$bin_pg16/initdb" -D "$p04_temporal/datos" -U preparador \
  --auth-local=trust --auth-host=scram-sha-256 --encoding=UTF8 --no-locale
"$bin_pg16/pg_ctl" -D "$p04_temporal/datos" -l "$p04_temporal/postgres.log" \
  -o "-h 127.0.0.1 -p $puerto_p04 -k $p04_temporal" -w start
p04_admin=(psql -X -h "$p04_temporal" -p "$puerto_p04" -U preparador)
```

Para un P04 nuevo en esa instancia, usá este bloque en lugar del que invoca
`sudo`.

```bash
export ORIGEN_TEST_DB_PASSWORD=$(openssl rand -hex 24)
"${p04_admin[@]}" -d postgres -f tests/db/preparar.sql &&
export TEST_DATABASE_URL="postgresql://origen_test_app:$ORIGEN_TEST_DB_PASSWORD@127.0.0.1:$puerto_p04/origen_test"
unset ORIGEN_TEST_DB_PASSWORD
```

Para un P04 anterior que ya exista en la instancia, conservá la URL del rol
operativo y ejecutá las actualizaciones, en orden, con ese mismo `p04_admin`.
Cada script aplica su migración solo si todavía no está registrada.

```bash
"${p04_admin[@]}" -d origen_test -f tests/db/actualizar-f04.sql
"${p04_admin[@]}" -d origen_test -f tests/db/actualizar-f06.sql
```

`actualizar-f06.sql` agrega la restricción de estados de pedido de F06. Si la
base tiene pedidos con estados fuera de los cinco del contrato, se detiene sin
modificar datos e informa la cantidad.

### Ejecutar las pruebas

Con el P04 preparado o actualizado, el banco verifica el destino, serializa
las suites HTTP y limpia sus datos de prueba por archivo. Las suites crean
su propio directorio temporal de uploads.

```bash
npm test
npm run test:seguridad
npm run check:security
npm run typecheck
```

| Script | Qué hace | ¿Necesita PostgreSQL? |
|---|---|---|
| `npm run codegen` | Regenera los tipos de `src/graphql/generated/` desde `src/graphql/schema.graphql`. | No |
| `npm run typecheck` | `tsc --noEmit` con TypeScript estricto. | No |
| `npm run check:security` | Checklist estático de los controles de seguridad. | No |
| `npm test` | Proyectos Vitest `unitarios`, `resolvers`, `http` y `e03`. | Sí (P04 y binarios de PostgreSQL 16) |
| `npm run test:seguridad` | Proyectos `seguridad` y `seguridad-graphql` (TP4 y S25–S32). | Sí |
| `npm run test:todo` | Todos los proyectos de Vitest en una corrida. | Sí |
| `npm run test:e2e` | Recorridos Playwright (ver E03/E05). | Sí (clúster descartable propio) |
| `npm run test:smoke:docker` | Smoke contra el contenedor (`vitest.smoke.config.mts`). | Docker en ejecución |

Después de `npm run codegen`, `git diff src/graphql/generated` debe quedar
vacío. En Windows con `core.autocrlf=true`, Git puede listar esos archivos
como modificados solo por fin de línea; `git diff --ignore-cr-at-eol` lo
confirma y `git checkout -- src/graphql/generated` los restaura.

`npm test` corre los unitarios y las pruebas funcionales. Para ejecutar
también las regresiones de seguridad en una sola corrida, usá
`npm run test:todo`. La configuración de Vitest distingue los casos nuevos
en `tests/unit/`, `tests/resolvers/` y `tests/integration/`. El entorno
Docker de desarrollo conserva su base y sus credenciales.

Si usaste el clúster descartable, cerralo al terminar con
`"$bin_pg16/pg_ctl" -D "$p04_temporal/datos" -w stop -m fast`.

### Entorno E2E descartable (E03)

Desde la raíz, usá la versión de Node.js indicada arriba y agregá el directorio
de binarios de PostgreSQL 16 al `PATH`. Comprobá `pg_config --version` y
`pg_config --bindir`. El lanzador usa los binarios nativos `initdb`, `pg_ctl`
y `psql` de esa instalación y provisiona P04 con `tests/db/preparar.sql`.
Usa directorios temporales, credenciales efímeras y un puerto TCP local propio
para cada corrida. El helper requiere que el usuario del sistema pueda iniciar
un clúster local de PostgreSQL.

En el setup compartido, importar `iniciarEntornoE2E` de
`tests/fixtures/entorno-e2e.ts` y llamarlo una vez por corrida. Devuelve
`{ baseURL, tokenFixtures, cerrar }` tras comprobar `GET /api/salud`. El
lanzador ejecuta `node --import tsx src/server.ts` como proceso hijo con
`NODE_ENV=test`, la conexión descartable y `E2E_FIXTURES_TOKEN`. El
servidor comprueba el destino efectivo antes de escuchar en un puerto
efímero de `127.0.0.1` y omite la carga demo.

Antes de cada recorrido, usar el cliente HTTP del ejecutor contra
`${baseURL}/graphql`. Enviar POST JSON del mismo origen con
`X-E2E-Fixtures-Token` igual a `tokenFixtures`, primero con
`mutation PrepararReset { resetear }` y luego con
`mutation PrepararSeed { sembrar }`. En cada respuesta comprobar HTTP 200,
ausencia de `errors` y el campo correspondiente en `true`. Las dos
mutaciones confirman por separado. Si una respuesta es incierta, repetir
el par completo antes de continuar.

El catálogo usa los productos TP4. Las cuentas de fixture son
`e2e_cliente` / `cliente-e03-solo-test` y
`e2e_barista` / `barista-e03-solo-test`. Los casos crean sus pedidos por
la API. El token de preparación queda en el ejecutor. Las páginas usan el
login habitual. Cada corrida usa una instancia y una base propias, con un
caso a la vez y las peticiones del caso anterior ya terminadas.

Al finalizar, esperar `cerrar()` en el teardown común. Se puede invocar
más de una vez. El helper detiene la API y el clúster, y retira sus
temporales. También ejecuta ese cierre si el arranque queda a medias. Si
no se confirma el cierre de PostgreSQL, el error informa el directorio
del clúster descartable para su recuperación. E04 y E05 mantienen una
única configuración Playwright que consume este contrato.

### Recorridos E2E con Playwright (E05)

Instalá una sola vez el navegador con `npx playwright install chromium`; queda
fuera del repositorio. Con los requisitos de E03 cumplidos, ejecutá
`npm run test:e2e`. El setup global (`tests/e2e/preparacion-global.ts`) llama a
`iniciarEntornoE2E()` una vez por corrida y lo cierra al terminar. Los fixtures
de `tests/e2e/fixtures.ts` ejecutan `resetear` y `sembrar` antes de cada caso y
fallan si el navegador registra errores de consola, de página, de CSP o
respuestas 5xx de `/graphql`. Hay un solo worker y Chromium. Si un caso falla,
la traza queda en `test-results/` (ignorado por Git) y se abre con
`npx playwright show-trace <ruta>/trace.zip`. Los recorridos nuevos (por ejemplo
E04) agregan su `tests/e2e/*.spec.ts` e importan `test` y `expect` de
`./fixtures`.

## Desarrollo con OpenSpec

Instalá OpenSpec 1.16.1 como herramienta de desarrollo con Node.js 22.12 o superior:

```bash
npm install --global @fission-ai/openspec@1.16.1
openspec --version
openspec list
```

El repositorio incluye la configuración en `openspec/config.yaml` y las reglas compartidas en [`AGENTS.md`](AGENTS.md). Codex descubre las skills en `.agents/skills/` al abrir la raíz del repositorio.

1. Creá la rama de tarea desde `dev` actualizado.
2. Prepará la propuesta, el diseño, la especificación y las tareas con OpenSpec. En Codex usá `$openspec-propose`. Validá el cambio con `openspec validate <id-del-cambio> --strict` y abrí el PR de especificación hacia `dev`.
3. Con la especificación aprobada, registrá las pruebas y la implementación en commits separados. Conservá el RED real cuando corresponda y verificá el GREEN antes de abrir el PR de implementación hacia `dev`.
4. `master` es la rama estable. El PR final integra `dev` hacia `master`.

[Guía de OpenSpec 1.16.1](https://github.com/Fission-AI/OpenSpec/blob/v1.16.1/docs/cli.md).
