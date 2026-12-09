import bcrypt from 'bcryptjs';
import type { PoolClient } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import * as db from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import * as usuarios from '../../src/services/usuarios.service';
import {
  claveF09, clienteF09, cookiesF09, cuentaF09, erroresF09, graphqlF09, identidadF09, loginF09,
  loginGraphQLF09, tokenRestF09, type ClienteF09,
} from '../fixtures/f09-http';

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let admin: ClienteF09;
type Cuenta = Awaited<ReturnType<typeof cuentaF09>>;
let administrador: Cuenta;
let destino: Cuenta;
let ajena: Cuenta;
let siguiente = 0;

const cambiarRol = `mutation PruebaF09($id: ID!, $rol: Rol!) { cambiarRol(usuarioId: $id, rol: $rol) { id usuario rol nombre } }`;
const editar = `mutation PruebaF09($id: ID!, $input: ActualizarUsuarioInput!) { actualizarUsuario(usuarioId: $id, input: $input) { id usuario rol nombre } }`;
const contrasenaPropia = 'mutation PruebaF09($nueva: String!) { cambiarContrasenaPropia(nueva: $nueva) }';

beforeAll(async () => { aplicacion = await crearAplicacion(); });
beforeEach(async () => {
  await db.query('DELETE FROM usuarios');
  const sufijo = ++siguiente;
  administrador = await cuentaF09('f09_admin_' + sufijo, 'admin', 'Admin de fixture');
  destino = await cuentaF09('f09_destino_' + sufijo, 'cliente');
  ajena = await cuentaF09('f09_otra_' + sufijo, 'mozo');
  admin = await iniciar(administrador);
});
afterEach(() => {
  vi.restoreAllMocks();
  sesiones.clear();
});
afterAll(async () => { await aplicacion?.cerrar(); });

async function iniciar(cuenta: Cuenta, graphql = false): Promise<ClienteF09> {
  const agente = clienteF09(aplicacion.app);
  const res = await (graphql ? iniciarPorGraphQL(agente, cuenta) : loginF09(agente, cuenta.username));
  expect(res.status).toBe(200);
  expect(cookiesF09(res).some(cookie => cookie.startsWith('sid='))).toBe(true);
  return agente;
}

function iniciarPorGraphQL(agente: ClienteF09, cuenta: Cuenta, contrasena = claveF09) {
  return graphqlF09(agente, loginGraphQLF09, { usuario: cuenta.username, contrasena });
}

function cambiar(rol: string, id = String(destino.id)) {
  return graphqlF09(admin, cambiarRol, { id, rol });
}

async function fila(id: number) {
  const { rows: [cuenta] } = await db.query<Cuenta>(
    'SELECT id, username, rol, nombre, password FROM usuarios WHERE id = $1', [id],
  );
  return cuenta;
}

async function verificarRevocada(agente: ClienteF09) {
  expect((await graphqlF09(agente, identidadF09)).body).toEqual({ data: { yo: null } });
  expect((await agente.get('/api/auth/yo')).status).toBe(401);
}

test('F09-CA-01 la consulta de referencia se acota a 20 y las páginas mantienen el orden', async () => {
  for (let indice = 0; indice < 19; indice++) await cuentaF09('f09_pagina_' + indice, 'barista');
  const { rows: usuarios } = await db.query<{ id: number }>('SELECT id FROM usuarios ORDER BY id');
  const consulta = 'query PruebaF09 { usuarios { id } }';
  const pagina = 'query PruebaF09($limit: Int, $offset: Int) { usuariosPaginados(limit: $limit, offset: $offset) { id } }';
  const ids = usuarios.map(({ id }) => ({ id: String(id) }));
  const resultados = await Promise.all([
    graphqlF09(admin, consulta),
    graphqlF09(admin, pagina),
    graphqlF09(admin, pagina, { limit: null, offset: null }),
    graphqlF09(admin, pagina, { limit: 20, offset: 20 }),
    graphqlF09(admin, pagina, { limit: 20, offset: 40 }),
  ]);
  expect(resultados.map(res => res.body)).toEqual([
    { data: { usuarios: ids.slice(0, 20) } },
    { data: { usuariosPaginados: ids.slice(0, 20) } },
    { data: { usuariosPaginados: ids.slice(0, 20) } },
    { data: { usuariosPaginados: ids.slice(20) } },
    { data: { usuariosPaginados: [] } },
  ]);
});

test('F09-CA-02 contextos con sesión vencida o revocada quedan sin autorización', async () => {
  const vencidas = [...sesiones.values()];
  for (const sesion of vencidas) sesion.expiraEn = 0;
  const consulta = 'query PruebaF09 { usuarios { id } }';
  erroresF09(await graphqlF09(admin, consulta), 'UNAUTHENTICATED');
  const revocada = await iniciar(administrador);
  sesiones.clear();
  erroresF09(await graphqlF09(revocada, consulta), 'UNAUTHENTICATED');
});

test('F09-CA-03 el cambio confirmado revoca ambas sesiones, conserva otras y un login nuevo recibe el rol vigente', async () => {
  const primera = await iniciar(destino);
  const segunda = await iniciar(destino, true);
  const independiente = await iniciar(ajena);
  const respuesta = await cambiar('BARISTA');
  expect(respuesta.body).toEqual({ data: {
    cambiarRol: { id: String(destino.id), usuario: destino.username, rol: 'BARISTA', nombre: null },
  } });
  expect((await fila(destino.id)).rol).toBe('barista');
  await verificarRevocada(primera);
  await verificarRevocada(segunda);
  expect((await independiente.get('/api/auth/yo')).status).toBe(200);
  const nueva = await iniciar(destino, true);
  expect((await nueva.get('/api/auth/yo')).body.usuario.rol).toBe('barista');
});

test('F09-CA-03 repetir el mismo rol conserva las sesiones existentes', async () => {
  const activa = await iniciar(destino);
  const respuesta = await cambiar('CLIENTE');
  expect(respuesta.body.errors).toBeUndefined();
  expect(respuesta.body.data.cambiarRol.rol).toBe('CLIENTE');
  expect((await activa.get('/api/auth/yo')).body.usuario.rol).toBe('cliente');
});

test('F09-CA-03 conserva el rol y las sesiones si falla el commit', async () => {
  const activa = await iniciar(destino);
  const conectar = db.pool.connect.bind(db.pool);
  const cliente = await conectar();
  const original = cliente.query;
  const consulta = vi.spyOn(cliente, 'query').mockImplementation(new Proxy(original, {
    apply(fn, receptor, argumentos) {
      if (argumentos[0] === 'COMMIT') return Promise.reject(new Error('Fallo de commit de fixture'));
      return Reflect.apply(fn, receptor, argumentos);
    },
  }));
  const liberar = vi.spyOn(cliente, 'release');
  let utilizada = false;
  const poolConPromesas: { connect(): Promise<PoolClient> } = db.pool;
  const reservar = vi.spyOn(poolConPromesas, 'connect').mockImplementation(new Proxy(conectar, {
    apply(fn, receptor, argumentos) {
      if (argumentos.length === 0 && !utilizada) {
        utilizada = true;
        return Promise.resolve(cliente);
      }
      return Reflect.apply(fn, receptor, argumentos);
    },
  }));
  try {
    const resultado = await cambiar('BARISTA');
    erroresF09(resultado, 'INTERNAL_SERVER_ERROR');
    expect(consulta.mock.calls.some(([sql]) => sql === 'ROLLBACK')).toBe(true);
    expect((await fila(destino.id)).rol).toBe('cliente');
    expect((await activa.get('/api/auth/yo')).status).toBe(200);
  } finally {
    const liberada = liberar.mock.calls.length > 0;
    reservar.mockRestore();
    consulta.mockRestore();
    liberar.mockRestore();
    // En RED el resolver ausente puede dejar sin utilizar la conexión preparada.
    if (!liberada) {
      try {
        if (utilizada) await cliente.query('ROLLBACK');
      } finally {
        cliente.release();
      }
    }
  }
});

test('F09-CA-03 PUT transitorio conserva la actualización combinada y revoca las sesiones tras el cambio', async () => {
  const activa = await iniciar(destino, true);
  const token = await tokenRestF09(admin);
  const res = await admin.put('/api/admin/usuarios/' + destino.id).set('X-CSRF-Token', token)
    .send({ rol: 'barista', nombre: 'Nuevo perfil REST' });
  expect(res.status).toBe(200);
  expect(await fila(destino.id)).toMatchObject({ nombre: 'Nuevo perfil REST', rol: 'barista', password: destino.password });
  await verificarRevocada(activa);
});

function barrera() {
  let liberar!: () => void;
  const espera = new Promise<void>(resolver => { liberar = resolver; });
  return { espera, liberar };
}

function demorarAutenticacion(cuenta: Cuenta) {
  const entrar = barrera();
  const terminar = barrera();
  const autenticar = usuarios.autenticar;
  vi.spyOn(usuarios, 'autenticar').mockImplementation(async (usuario, password) => {
    const resultado = await autenticar(usuario, password);
    if (usuario === cuenta.username) {
      entrar.liberar();
      await terminar.espera;
    }
    return resultado;
  });
  return { autenticada: entrar.espera, terminar: terminar.liberar };
}

test.each(['REST', 'GraphQL'] as const)('F09-CA-03 un login %s que termina después del cambio emite el rol nuevo', async (transporte) => {
  const barreras = demorarAutenticacion(destino);
  const aspirante = clienteF09(aplicacion.app);
  const peticion = (transporte === 'REST' ? loginF09(aspirante, destino.username)
    : iniciarPorGraphQL(aspirante, destino)).then(res => res);
  try {
    await Promise.race([barreras.autenticada, peticion.then(() => {
      throw new Error('El login terminó sin alcanzar la barrera de autenticación.');
    })]);
    expect((await cambiar('BARISTA')).body.errors).toBeUndefined();
  } finally {
    barreras.terminar();
    await peticion;
  }
  expect((await aspirante.get('/api/auth/yo')).body.usuario.rol).toBe('barista');
});

test.each(['REST', 'GraphQL'] as const)('F09-CA-03 un login %s emitido antes del cambio es revocado', async (transporte) => {
  const barreras = demorarAutenticacion(destino);
  const aspirante = clienteF09(aplicacion.app);
  const peticion = (transporte === 'REST' ? loginF09(aspirante, destino.username)
    : iniciarPorGraphQL(aspirante, destino)).then(res => res);
  try {
    await Promise.race([barreras.autenticada, peticion.then(() => {
      throw new Error('El login terminó sin alcanzar la barrera de autenticación.');
    })]);
  } finally {
    barreras.terminar();
  }
  expect((await peticion).status).toBe(200);
  expect((await aspirante.get('/api/auth/yo')).body.usuario.rol).toBe('cliente');
  expect((await cambiar('BARISTA')).body.errors).toBeUndefined();
  await verificarRevocada(aspirante);
});

test('F09-CA-03 la segunda mutación autorizada lee la identidad que dejó el login serial', async () => {
  const res = await graphqlF09(clienteF09(aplicacion.app), `mutation PruebaF09($u: String!, $p: String!, $id: ID!) {
    login(usuario: $u, contrasena: $p) { rol }
    cambiarRol(usuarioId: $id, rol: BARISTA) { rol }
  }`, { u: administrador.username, p: claveF09, id: String(destino.id) });
  expect(res.body).toEqual({ data: { login: { rol: 'ADMIN' }, cambiarRol: { rol: 'BARISTA' } } });
});

test.each([
  ['rol propio idéntico', 'FORBIDDEN', (id: number) => String(id)],
  ['cuenta inexistente', 'NOT_FOUND', () => '2147483647'],
  ['ID no canónico', 'BAD_USER_INPUT', () => '01'],
  ['ID fuera de rango', 'BAD_USER_INPUT', () => '2147483648'],
] as const)('F09-CA-04 rechaza %s sin escribir ni revocar', async (_caso, code, id) => {
  const activa = await iniciar(destino);
  const resultado = await cambiar('ADMIN', id(administrador.id));
  erroresF09(resultado, code);
  expect(await fila(administrador.id)).toEqual(administrador);
  expect(await fila(destino.id)).toEqual(destino);
  expect((await activa.get('/api/auth/yo')).status).toBe(200);
});

test('F09-CA-05 actualiza campos por separado, conserva credenciales y refresca el perfil de la sesión', async () => {
  const activa = await iniciar(destino);
  const sesionesPrevias = [...sesiones.keys()];
  const id = String(destino.id);
  const nombre = await graphqlF09(admin, editar, { id, input: { nombre: ' Perfil revisado ' } });
  expect(nombre.body).toEqual({ data: { actualizarUsuario: {
    id, nombre: 'Perfil revisado', usuario: destino.username, rol: 'CLIENTE',
  } } });
  const usuario = await graphqlF09(admin, editar, { id, input: { usuario: 'f09_editado' } });
  expect(usuario.body).toEqual({ data: { actualizarUsuario: {
    id, nombre: 'Perfil revisado', usuario: 'f09_editado', rol: 'CLIENTE',
  } } });
  expect(await fila(destino.id)).toEqual({ ...destino, nombre: 'Perfil revisado', username: 'f09_editado' });
  expect([...sesiones.keys()]).toEqual(sesionesPrevias);
  expect((await graphqlF09(activa, identidadF09)).body.data.yo.usuario).toBe('f09_editado');
  expect((await activa.get('/api/auth/yo')).body.usuario.nombre).toBe('Perfil revisado');
});

test.each([
  [{}, 'BAD_USER_INPUT', 200], [{ nombre: null }, 'BAD_USER_INPUT', 200],
  [{ usuario: 'dos palabras' }, 'BAD_USER_INPUT', 200],
  [{ rol: 'ADMIN' }, 'BAD_USER_INPUT', 400], [{ password: 'campo ajeno' }, 'BAD_USER_INPUT', 400],
] as const)('F09-CA-05 rechaza edición inválida (%#) sin escribir', async (input, code, estado) => {
  const res = await graphqlF09(admin, editar, { id: String(destino.id), input });
  erroresF09(res, code, estado);
  expect(await fila(destino.id)).toEqual(destino);
});

test('F09-CA-05 informa duplicados e identificadores inexistentes sin mutar el perfil', async () => {
  erroresF09(await graphqlF09(admin, editar, { id: String(destino.id), input: { usuario: ajena.username } }), 'BAD_USER_INPUT');
  erroresF09(await graphqlF09(admin, editar, { id: '2147483647', input: { nombre: 'Nombre válido' } }), 'NOT_FOUND');
  expect(await fila(destino.id)).toEqual(destino);
});

test('F09-CA-10 cambia solo el hash de la cuenta vigente y conserva la sesión', async () => {
  const nueva = ' Contraseña de fixture nueva ';
  const res = await graphqlF09(admin, contrasenaPropia, { nueva });
  expect(res.body).toEqual({ data: { cambiarContrasenaPropia: true } });
  const guardada = await fila(administrador.id);
  expect(guardada).toEqual({ ...administrador, password: expect.stringMatching(/^\$2/) });
  expect(guardada.password).not.toBe(administrador.password);
  expect(await bcrypt.compare(nueva, guardada.password)).toBe(true);
  expect(await fila(destino.id)).toEqual(destino);
  expect((await admin.get('/api/auth/yo')).status).toBe(200);
  const anterior = await iniciarPorGraphQL(clienteF09(aplicacion.app), administrador);
  erroresF09(anterior, 'UNAUTHENTICATED');
  expect(anterior.body.errors[0].message).toBe('Usuario o contraseña incorrectos.');
  expect((await loginF09(clienteF09(aplicacion.app), administrador.username, nueva)).status).toBe(200);
  expect([nueva, guardada.password, administrador.password].every(valor => !res.text.includes(valor))).toBe(true);
});

test.each(['', '   ', 'é'.repeat(37), 'clave\u0000resto', 'clave\ud800'])('F09-CA-10 rechaza una contraseña inválida (%#) sin cambiar el hash', async (nueva) => {
  const res = await graphqlF09(admin, contrasenaPropia, { nueva });
  erroresF09(res, 'BAD_USER_INPUT');
  expect(await fila(administrador.id)).toEqual(administrador);
  expect((await admin.get('/api/auth/yo')).status).toBe(200);
});

test('F09-CA-10 verificar la contraseña anterior antes del cambio no permite emitir sesión después', async () => {
  const barreras = demorarAutenticacion(administrador);
  const aspirante = clienteF09(aplicacion.app);
  const peticion = iniciarPorGraphQL(aspirante, administrador).then(res => res);
  try {
    await Promise.race([barreras.autenticada, peticion.then(() => {
      throw new Error('El login terminó sin alcanzar la barrera de autenticación.');
    })]);
    const cambio = await graphqlF09(admin, contrasenaPropia, { nueva: 'Nueva clave concurrente' });
    expect(cambio.body).toEqual({ data: { cambiarContrasenaPropia: true } });
  } finally {
    barreras.terminar();
    await peticion;
  }
  const res = await peticion;
  erroresF09(res, 'UNAUTHENTICATED');
  expect(cookiesF09(res).some(cookie => cookie.startsWith('sid='))).toBe(false);
  expect((await aspirante.get('/api/auth/yo')).status).toBe(401);
});
