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

Sobre una instancia local de prueba con su propia base, ejecutá las baterías del proyecto y el chequeo de tipos:

```bash
docker compose exec -T app npm test
docker compose exec -T app npm run test:seguridad
docker compose exec -T app npm run check:security
docker compose exec -T app npm run typecheck
```

Los primeros dos comandos ejecutan las pruebas funcionales y de seguridad. El tercero revisa el código y la configuración con el checklist estático. Las suites que usan PostgreSQL escriben datos de prueba, así que deben conectarse al volumen de la instancia de prueba.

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
