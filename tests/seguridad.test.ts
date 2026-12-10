import { beforeAll, test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as db from '../src/db';
import { agente, prepararBase } from './helpers';

beforeAll(prepararBase);

test('la aplicación NO se conecta con un superusuario de la base', async () => {
  const { rows } = await db.query(
    `SELECT current_user AS usuario,
            (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS es_superusuario`
  );
  assert.equal(
    rows[0].es_superusuario,
    false,
    `La aplicación se conecta como "${rows[0].usuario}", que es superusuario: usá el usuario origen_app con permisos reducidos (mínimos privilegios).`
  );
});

test('el cliente NO inserta datos con innerHTML', () => {
  const dir = path.join(__dirname, '..', 'src', 'public', 'js');
  const archivos = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));

  const conInnerHtml = [];
  for (const archivo of archivos) {
    const contenido = fs.readFileSync(path.join(dir, archivo), 'utf8');
    // Si el grupo usa una librería sanitizadora (DOMPurify), se acepta.
    if (/DOMPurify/i.test(contenido)) continue;
    if (/\.innerHTML\s*=/.test(contenido)) {
      conInnerHtml.push(`src/public/js/${archivo}`);
    }
  }

  assert.deepEqual(
    conInnerHtml,
    [],
    `Estos archivos siguen inyectando con innerHTML: ${conInnerHtml.join(', ')}. Usá textContent o document.createElement.`
  );
});

test('las contraseñas NO se guardan en texto plano', async () => {
  const { rows } = await db.query('SELECT username, password FROM usuarios');

  const enClaro = rows.filter(
    (u) => typeof u.password !== 'string' || !/^\$2[aby]\$\d{2}\$/.test(u.password)
  );

  assert.equal(
    enClaro.length,
    0,
    `Contraseñas sin hashear: ${enClaro.map((u) => u.username).join(', ')}. ` +
      'Usá bcryptjs (bcrypt.hash / bcrypt.compare). Si la base ya tenía las contraseñas en claro, ' +
      'regenerala con `docker compose down -v && docker compose up -d` o hacé que la carga inicial ' +
      'actualice los hashes.'
  );
});

test('el sitio envía cabeceras de seguridad', async () => {
  const res = await agente().get('/');
  const headers = res.headers;

  assert.ok(
    headers['content-security-policy'],
    'Falta la cabecera Content-Security-Policy (probá helmet con contentSecurityPolicy).'
  );
  assert.ok(
    /nosniff/i.test(headers['x-content-type-options'] || ''),
    'Falta X-Content-Type-Options: nosniff.'
  );
  assert.ok(
    headers['x-frame-options'] || /frame-ancestors/i.test(headers['content-security-policy'] || ''),
    'Falta la protección contra clickjacking (X-Frame-Options o frame-ancestors).'
  );
  assert.ok(headers['referrer-policy'], 'Falta la cabecera Referrer-Policy.');
});
