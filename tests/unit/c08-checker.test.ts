import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const tsx = createRequire(import.meta.url).resolve('tsx');

function ejecutar(raiz: string) {
  const salida = spawnSync(process.execPath, ['--import', tsx, 'scripts/check-security.ts'], {
    cwd: raiz, encoding: 'utf8',
  });
  expect(salida.error).toBeUndefined();
  return salida;
}

test('C08-CA-02 conserva los 37 controles críticos y las recomendaciones en la base', () => {
  const salida = ejecutar(process.cwd());
  expect(salida.status).toBe(0);
  expect(salida.stdout).toContain('(37/37)');
  expect(salida.stdout).toContain('2 control(es) recomendado(s)');
});

test.each([
  ['CSRF-01', 'src/app.ts', 'csrfPrevention: true', 'csrfPrevention: false'],
  ['AUTH-04', 'src/graphql/resolvers/Mutation.ts', 'await ejecutarIntentoLoginGraphQL<', 'await autenticar('],
  ['AUTH-14', 'src/graphql/resolvers/AdministracionConsultas.ts', "exigirRol(contexto, 'admin');", '// guarda retirado en fixture estática'],
  ['CFG-03', 'src/app.ts', "app.use('/api/_diagnostico', debugRoutes);", "app.use('/api/_diagnostico', debugRoutes);"],
  ['CFG-04', 'src/graphql/seguridad.ts', "message: 'Ocurrió un error interno.'", 'message: process.env.DB_PASSWORD'],
])('C08-CA-02 el checker detecta %s en la superficie efectiva', (id, archivo, vigente, variante) => {
  const temporal = mkdtempSync(join(tmpdir(), 'c08-checker-'));
  try {
    for (const fuente of ['src', 'scripts', 'docker', 'docker-compose.yml', 'Dockerfile', '.env.example', 'package.json']) {
      cpSync(fuente, join(temporal, fuente), { recursive: true });
    }
    const destino = join(temporal, archivo);
    const original = readFileSync(destino, 'utf8');
    if (id === 'CFG-03') {
      if (!original.includes(variante)) writeFileSync(destino, original + '\n' + variante + '\n');
    } else {
      expect(original).toContain(vigente);
      writeFileSync(destino, original.replaceAll(vigente, variante));
    }
    const salida = ejecutar(temporal);
    expect.soft(salida.status).toBe(1);
    expect(salida.stdout).toMatch(new RegExp('✘\\s+' + id));
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
});

test('C08-CA-02 el checker acepta el retiro del diagnóstico sin exigir el router legado', () => {
  const temporal = mkdtempSync(join(tmpdir(), 'c08-checker-'));
  try {
    for (const fuente of ['src', 'scripts', 'docker', 'docker-compose.yml', 'Dockerfile', '.env.example', 'package.json']) {
      cpSync(fuente, join(temporal, fuente), { recursive: true });
    }
    const archivo = join(temporal, 'src/app.ts');
    writeFileSync(archivo, readFileSync(archivo, 'utf8').replace(/^.*app\.use\('\/api\/_diagnostico'.*\n/m, ''));
    rmSync(join(temporal, 'src/routes/debug.routes.ts'), { force: true });
    const salida = ejecutar(temporal);
    expect(salida.stdout).toMatch(/✔\s+CFG-03/);
    expect(salida.stdout).toMatch(/✔\s+CFG-04/);
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
});
