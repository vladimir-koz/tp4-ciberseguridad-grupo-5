import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

test('F01-CA-06 arranca la imagen fuera del cwd de la app y conserva GraphQL, sitio, panel, salud y cabeceras', async () => {
  const temporal = mkdtempSync(join(tmpdir(), 'origen-smoke-'));
  const proyecto = `origen-f01-${randomBytes(6).toString('hex')}`;
  const override = join(temporal, 'compose.yaml');
  const env = {
    ...process.env,
    POSTGRES_PASSWORD: randomBytes(24).toString('hex'),
    DB_PASSWORD: randomBytes(24).toString('hex'),
    SESSION_SECRET: randomBytes(32).toString('hex'),
  };
  function compose(argumentos: string[], timeout: number): string {
    return execFileSync('docker', [
      'compose', '--project-name', proyecto, '--env-file', '/dev/null',
      '-f', resolve('docker-compose.yml'), '-f', override, ...argumentos,
    ], { env, timeout, encoding: 'utf8' });
  }

  writeFileSync(override, [
    'services:',
    '  app:',
    '    working_dir: /tmp',
    '    command: ["node", "--import", "/app/node_modules/tsx/dist/loader.mjs", "/app/src/server.ts"]',
    '    environment:',
    '      NODE_ENV: production',
    '    ports: !override',
    '      - "127.0.0.1::3000"',
    '    volumes: !reset []',
    '',
  ].join('\n'));

  try {
    compose(['build', 'app'], 180_000);
    compose(['up', '-d', '--wait', '--wait-timeout', '90'], 100_000);
    const direccion = compose(['port', 'app', '3000'], 10_000).trim();
    expect(direccion).toMatch(/^127\.0\.0\.1:\d+$/);
    expect(compose(['exec', '-T', 'app', 'pwd'], 10_000).trim()).toBe('/tmp');
    const origen = `http://${direccion}`;
    const [sitio, panel, salud, graphql] = await Promise.all([
      fetch(`${origen}/`, { signal: AbortSignal.timeout(5_000) }),
      fetch(`${origen}/admin.html`, { signal: AbortSignal.timeout(5_000) }),
      fetch(`${origen}/api/salud`, { signal: AbortSignal.timeout(5_000) }),
      fetch(`${origen}/graphql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operationName: 'IdentidadActual', query: 'query IdentidadActual { yo { usuario } }' }),
        signal: AbortSignal.timeout(5_000),
      }),
    ]);
    expect(sitio.status).toBe(200);
    expect(await sitio.text()).toContain('<title>Origen');
    expect(panel.status).toBe(200);
    expect(await panel.text()).toContain('<title>Panel');
    expect(salud.status).toBe(200);
    expect(await salud.json()).toMatchObject({ ok: true, servicio: 'cafeteria-origen', hora: expect.any(String) });
    expect.soft(graphql.status, 'La imagen debe ejecutar POST /graphql desde otro cwd').toBe(200);
    const respuestas = graphql.ok ? [sitio, panel, salud, graphql] : [sitio, panel, salud];
    for (const respuesta of respuestas) {
      expect(respuesta.headers.get('content-security-policy')).toContain("default-src 'self'");
      expect(respuesta.headers.get('x-content-type-options')).toBe('nosniff');
      expect(respuesta.headers.get('strict-transport-security')).toMatch(/^max-age=\d+/);
    }
    if (graphql.ok) expect(await graphql.json()).toEqual({ data: { yo: null } });
  } finally {
    try {
      // El nombre aleatorio aísla el volumen y los contenedores de los proyectos existentes.
      compose(['down', '--volumes', '--remove-orphans'], 30_000);
    } finally {
      rmSync(temporal, { recursive: true, force: true });
    }
  }
});
