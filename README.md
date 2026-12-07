# Cafetería Origen

Aplicación para el trabajo final de Programación IV de UTN FRBB. El sitio permite consultar el catálogo, armar un pedido y publicar reseñas. El panel administrativo reúne los pedidos, productos, reportes y usuarios. La aplicación usa una API REST en Express 4 y TypeScript, una interfaz en JavaScript y PostgreSQL 16.

La base del proyecto está identificada por el tag `tp4-final`. Su [documentación histórica](docs/tp4/README.md) y su [informe](docs/tp4/informe/INFORME.md) quedan en `docs/tp4/`.

## Instalación y configuración

Para ejecutar la aplicación, usá Docker con Compose. Desde la raíz del repositorio, en una instalación nueva, copiá la plantilla:

```bash
cp .env.example .env
```

Completá `.env` con estos valores.

| Variable | Uso |
|---|---|
| `POSTGRES_PASSWORD` | Contraseña del administrador de PostgreSQL. |
| `DB_PASSWORD` | Contraseña del rol de aplicación `origen_app`. Usá un valor aleatorio distinto del anterior. |
| `APP_PORT` | Puerto publicado en el host. Usa 8080 por defecto. Si está ocupado, elegí un puerto libre. |
| `SESSION_SECRET` | Opcional. Si se configura, debe tener al menos 32 caracteres. |

Podés generar cada contraseña con `openssl rand -hex 32`. Mantené `.env` fuera de Git. Los scripts de inicialización de PostgreSQL se ejecutan cuando el volumen está vacío. Si ya existe un volumen, cambiar `.env` requiere actualizar las credenciales de la base por separado.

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

## Testing

Usá Node.js 22.20 o superior dentro de la serie 22, o Node.js 24+, y ejecutá
`npm ci`. Las suites de integración HTTP y seguridad usan PostgreSQL **16
nativo**, en loopback, con su propia base y rol. Los unitarios y el proyecto
reservado para tests de resolvers quedan separados de ese entorno.

Con PostgreSQL activo, ejecutá una vez el script de preparación como
administrador de esa instancia. El ejemplo usa el rol de sistema `postgres`
en Linux y el puerto nativo 5432. Si elegiste otro puerto, usá el mismo en
`psql` y en la URL de prueba.

```bash
clave_pruebas=$(openssl rand -hex 24)
sudo -u postgres env ORIGEN_TEST_DB_PASSWORD="$clave_pruebas" \
  psql -X -p 5432 -d postgres -f tests/db/preparar.sql &&
(umask 077; printf 'TEST_DATABASE_URL=postgresql://origen_test_app:%s@127.0.0.1:5432/origen_test\n' "$clave_pruebas" > .env.test)
unset clave_pruebas
```

El script reutiliza el esquema de la app y concede solo los permisos de
datos necesarios. Si los nombres de la base o el rol ya existen, se detiene
para preservar esos recursos. `.env.test` es local y se puede reemplazar por
la variable de entorno `TEST_DATABASE_URL`. El banco de pruebas verifica
el destino, limpia los fixtures por archivo y usa una carpeta temporal de
uploads. Las suites HTTP que comparten esa base se serializan.

Desde el host, con la base de pruebas activa:

```bash
npm test
npm run test:seguridad
npm run check:security
npm run typecheck
```

`npm test` corre los unitarios y las pruebas funcionales. Para ejecutar
también las regresiones de seguridad en una sola corrida, usá
`npm run test:todo`. La configuración de Vitest distingue los casos nuevos
en `tests/unit/`, `tests/resolvers/` y `tests/integration/`. El entorno
Docker de desarrollo conserva su base y sus credenciales.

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
