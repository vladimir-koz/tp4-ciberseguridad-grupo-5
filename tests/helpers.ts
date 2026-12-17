import request from 'supertest';
import bcrypt from 'bcryptjs';
import { crearAplicacion } from '../src/app';
import { afterAll, beforeAll } from 'vitest';
import * as db from '../src/db';
import { inicializarBase } from '../src/inicializar';
import type { Rol } from '../src/tipos';

let app: Awaited<ReturnType<typeof crearAplicacion>>['app'];
beforeAll(async () => { const instancia = await crearAplicacion(); app = instancia.app; cerrar = instancia.cerrar; });
let cerrar: (() => Promise<void>) | undefined;
afterAll(async () => { await cerrar?.(); });

/** Agente de supertest (conserva las cookies entre peticiones). */
export type Agente = ReturnType<typeof request.agent>;

/** Carga datos iniciales únicamente en la base de pruebas preparada. */
export async function prepararBase(): Promise<void> {
  await inicializarBase();
}

export function agente(): Agente {
  return request.agent(app);
}

/** Inicia sesión por la misma fachada GraphQL de producción. */
export async function login(agenteHttp: Agente, username: string, password: string) {
  return agenteHttp.post('/graphql').send({
    operationName: 'AccesoFixture',
    query: 'mutation AccesoFixture($usuario:String!, $contrasena:String!) { login(usuario:$usuario, contrasena:$contrasena) { id usuario rol nombre } }',
    variables: { usuario: username, contrasena: password },
  });
}

/**
 * Crea un usuario de prueba con una contraseña conocida y verifica que se
 * pueda iniciar sesión con él.
 *
 * NO depende de las contraseñas de la carga inicial (que los alumnos pueden
 * cambiar) y, sobre todo, NO provoca un login fallido: el rate limiting
 * cuenta los intentos fallidos y bloquearía el resto de la suite.
 *
 * Para saber en qué formato guarda la app las contraseñas se mira la propia
 * tabla: si algún hash de bcrypt ($2a$ / $2b$ / $2y$) está guardado, la app
 * hashea y se inserta el hash; si no, se inserta el texto plano.
 *
 * En el resultado, `hash` indica si la aplicación guarda las contraseñas hasheadas.
 */
export async function crearUsuarioDePrueba(username: string, password: string, rol: Rol = 'barista') {
  const { rows: muestra } = await db.query(
    "SELECT password FROM usuarios WHERE password LIKE '$2%' LIMIT 1"
  );
  const usaHash = muestra.length > 0;

  let valor = password;
  if (usaHash) {
    valor = await bcrypt.hash(password, 12);
  }

  await db.query(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
    [username, valor, rol, 'Usuario de prueba']
  );

  const res = await login(agente(), username, password);
  const { rows } = await db.query('SELECT id FROM usuarios WHERE username = $1', [username]);

  const id: number | null = rows[0] ? rows[0].id : null;
  return { res, id, hash: usaHash };
}

/**
 * Devuelve la cabecera Set-Cookie cruda de una respuesta, tal cual la manda
 * el servidor (sirve para verificar las banderas de la cookie de sesión).
 */
export function cookieCruda(res: request.Response): string {
  const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
  if (!setCookie || !setCookie.length) return '';
  return setCookie[0];
}
