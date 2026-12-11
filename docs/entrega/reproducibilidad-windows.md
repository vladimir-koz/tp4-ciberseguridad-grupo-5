# L04 — Informe de reproducibilidad en Windows

**Integrante:** Luca Aversano
**Fecha:** 11/12/2026
**SHA probado:** `d3abdc6` (primera corrida, sin base) y `56810e2` (con P04; el código es el de `dev` + #90, solo cambia el README)

## Entorno

| Elemento | Valor |
|---|---|
| Sistema | Windows 11 Home 10.0.26200 |
| Shell | PowerShell 5.1 / Git Bash |
| Node.js | v22.23.3 (cumple `engines`: `^22.20.0 \|\| >=24.0.0`) |
| npm | 10.9.9 |
| Docker | 29.5.3, Docker Desktop iniciado para la segunda corrida |
| PostgreSQL | No instalado en el sistema. Para las suites se usaron los binarios portables oficiales **16.16** (zip de EnterpriseDB), con un clúster descartable en `127.0.0.1:55404` que después se apagó y se borró. |
| OpenSpec | No instalado |
| Git | `core.autocrlf=true` |

## Comandos ejecutados

| Comando | Resultado |
|---|---|
| `npm ci --no-audit --no-fund` | OK, exit 0. 628 paquetes. Avisos de deprecación (Apollo Server 4 EOL, `uuid@9`, `@graphql-tools/prisma-loader`). |
| `npm run codegen` | OK, exit 0. Git muestra los dos archivos de `src/graphql/generated/` modificados, pero `git diff --ignore-cr-at-eol` queda vacío: solo cambian los fines de línea. |
| `npm run typecheck` | OK, exit 0. |
| `npm run check:security` | OK, exit 0. 37/37 controles críticos; 2 recomendados pendientes. |
| `docker compose config -q` (con variables de prueba) | OK, exit 0. |
| `npx vitest run --project unitarios --project resolvers` | exit 1. 48 archivos: 36 OK, 12 fallan. 383 casos: 366 OK, 17 fallan. |
| Bloque PowerShell de P04 del README (con `-U preparador` y puerto 55404) | OK, exit 0. Verificado: comentario `cafeteria-origen:testing`, `origen_test_app` sin superusuario ni CREATEDB, migraciones `001-f04-mesas` y `002-f06-estados`. |
| `npm test` (con `TEST_DATABASE_URL` del P04) | exit 1. 79 archivos: 74 OK, 5 fallan. 706 casos: **694 OK, 12 fallan**. Todas las fallas son de Windows (ver abajo). |
| `npm run test:seguridad` | exit 1. 45 archivos: 43 OK, 2 fallan. 448 casos: **440 OK, 8 fallan**. Son `c05-panel-admin` y `c08-checker`, los mismos defectos de Windows. |
| `npx playwright install chromium` | OK, exit 0. |
| `npm run test:e2e` (`9d09af5`, con PostgreSQL 16.16 en el PATH) | **OK, exit 0. 6 de 6 recorridos aprobados** (E05-CA-01 y CA-02, E04-CA-01 a CA-03, C06-CA-08) en 34,4 s. El lanzador de E03 ya contempla `win32`. Solo apareció un aviso de Node por `NO_COLOR`/`FORCE_COLOR`, que no afecta. |
| `docker compose -p origen-l04 --env-file <archivo temporal> up -d --build --wait` (`9d09af5`, `APP_PORT=8091`) | **OK, exit 0.** `db` y `app` en estado *healthy*. Se usó un proyecto Compose aparte para no tocar la stack y el volumen de desarrollo ya existentes (`tp4-ciberseguridad-grupo-5_datos_origen`). |
| Prueba manual contra `127.0.0.1:8091` | `GET /api/salud` → 200 `{"ok":true,...}`. `query Origenes` → 200 con Brasil, Colombia y Etiopía. `query QuienSoy` sin cookie → 200 `{"yo":null}`. `GET /graphql` → 405. `GET /` → 200. |
| `docker compose -p origen-l04 down -v` | OK. Se borraron solo el volumen y la red de `origen-l04`. |
| `npm run test:smoke:docker` | No ejecutado. Para no arriesgar la stack existente, se reemplazó por la prueba manual anterior. |

## Fallas de los proyectos sin base de datos

### Con P04: todas las pruebas que dependen de la base pasan

Las fallas de la primera corrida por `TEST_DATABASE_URL` (`f01-sesion`, `f06-cola`, `f07-resenas`, `f08-identidad`, `f10-loaders`, `s25-introspeccion` y `s30-autorizacion-campo`) desaparecieron con P04. Solo quedan las fallas de Windows.

### Primera corrida, sin PostgreSQL (referencia)

- `f01-sesion`, `f06-cola`, `f07-resenas`, `f08-identidad`, `f10-loaders`, `s25-introspeccion`, `s30-autorizacion-campo`: `TEST_DATABASE_URL debe apuntar a origen_test con origen_test_app...`.
- `f04-migracion` (CA-08 y CA-12): `spawnSync pg_config ENOENT`.

Hay que volver a correrlas con P04 antes de sacar conclusiones.

### Defectos propios de Windows (reproducibles, para revisar)

1. **`tests/unit/c08-checker.test.ts`** (7 casos de C08-CA-02).
   - Síntoma: `stdout` vacío y `status` 1.
   - Causa reproducida: el test lanza `node --import <ruta absoluta de tsx>`. En Windows la ruta es `C:\...`, y Node responde `ERR_UNSUPPORTED_ESM_URL_SCHEME ... Received protocol 'c:'`.
   - Posible corrección: pasar `pathToFileURL(tsx).href` a `--import`.
   - Nota: `npm run check:security` funciona, porque usa `--import tsx` por nombre de paquete.
2. **`tests/unit/c05-panel-admin.test.ts`** (C05-CA-03).
   - Síntoma: `Cannot read properties of undefined (reading 'split')`.
   - Causa probable: con `core.autocrlf=true`, el `design.md` archivado queda con CRLF. El test corta por la cadena exacta `` ```graphql\n ``, que no aparece.
   - Posible corrección: normalizar `\r\n` antes de cortar, o agregar `.gitattributes` con `eol=lf` para `*.md`.
3. **`tests/unit/f01-codegen.test.ts`** (F01-CA-04).
   - Síntoma: `EPERM: operation not permitted, symlink ... node_modules`.
   - Causa: `symlinkSync(..., 'dir')` requiere permisos de administrador o el modo desarrollador de Windows.
   - Posible corrección: usar `'junction'` en Windows, que no requiere privilegios.

4. **`tests/resolvers/f04-migracion.test.ts`** (F04-CA-08 y CA-12).
   - Síntoma: `pg_ctl: no se pudo iniciar el servidor`.
   - Causa: el test levanta su clúster temporal con `-c listen_addresses='' -c unix_socket_directories=<temp>`, es decir, solo con socket Unix. PostgreSQL en Windows no arranca así.
   - Posible corrección: en Windows, escuchar en `127.0.0.1` con un puerto libre.
5. **`tests/integration/f01-ciclo-de-vida.test.ts`** (F01-CA-09).
   - Síntoma: no se registran `http-cerrado`, `apollo-cerrado` ni `pool-cerrado`.
   - Causa: el test envía `SIGTERM` al proceso hijo, pero en Windows `process.kill(pid, 'SIGTERM')` termina el proceso sin ejecutar el manejador.
   - Es una limitación de la plataforma, no de la app. Posible corrección: omitir el caso en `win32` (`test.skipIf`) y verificarlo en Linux o en Docker.

Resumen: con P04, las 20 fallas de las dos suites se explican por estos 5 defectos de portabilidad. No apareció ninguna falla de lógica de la aplicación.

No modifiqué el código ni las pruebas: las correcciones quedan a criterio del responsable.

## Revisión del README

- Bloques de Linux: correctos, pero no aplican tal cual en PowerShell (`sudo`, `export`, `mktemp`, `ss`).
- PR #90: agregó los equivalentes de PowerShell para `.env`, la generación de contraseñas y la preparación de P04.
- Ya verificado: el bloque de generación de contraseñas con `RandomNumberGenerator` produce 64 caracteres hex.
- Verificado: el bloque PowerShell de P04, con un clúster portable PostgreSQL 16.16.

## Conclusión

En Windows 11, el proyecto se instala, compila, levanta con Docker y pasa los E2E siguiendo el README. Las 20 fallas de Vitest vienen de 5 tests que no son portables a Windows, no de la aplicación.

## Pendiente para cerrar L04

1. Opcional: que alguien con Linux confirme que los 5 casos marcados como defectos de Windows pasan en Linux.
