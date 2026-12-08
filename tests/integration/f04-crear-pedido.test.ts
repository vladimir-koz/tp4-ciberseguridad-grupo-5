import { ApolloServer } from '@apollo/server';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { CATALOGO, precioEnCentavos } from '../../src/catalogo';
import { query } from '../../src/db';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { formatError } from '../../src/graphql/seguridad';
import * as catalogo from '../../src/services/catalogo.service';
import { agente, postConToken } from '../helpers';

const host = 'origen.test';
const mutacion = `mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id estado total creadoEn mesa { id numero }
    items { cantidad subtotal producto { id nombre } }
  }
}`;
let app: Awaited<ReturnType<typeof crearAplicacion>>;
let expreso: Awaited<ReturnType<typeof catalogo.crear>>;
let muffin: typeof expreso;

beforeAll(async () => { app = await crearAplicacion(); });
afterAll(async () => { await app?.cerrar(); });
afterEach(() => vi.restoreAllMocks());

beforeEach(async () => {
  await query('DELETE FROM pedidos');
  await query('DELETE FROM productos');
  const espressoMediano = CATALOGO.find(p => p.nombre === 'Espresso Mediano Colombia');
  const muffinChocolate = CATALOGO.find(p => p.nombre === 'Muffin de chocolate');
  if (!espressoMediano || !muffinChocolate) throw new Error('Faltan los productos de referencia del TP4.');
  expreso = await catalogo.crear(espressoMediano);
  muffin = await catalogo.crear(muffinChocolate);
});

async function mesasFixture() {
  // La mesa es una fixture sintética. En RED todavía puede faltar el catálogo de mesas.
  const { rows } = await query<{ existe: boolean }>("SELECT to_regclass('public.mesas') IS NOT NULL AS existe");
  if (!rows[0].existe) return { id: 104, deshabilitada: 105 };
  const { rows: mesas } = await query<{ id: number; habilitada: boolean }>(
    'SELECT id, habilitada FROM mesas WHERE (numero = $1 AND id <> numero AND habilitada) OR NOT habilitada ORDER BY id', [4],
  );
  const habilitada = mesas.find(mesa => mesa.habilitada);
  const deshabilitada = mesas.find(mesa => !mesa.habilitada);
  if (!habilitada || !deshabilitada) throw new Error('P04 requiere una mesa 4 habilitada con ID distinto y otra deshabilitada.');
  return { id: habilitada.id, deshabilitada: deshabilitada.id };
}

function item(producto: typeof expreso, cantidad: number) {
  return { productoId: String(producto.id), cantidad };
}

function enviar(input: unknown) {
  return request(app.app).post('/graphql').set('Host', host).set('Origin', `http://${host}`)
    .send({ operationName: 'CrearPedido', query: mutacion, variables: { input } });
}

async function pedir(input: unknown) {
  const respuesta = await enviar(input);
  expect(respuesta.status, JSON.stringify(respuesta.body.errors)).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  return respuesta.body.data.crearPedido;
}

async function filasVenta() {
  const pedidos = await query('SELECT * FROM pedidos ORDER BY id');
  const items = await query('SELECT * FROM pedido_items ORDER BY id');
  return { pedidos: pedidos.rows, items: items.rows };
}

async function errorEntrada(input: unknown, estado: number) {
  const antes = await filasVenta();
  const respuesta = await enviar(input);
  expect.soft(respuesta.status).toBe(estado);
  expect.soft(respuesta.body.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
  if (estado === 200) expect.soft(respuesta.body.data).toBeNull();
  expect(await filasVenta()).toEqual(antes);
}

test('F04-CA-01 crea el pedido de la mesa 4 por 17220 pesos enteros', async () => {
  const { id: idMesaFixture } = await mesasFixture();
  expect([precioEnCentavos(expreso), precioEnCentavos(muffin)]).toEqual([736_000, 250_000]);
  const inicio = Date.now();
  const pedido = await pedir({ mesaId: idMesaFixture, cliente: 'Contacto de prueba', items: [item(expreso, 2), item(muffin, 1)] });
  expect(pedido).toMatchObject({ estado: 'PENDIENTE', total: 17220, mesa: { id: String(idMesaFixture), numero: 4 },
    items: [{ cantidad: 2, subtotal: 14720, producto: { id: String(expreso.id) } },
      { cantidad: 1, subtotal: 2500, producto: { id: String(muffin.id) } }] });
  const fecha = new Date(pedido.creadoEn);
  expect(fecha.toISOString()).toBe(pedido.creadoEn);
  expect(fecha.getTime()).toBeGreaterThanOrEqual(inicio);
  expect(fecha.getTime()).toBeLessThanOrEqual(Date.now());
  const { pedidos, items } = await filasVenta();
  expect(pedidos).toMatchObject([{ id: Number(pedido.id), total: '17220.00', estado: 'abierto', mesa_id: idMesaFixture,
    mesa: '4', cliente: 'Contacto de prueba', creado_en: fecha }]);
  expect(items).toMatchObject([{ pedido_id: Number(pedido.id), producto_id: expreso.id, cantidad: 2, precio_unitario: '7360.00' },
    { pedido_id: Number(pedido.id), producto_id: muffin.id, cantidad: 1, precio_unitario: '2500.00' }]);
});

test('F04-CA-02 crea retiros confirmados con mesaId omitido o nulo', async () => {
  for (const input of [{ items: [item(muffin, 1)] }, { mesaId: null, items: [item(muffin, 1)] }]) {
    expect(await pedir(input)).toMatchObject({ mesa: null, estado: 'PENDIENTE' });
  }
  expect((await filasVenta()).pedidos).toMatchObject(Array.from({ length: 2 }, () => ({
    mesa: null, mesa_id: null, retiro_confirmado: true, cliente: null,
  })));
});

test('F04-CA-03 valida cantidades enteras de 1 a 20', async () => {
  for (const cantidad of [0, 21, -1]) await errorEntrada({ items: [item(muffin, cantidad)] }, 200);
  for (const cantidad of [1.5, '2', null]) await errorEntrada({ items: [{ ...item(muffin, 1), cantidad }] }, 400);
  for (const cantidad of [1, 20]) expect((await pedir({ items: [item(muffin, cantidad)] })).items[0].cantidad).toBe(cantidad);
});

test('F04-CA-04 valida una lista de 1 a 20 ítems', async () => {
  const items = (n: number) => Array.from({ length: n }, () => item(muffin, 1));
  for (const n of [0, 21]) await errorEntrada({ items: items(n) }, 200);
  await errorEntrada({ items: [null] }, 400);
  for (const n of [1, 20]) expect((await pedir({ items: items(n) })).items).toHaveLength(n);
});

test('F04-CA-05 rechaza referencias inválidas y busca la mesa por ID', async () => {
  const { id: idMesaFixture, deshabilitada } = await mesasFixture();
  await catalogo.eliminar(expreso.id);
  for (const productoId of ['01', '2147483648', 'abc', '2147483647', String(expreso.id)]) {
    await errorEntrada({ items: [{ productoId, cantidad: 1 }] }, 200);
  }
  for (const id of [0, -1, 2147483647, deshabilitada]) await errorEntrada({ mesaId: id, items: [item(muffin, 1)] }, 200);
  expect(await pedir({ mesaId: idMesaFixture, items: [item(muffin, 1)] })).toMatchObject({ mesa: { id: String(idMesaFixture), numero: 4 } });
});

test('F04-CA-06 rechaza importes y estado enviados en la entrada', async () => {
  for (const campo of ['total', 'precio', 'subtotal', 'estado']) {
    const valor = campo === 'estado' ? 'ENTREGADO' : 1;
    await errorEntrada({ items: [item(muffin, 1)], [campo]: valor }, 400);
  }
  const antes = await filasVenta();
  const respuesta = await request(app.app).post('/graphql').set('Host', host).set('Origin', `http://${host}`).send({
    operationName: 'CrearPedido',
    query: `mutation CrearPedido { crearPedido(input: { items: [{ productoId: "${muffin.id}", cantidad: 1, subtotal: 1 }] }) { id } }`,
  });
  expect.soft(respuesta.status).toBe(400);
  expect.soft(respuesta.body.errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
  expect(await filasVenta()).toEqual(antes);
  expect(await pedir({ items: [item(muffin, 1)] })).toMatchObject({ total: 2500, estado: 'PENDIENTE' });
});

test('F04-CA-07 revierte cabecera e ítems ante un fallo parcial de escritura', async () => {
  const antes = await filasVenta();
  let itemsInsertados = 0;
  let falloInducido = false;
  const original = pg.Client.prototype.query;
  vi.spyOn(pg.Client.prototype, 'query').mockImplementation(new Proxy(original, {
    apply(target, cliente, args) {
      const sql = typeof args[0] === 'string' ? args[0] : args[0]?.text;
      if (typeof sql !== 'string' || !/^\s*INSERT\s+INTO\s+(?:public\.)?pedido_items\b/i.test(sql)) {
        return Reflect.apply(target, cliente, args);
      }
      return Promise.resolve(Reflect.apply(target, cliente, args)).then((resultado: pg.QueryResult) => {
        itemsInsertados += resultado.rowCount ?? 0;
        if (itemsInsertados > 1) {
          falloInducido = true;
          throw new Error('Fallo interno de fixture al persistir el segundo ítem.');
        }
        return resultado;
      });
    },
  }));
  const respuesta = await enviar({ items: [item(expreso, 2), item(muffin, 1)] });
  expect.soft(respuesta.status).toBe(200);
  expect.soft(respuesta.body.data).toBeNull();
  expect.soft(respuesta.body.errors?.[0]).toMatchObject({ message: 'Ocurrió un error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } });
  expect.soft(respuesta.text).not.toContain('Fallo interno de fixture');
  expect.soft(falloInducido).toBe(true);
  expect(await filasVenta()).toEqual(antes);
});

test('F04-CA-09 conserva el precio vendido ante edición y baja lógica', async () => {
  const entrada = { items: [item(expreso, 2), item(muffin, 1)] };
  const primera = await pedir(entrada);
  const antes = await filasVenta();
  await query('UPDATE productos SET precio_base = precio_base + 100 WHERE id = $1', [expreso.id]);
  await catalogo.eliminar(muffin.id);
  expect(await filasVenta()).toEqual(antes);
  expect(primera).toMatchObject({ total: 17220, items: [{ subtotal: 14720 }, { subtotal: 2500 }] });
  expect(antes.items).toMatchObject([{ precio_unitario: '7360.00', cantidad: 2, producto_id: expreso.id },
    { precio_unitario: '2500.00', cantidad: 1, producto_id: muffin.id }]);
  expect(await pedir({ items: [item(expreso, 2)] })).toMatchObject({ total: 14920 });
  expect(await catalogo.obtener(muffin.id)).toMatchObject({ id: muffin.id, activo: false });
});

test('F04-CA-10 exige subtotales y total representables como Int', async () => {
  const producto = (nombre: string, precio_base: string, gramos = 0, precio_por_gramo = '0') =>
    catalogo.crear({ nombre, tipo: 'espresso', precio_base, gramos, precio_por_gramo });
  const a = await producto('F04 límite A', '90000000');
  const b = await producto('F04 límite B', '49000000');
  const c = await producto('F04 límite C', '4483647');
  const sobre = await producto('F04 sobre límite', '4483648');
  const fraccionA = await producto('F04 centavos A', '1.25');
  const fraccionB = await producto('F04 centavos B', '1.75');
  const unitarioNoAdmitido = await producto('F04 precio unitario incompatible', '0', 3, '40000000');
  await errorEntrada({ items: [item(a, 20), item(b, 7), item(sobre, 1)] }, 200);
  await errorEntrada({ items: [item(fraccionA, 1), item(fraccionB, 1)] }, 200);
  await errorEntrada({ items: [item(unitarioNoAdmitido, 20)] }, 200);
  expect(await pedir({ items: [item(a, 20), item(b, 7), item(c, 1)] })).toMatchObject({ total: 2147483647 });
  expect((await filasVenta()).items.map(fila => fila.precio_unitario)).toEqual(['90000000.00', '49000000.00', '4483647.00']);
});

test('F04-CA-11 rechaza origen ajeno y batching antes de crear', async () => {
  const antes = await filasVenta();
  const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest');
  const cuerpo = { operationName: 'CrearPedido', query: mutacion, variables: { input: { items: [item(muffin, 1)] } } };
  const origen = await request(app.app).post('/graphql').set('Host', host).set('Origin', 'http://externo.test').send(cuerpo);
  const lote = await request(app.app).post('/graphql').set('Host', host).set('Origin', `http://${host}`).send([cuerpo]);
  expect(origen.status).toBe(403);
  expect(origen.body).toEqual({ error: 'Origen no permitido.' });
  expect(lote.status).toBe(400);
  expect(lote.body).toEqual({ error: 'Solicitud JSON inválida.' });
  expect(ejecutar).not.toHaveBeenCalled();
  expect(await filasVenta()).toEqual(antes);
});

test('F04-CA-08 conserva el alta REST de referencia del TP4 por 13980 pesos', async () => {
  const pocillo = CATALOGO.find(p => p.nombre === 'Espresso Pocillo Colombia');
  if (!pocillo) throw new Error('Falta el expreso de referencia REST.');
  const producto = await catalogo.crear(pocillo);
  const respuesta = await postConToken(agente(), '/api/pedidos', {
    mesa: '3', cliente: 'Cliente de prueba',
    items: [{ productoId: producto.id, cantidad: 2 }, { productoId: muffin.id, cantidad: 1 }],
  });
  expect(respuesta.status).toBe(201);
  expect(respuesta.body).toMatchObject({ mesa: '3', estado: 'abierto', total: '13980.00' });
  expect(respuesta.body.items).toHaveLength(2);
});

test('F04-CA-13 distingue la mesa histórica pendiente del retiro confirmado en el resolver de campo', async () => {
  const { Pedido } = await vi.importActual<{ Pedido: Record<string, never> }>('../../src/graphql/resolvers/Pedido');
  const retiro = await pedir({ items: [item(muffin, 1)] });
  const { rows: [pendiente] } = await query("INSERT INTO pedidos (mesa, total) VALUES ($1, 0) RETURNING id, mesa_id, estado, total, creado_en", ['Mesa pendiente de fixture']);
  const { rows: [confirmado] } = await query('SELECT id, mesa_id, estado, total, creado_en FROM pedidos WHERE id = $1', [retiro.id]);
  const sdl = await readFile('src/graphql/schema.graphql', 'utf8');
  const servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs: `${sdl}\nextend type Query { pendienteFixture: Pedido!, retiroFixture: Pedido! }`,
    resolvers: { Query: { pendienteFixture: () => pendiente, retiroFixture: () => confirmado }, Pedido },
    formatError,
  });
  try {
    const { body } = await servidor.executeOperation({ query: 'query Referencias { pendienteFixture { id mesa { numero } } retiroFixture { id mesa { numero } } }' });
    if (body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
    expect(body.singleResult.data).toMatchObject({
      pendienteFixture: { id: String(pendiente.id), mesa: null }, retiroFixture: { id: String(confirmado.id), mesa: null },
    });
    expect(body.singleResult.errors).toEqual([expect.objectContaining({
      path: ['pendienteFixture', 'mesa'], extensions: { code: 'INTERNAL_SERVER_ERROR' },
    })]);
  } finally {
    await servidor.stop();
  }
});
