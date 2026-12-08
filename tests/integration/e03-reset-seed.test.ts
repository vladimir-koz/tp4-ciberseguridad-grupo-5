import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import type { Client } from 'pg';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { CATALOGO } from '../../src/catalogo';
import { iniciarApiE03 } from '../fixtures/e03-api';
import { crearP04E03, type P04E03 } from '../fixtures/e03-p04';

const token = randomBytes(32).toString('hex');
const otroToken = randomBytes(32).toString('hex');
const clienteFixture = { u: 'e2e_cliente', p: 'cliente-e03-solo-test', rol: 'CLIENTE' };
const baristaFixture = { u: 'e2e_barista', p: 'barista-e03-solo-test', rol: 'BARISTA' };
const consultaIdentidad = 'query Identidad { yo { usuario rol } }';
const mutacionLogin = 'mutation Acceso($u: String!, $p: String!) { login(usuario: $u, contrasena: $p) { usuario rol } }';
const mensajeInterno = 'Ocurrió un error interno.';
const tablas = ['comentarios', 'pedido_items', 'pedidos', 'productos', 'usuarios'] as const;
const vacio = { comentarios: 0, pedido_items: 0, pedidos: 0, productos: 0, usuarios: 0 };

let p04: P04E03;
let alterno: P04E03;
let api: ReturnType<typeof iniciarApiE03>;
let url: string;
let hostSolicitado: string | null;
let inicio: typeof vacio;

async function conCliente<T>(destino: P04E03, accion: (cliente: Client) => Promise<T>, preparar = false) {
  const cliente = await destino.conectar(preparar ? 'preparador' : 'operativo');
  try {
    return await accion(cliente);
  } finally {
    await cliente.end();
  }
}

async function contar(destino = p04): Promise<typeof vacio> {
  return conCliente(destino, async cliente => {
    const { rows: [fila] } = await cliente.query<typeof vacio>(
      'SELECT ' + tablas.map(t => `(SELECT count(*)::int FROM public.${t}) AS ${t}`).join(', '),
    );
    return fila;
  });
}

async function limpiar(destino = p04) {
  await conCliente(destino, async cliente => {
    for (const tabla of tablas) await cliente.query(`DELETE FROM public.${tabla}`);
  });
}

beforeAll(async () => {
  p04 = await crearP04E03();
  alterno = await crearP04E03();
  api = iniciarApiE03(p04, token);
  const arrancada = await api.arranque;
  if ('salida' in arrancada) throw new Error(`La aplicación de prueba salió antes de abrir HTTP (${arrancada.salida}).`);
  ({ baseURL: url, hostSolicitado } = arrancada);
  inicio = await contar();
});

beforeEach(async () => { await limpiar(); });

afterAll(async () => {
  try {
    await api?.cerrar();
  } finally {
    try { p04?.cerrar(); } finally { alterno?.cerrar(); }
  }
});

interface ProductoVisible {
  id: string;
  nombre: string;
  precio: number;
  tipo: string;
}

interface RespuestaGraphQL {
  data?: { productos?: ProductoVisible[]; crearPedido?: { id: string } } | null;
  errors?: { message: string; extensions?: { code: string } }[];
}

async function graphql(query: string, variables: Record<string, unknown> = {}, opciones: {
  base?: string; credencial?: string; cookie?: string;
} = {}) {
  const base = opciones.base ?? url;
  const headers = new Headers({ 'Content-Type': 'application/json', Origin: base });
  if (opciones.credencial) headers.set('X-E2E-Fixtures-Token', opciones.credencial);
  if (opciones.cookie) headers.set('Cookie', opciones.cookie);
  const respuesta = await fetch(`${base}/graphql`, { method: 'POST', headers, body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(5000) });
  return { estado: respuesta.status, cuerpo: await respuesta.json() as RespuestaGraphQL, cookies: respuesta.headers.getSetCookie() };
}

type Resultado = Awaited<ReturnType<typeof graphql>>;
type Preparacion = 'resetear' | 'sembrar';

function ejecutar(campo: Preparacion, credencial: string | null = token, base = url) {
  return graphql(`mutation Preparar { ${campo} }`, {}, { credencial: credencial ?? undefined, base });
}

function comprobarExito(r: Resultado, campo: Preparacion) {
  expect(r.estado).toBe(200);
  expect(r.cuerpo).toEqual({ data: { [campo]: true } });
}

function comprobarError(r: Resultado, campo: Preparacion, code: string, message: string) {
  expect(r.estado).toBe(200);
  expect(r.cuerpo.data).toBeNull();
  expect(r.cuerpo.errors).toHaveLength(1);
  expect(r.cuerpo.errors?.[0]).toMatchObject({ message, path: [campo], extensions: { code } });
  expect(r.cuerpo.errors?.[0]?.extensions).toEqual({ code });
}

async function restaurar() {
  comprobarExito(await ejecutar('resetear'), 'resetear');
  comprobarExito(await ejecutar('sembrar'), 'sembrar');
}

async function login(cuenta = clienteFixture) {
  const r = await graphql(mutacionLogin, { u: cuenta.u, p: cuenta.p });
  expect(r.estado).toBe(200);
  expect(r.cuerpo).toEqual({ data: { login: { usuario: cuenta.u, rol: cuenta.rol } } });
  const sid = r.cookies.find(cookie => cookie.startsWith('sid='));
  expect(sid).toBeDefined();
  return sid!.split(';', 1)[0];
}

async function insertarUsuario() {
  const hash = await bcrypt.hash(clienteFixture.p, 4);
  await conCliente(p04, cliente => cliente.query(
    'INSERT INTO usuarios (username, password, rol) VALUES ($1, $2, $3)',
    [clienteFixture.u, hash, 'cliente'],
  ));
}

async function insertarRelacionados() {
  await insertarUsuario();
  await conCliente(p04, async cliente => {
    const { rows: [producto] } = await cliente.query<{ id: number }>(
      "INSERT INTO productos(nombre,tipo,precio_base) VALUES ($1,'pasteleria',2500) RETURNING id", ['Producto RED E03'],
    );
    const { rows: [pedido] } = await cliente.query<{ id: number }>(
      "INSERT INTO pedidos(mesa,mesa_id,estado,total) VALUES ('4',104,'abierto',2500) RETURNING id",
    );
    await cliente.query('INSERT INTO pedido_items(pedido_id,producto_id,cantidad,precio_unitario) VALUES ($1,$2,1,2500)', [pedido.id, producto.id]);
    await cliente.query('INSERT INTO comentarios(autor,texto,calificacion) VALUES ($1,$2,$3)', ['Autor RED', 'Reseña RED', 4]);
  });
}

async function inventarioYSecuencias() {
  return conCliente(p04, async cliente => {
    const { rows: mesas } = await cliente.query('SELECT id, numero, habilitada FROM public.mesas ORDER BY id');
    const secuencias: unknown[] = [];
    for (const tabla of tablas) {
      const { rows } = await cliente.query(`SELECT last_value, is_called FROM public.${tabla}_id_seq`);
      secuencias.push(rows[0]);
    }
    return { mesas, secuencias };
  });
}

test('E03-CA-02 el perfil E2E escucha solo en loopback y arranca sin datos demo', async () => {
  expect((await fetch(`${url}/api/salud`)).status).toBe(200);
  expect.soft(hostSolicitado).toBe('127.0.0.1');
  expect(inicio).toEqual(vacio);
});

test('E03-CA-02 el entrypoint rechaza un P04 descartable sin marca antes de escuchar o sembrar', async () => {
  const incompatible = await crearP04E03();
  let instancia: ReturnType<typeof iniciarApiE03> | undefined;
  try {
    await conCliente(incompatible, c => c.query("COMMENT ON DATABASE origen_test IS 'fixture-incompatible-e03'"), true);
    instancia = iniciarApiE03(incompatible, otroToken);
    const salida = await instancia.arranque;
    expect.soft(salida).toMatchObject({ salida: expect.any(Number) });
    if ('salida' in salida) expect(salida.salida).not.toBe(0);
    expect.soft(await contar(incompatible)).toEqual(vacio);
  } finally {
    try { await instancia?.cerrar(); } finally { incompatible.cerrar(); }
    expect(existsSync(incompatible.directorio)).toBe(false);
  }
});

test('E03-CA-02 el arranque ordinario sigue inicializando los datos demo', async () => {
  await limpiar(alterno);
  const instancia = iniciarApiE03(alterno);
  try {
    const arranque = await instancia.arranque;
    expect(arranque).toHaveProperty('baseURL');
    if ('salida' in arranque) throw new Error('El arranque ordinario terminó antes de escuchar.');
    expect((await fetch(`${arranque.baseURL}/api/salud`)).status).toBe(200);
    expect(await contar(alterno)).toMatchObject({ productos: 20, usuarios: 5 });
  } finally {
    await instancia.cerrar();
    await limpiar(alterno);
  }
});

test.each([null, 'credencial de otra corrida'])('E03-CA-02 credencial %j rechaza el reset sin modificar filas', async credencial => {
  await insertarRelacionados();
  const antes = await contar();
  const r = await ejecutar('resetear', credencial);
  expect(await contar()).toEqual(antes);
  comprobarError(r, 'resetear', 'FORBIDDEN', 'La preparación de datos de prueba no está autorizada.');
});

test.each([
  {
    caso: 'marca incompatible',
    cambiar: "COMMENT ON DATABASE origen_test IS 'fixture-incompatible-e03'",
    restaurar: "COMMENT ON DATABASE origen_test IS 'cafeteria-origen:testing'",
  },
  {
    caso: 'permisos excesivos para mesas',
    cambiar: 'GRANT UPDATE ON public.mesas TO origen_test_app',
    restaurar: 'REVOKE UPDATE ON public.mesas FROM origen_test_app',
  },
  {
    caso: 'inventario incompatible',
    cambiar: 'UPDATE public.mesas SET habilitada = true WHERE id = 199',
    restaurar: 'UPDATE public.mesas SET habilitada = false WHERE id = 199',
  },
])('E03-CA-02 verifica de nuevo el destino tras el arranque con $caso', async ({ cambiar, restaurar }) => {
  await insertarRelacionados();
  const antes = await contar();
  await conCliente(p04, c => c.query(cambiar), true);
  try {
    const r = await ejecutar('resetear');
    expect(await contar()).toEqual(antes);
    comprobarError(r, 'resetear', 'FORBIDDEN', 'El destino de pruebas no está habilitado para esta operación.');
  } finally {
    await conCliente(p04, c => c.query(restaurar), true);
  }
});

test('E03-CA-03 dos resets eliminan las cinco tablas de fixtures y conservan las mesas y secuencias', async () => {
  await insertarRelacionados();
  const antes = await inventarioYSecuencias();
  const primero = await ejecutar('resetear');
  const segundo = await ejecutar('resetear');
  expect.soft(await contar()).toEqual(vacio);
  expect(await inventarioYSecuencias()).toEqual(antes);
  comprobarExito(primero, 'resetear');
  comprobarExito(segundo, 'resetear');
});

async function catalogoPublico() {
  const r = await graphql('query Catalogo { productos(limit: 50) { id nombre precio tipo tamanio gramosCafe variedad { nombre } } }');
  expect(r.estado).toBe(200);
  expect(r.cuerpo.errors).toBeUndefined();
  const productos = r.cuerpo.data?.productos;
  if (!productos) throw new Error('La API no devolvió el catálogo público.');
  return productos;
}

test('E03-CA-04 dos pares de preparación reproducen el catálogo, usuarios e inventario', async () => {
  await restaurar();
  const primero = await catalogoPublico();
  expect(primero.map(p => p.nombre).sort()).toEqual(CATALOGO.map(p => p.nombre).sort());
  expect(await contar()).toEqual({ ...vacio, usuarios: 2, productos: 20 });
  expect((await inventarioYSecuencias()).mesas).toEqual([
    ...Array.from({ length: 10 }, (_, i) => ({ id: 101 + i, numero: i + 1, habilitada: true })),
    { id: 199, numero: 99, habilitada: false },
  ]);
  await login(clienteFixture);
  await login(baristaFixture);
  await restaurar();
  const sinIdentificadores = (productos: Awaited<ReturnType<typeof catalogoPublico>>) =>
    productos.map(({ id: _id, ...datos }) => datos).sort((a, b) => a.nombre.localeCompare(b.nombre));
  expect(sinIdentificadores(await catalogoPublico())).toEqual(sinIdentificadores(primero));
  expect(await contar()).toEqual({ ...vacio, usuarios: 2, productos: 20 });
  await login(clienteFixture);
  await login(baristaFixture);
});

test('E03-CA-04 E04 y E05 crean el pedido de referencia después del seed', async () => {
  await restaurar();
  const productos = await catalogoPublico();
  const espresso = productos.find(p => p.nombre === 'Espresso Mediano Colombia');
  const muffin = productos.find(p => p.nombre === 'Muffin de chocolate');
  expect(espresso?.precio).toBe(7360);
  expect(muffin?.precio).toBe(2500);
  const r = await graphql('mutation PedidoE2E($input: NuevoPedidoInput!) { crearPedido(input: $input) { id estado total mesa { numero } } }', {
    input: { mesaId: 104, items: [{ productoId: espresso!.id, cantidad: 2 }, { productoId: muffin!.id, cantidad: 1 }] },
  });
  expect(r.cuerpo).toEqual({ data: { crearPedido: { id: expect.any(String), estado: 'PENDIENTE', total: 17220, mesa: { numero: 4 } } } });
  const cola = await graphql('query Cola { pedidos(estado: PENDIENTE) { id } }', {}, { cookie: await login(baristaFixture) });
  expect(cola.cuerpo).toEqual({ data: { pedidos: [{ id: r.cuerpo.data?.crearPedido?.id }] } });
});

test('E03-CA-05 sembrar con datos presentes no los sobrescribe', async () => {
  await insertarRelacionados();
  const antes = await contar();
  const r = await ejecutar('sembrar');
  expect(await contar()).toEqual(antes);
  comprobarError(r, 'sembrar', 'BAD_USER_INPUT', 'Ejecutá resetear antes de sembrar.');
});

async function conFalloDeEscritura(campo: Preparacion, probar: () => Promise<void>) {
  const admin = await p04.conectar('preparador');
  try {
    if (campo === 'resetear') {
      await admin.query(`
        CREATE FUNCTION e03_fallar() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'Detalle privado RED E03'; END $$;
        CREATE TRIGGER e03_producto BEFORE DELETE ON productos FOR EACH ROW EXECUTE FUNCTION e03_fallar();
      `);
    } else {
      await admin.query(`
        CREATE FUNCTION e03_fallar() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF current_setting('e03.fixture_inserto', true) = '1' THEN
            RAISE EXCEPTION 'Detalle privado RED E03';
          END IF;
          PERFORM set_config('e03.fixture_inserto', '1', true);
          RETURN NEW;
        END $$;
        CREATE TRIGGER e03_producto BEFORE INSERT ON productos FOR EACH ROW EXECUTE FUNCTION e03_fallar();
        CREATE TRIGGER e03_usuario BEFORE INSERT ON usuarios FOR EACH ROW EXECUTE FUNCTION e03_fallar();
      `);
    }
    await probar();
  } finally {
    try {
      await admin.query('DROP TRIGGER IF EXISTS e03_producto ON productos; DROP TRIGGER IF EXISTS e03_usuario ON usuarios; DROP FUNCTION IF EXISTS e03_fallar()');
    } finally {
      await admin.end();
    }
  }
}

test.each(['resetear', 'sembrar'] as const)('E03-CA-05 %s revierte escrituras y libera la reserva para recuperar el entorno', async campo => {
  if (campo === 'resetear') await insertarRelacionados();
  const antes = await contar();
  let resultado: Resultado | undefined;
  await conFalloDeEscritura(campo, async () => {
    resultado = await ejecutar(campo);
    expect(await contar()).toEqual(antes);
  });
  expect(resultado).toBeDefined();
  comprobarError(resultado!, campo, 'INTERNAL_SERVER_ERROR', mensajeInterno);
  expect(JSON.stringify(resultado!.cuerpo)).not.toContain('Detalle privado RED E03');
  await restaurar();
});

test('E03-CA-06 un commit de reset invalida las cookies en REST y GraphQL y el seed permite volver a entrar', async () => {
  await insertarUsuario();
  const sid = await login();
  comprobarExito(await ejecutar('resetear'), 'resetear');
  expect((await graphql(consultaIdentidad, {}, { cookie: sid })).cuerpo).toEqual({ data: { yo: null } });
  expect((await fetch(`${url}/api/auth/yo`, { headers: { Cookie: sid } })).status).toBe(401);
  comprobarExito(await ejecutar('sembrar'), 'sembrar');
  const nuevo = await login();
  expect(nuevo).not.toBe(sid);
  expect((await graphql(consultaIdentidad, {}, { cookie: nuevo })).cuerpo).toEqual({
    data: { yo: { usuario: clienteFixture.u, rol: clienteFixture.rol } },
  });
});

test('E03-CA-06 un seed confirmado invalida las sesiones que quedaron antes de restaurar usuarios', async () => {
  await insertarUsuario();
  const sid = await login();
  await limpiar();
  expect((await graphql(consultaIdentidad, {}, { cookie: sid })).cuerpo).toEqual({
    data: { yo: { usuario: clienteFixture.u, rol: clienteFixture.rol } },
  });
  comprobarExito(await ejecutar('sembrar'), 'sembrar');
  expect((await graphql(consultaIdentidad, {}, { cookie: sid })).cuerpo).toEqual({ data: { yo: null } });
  expect((await fetch(`${url}/api/auth/yo`, { headers: { Cookie: sid } })).status).toBe(401);
});

test('E03-CA-06 tras el rollback del reset, el SID anterior sigue siendo válido', async () => {
  await insertarRelacionados();
  const sid = await login();
  await conFalloDeEscritura('resetear', async () => {
    const rechazo = await ejecutar('resetear');
    expect((await graphql(consultaIdentidad, {}, { cookie: sid })).cuerpo).toEqual({
      data: { yo: { usuario: clienteFixture.u, rol: clienteFixture.rol } },
    });
    expect((await fetch(`${url}/api/auth/yo`, { headers: { Cookie: sid } })).status).toBe(200);
    comprobarError(rechazo, 'resetear', 'INTERNAL_SERVER_ERROR', mensajeInterno);
  });
});

test('E03-CA-07 contender por P04 no impide preparar un clúster separado', async () => {
  await insertarRelacionados();
  await limpiar(alterno);
  const antes = await contar();
  const bloqueo = await p04.conectar();
  const otraApi = iniciarApiE03(alterno, otroToken);
  try {
    await bloqueo.query('SELECT pg_advisory_lock($1)', [256604]);
    const otroArranque = await otraApi.arranque;
    if ('salida' in otroArranque) throw new Error('La API descartable alterna no inició.');
    const bloqueada = await ejecutar('resetear');
    const otra = await ejecutar('resetear', otroToken, otroArranque.baseURL);
    expect(await contar()).toEqual(antes);
    expect.soft(bloqueada.estado).toBe(200);
    expect.soft(bloqueada.cuerpo.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS');
    comprobarExito(otra, 'resetear');
  } finally {
    try {
      await bloqueo.query('SELECT pg_advisory_unlock($1)', [256604]);
    } finally {
      try { await bloqueo.end(); } finally { await otraApi.cerrar(); }
    }
  }
  comprobarExito(await ejecutar('resetear'), 'resetear');
});

test('E03-CA-07 el banco descartable retira su directorio al cerrar, también si repite el cierre', async () => {
  const temporal = await crearP04E03();
  const directorio = temporal.directorio;
  try {
    expect(existsSync(directorio)).toBe(true);
  } finally {
    temporal.cerrar();
    temporal.cerrar();
  }
  expect(existsSync(directorio)).toBe(false);
  await expect(temporal.conectar()).rejects.toThrow();
});

test('E03-CA-07 se ofrece el contrato reutilizable de inicio y cierre de E03', async () => {
  const ruta = '../fixtures/entorno-e2e';
  expect(existsSync('tests/fixtures/entorno-e2e.ts'), 'Falta el lanzador reutilizable de E03.').toBe(true);
  const { iniciarEntornoE2E } = await import(ruta) as {
    iniciarEntornoE2E: () => Promise<{ baseURL: string; tokenFixtures: string; cerrar(): Promise<void> }>;
  };
  const entorno = await iniciarEntornoE2E();
  try {
    expect(entorno.baseURL).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(entorno.tokenFixtures).toMatch(/^[0-9a-f]{64}$/i);
    expect((await fetch(`${entorno.baseURL}/api/salud`)).status).toBe(200);
  } finally {
    await entorno.cerrar();
    await entorno.cerrar();
  }
  await expect(fetch(`${entorno.baseURL}/api/salud`)).rejects.toThrow();
});
