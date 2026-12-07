import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

test('F01-CA-04 regenera tipos reproducibles y verifica TypeScript estricto', () => {
  const manifiesto = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string | undefined>;
  };
  expect(manifiesto.scripts.codegen, 'El proyecto todavía no ofrece npm run codegen').toEqual(expect.any(String));

  const generado = 'src/graphql/generated/resolvers-types.ts';
  const temporal = mkdtempSync(join(tmpdir(), 'origen-codegen-'));
  try {
    for (const ruta of ['package.json', 'codegen.ts', 'tsconfig.json', 'src']) {
      cpSync(ruta, join(temporal, ruta), { recursive: true });
    }
    symlinkSync(resolve('node_modules'), join(temporal, 'node_modules'), 'dir');
    rmSync(join(temporal, generado), { force: true });
    execFileSync('npm', ['run', 'codegen'], { cwd: temporal, timeout: 30_000 });
    const primera = readFileSync(join(temporal, generado));
    execFileSync('npm', ['run', 'codegen'], { cwd: temporal, timeout: 30_000 });
    expect(readFileSync(join(temporal, generado))).toEqual(primera);
    expect(readFileSync(generado)).toEqual(primera);
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }

  const configuracion = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
  expect(configuracion.error).toBeUndefined();
  const opciones = ts.parseJsonConfigFileContent(configuracion.config, ts.sys, process.cwd(), undefined, 'tsconfig.json');
  expect(opciones.options.strict).toBe(true);
  expect(() => execFileSync('npm', ['run', 'typecheck'], { timeout: 30_000 })).not.toThrow();

  const archivos = ['src/app.ts', 'src/server.ts', 'src/db.ts', 'codegen.ts',
    ...ts.sys.readDirectory('src/graphql', ['.ts'], ['**/generated/**'])];
  for (const archivo of archivos.filter((ruta) => existsSync(ruta))) {
    const fuente = ts.createSourceFile(archivo, readFileSync(archivo, 'utf8'), ts.ScriptTarget.Latest);
    const ubicaciones: number[] = [];
    function inspeccionar(nodo: ts.Node): void {
      if (nodo.kind === ts.SyntaxKind.AnyKeyword) {
        ubicaciones.push(fuente.getLineAndCharacterOfPosition(nodo.getStart(fuente)).line + 1);
      }
      ts.forEachChild(nodo, inspeccionar);
    }
    inspeccionar(fuente);
    expect(ubicaciones, archivo).toEqual([]);
  }
}, 100_000);
