import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { CATALOGO } from '../../src/catalogo';
import { query } from '../../src/db';

const host = 'origen.test';
let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => { aplicacion = await crearAplicacion(); });
afterAll(async () => { await aplicacion?.cerrar(); });

const consulta = 'query MesasParaPedido($limit: Int!, $offset: Int!) { mesas(limit: $limit, offset: $offset) { id numero } }';

function graphql(documento: string, variables = {}) {
  return request(aplicacion.app).post('/graphql').set('Host', host).set('Origin', 'http://' + host)
    .send({ query: documento, variables });
}

test('C03-CA-02 publica mesas habilitadas con ID real, orden y páginas estables', async () => {
  const { rows } = await query<{ id: number; numero: number; habilitada: boolean }>(
    'SELECT id, numero, habilitada FROM mesas ORDER BY numero DESC',
  );
  const esperadas = rows.filter(fila => fila.habilitada).reverse().map(({ id, numero }) => ({ id: String(id), numero }));
  const deshabilitada = rows.find(fila => !fila.habilitada);
  expect(deshabilitada).toBeDefined();
  expect(esperadas.some(({ id, numero }) => numero === 4 && id !== String(numero))).toBe(true);

  const primera = await graphql(consulta, { limit: 3, offset: 0 });
  const segunda = await graphql(consulta, { limit: 3, offset: 3 });
  const todas = await graphql('query Inventario { mesas { id numero } }');
  expect.soft(primera.body).toEqual({ data: { mesas: esperadas.slice(0, 3) } });
  expect.soft(segunda.body).toEqual({ data: { mesas: esperadas.slice(3, 6) } });
  expect(todas.body).toEqual({ data: { mesas: esperadas } });
  expect(todas.body.data.mesas).not.toContainEqual({ id: String(deshabilitada?.id), numero: deshabilitada?.numero });
});

test.each([
  { limit: 0, offset: 0 },
  { limit: 51, offset: 0 },
  { limit: 50, offset: -1 },
  { limit: 50, offset: 10001 },
])('C03-CA-02 aplica los límites S28 con limit=$limit y offset=$offset', async variables => {
  const respuesta = await graphql(consulta, variables);
  expect(respuesta.status).toBe(400);
  expect(respuesta.body.errors[0]).toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
});

test('C03-CA-02 protege Mesa.pedidos desde la nueva raíz y conserva los campos públicos', async () => {
  const { rows: [mesa] } = await query<{ id: number; numero: number }>(
    'SELECT id, numero FROM mesas WHERE habilitada ORDER BY numero LIMIT 1',
  );
  const respuesta = await graphql('query MesasConPedidos { mesas(limit: 1) { id numero pedidos(limit: 1) { id } } }');
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.data).toEqual({ mesas: [{ id: String(mesa.id), numero: mesa.numero, pedidos: null }] });
  expect(respuesta.body.errors).toEqual([expect.objectContaining({
    path: ['mesas', 0, 'pedidos'], extensions: { code: 'UNAUTHENTICATED' },
  })]);
});

test('C03-CA-01 F04 confirma en P04 el pedido de referencia con el importe exacto', async () => {
  const nombres = ['Espresso Mediano Colombia', 'Muffin de chocolate'];
  const ids = [];
  for (const nombre of nombres) {
    const foto = CATALOGO.find(producto => producto.nombre === nombre);
    if (!foto) throw new Error('Falta el producto de referencia');
    const { rows: [fila] } = await query<{ id: number }>(
      'INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
      [foto.nombre, foto.tipo, foto.variedad, foto.tamano, foto.gramos, foto.precio_base, foto.precio_por_gramo],
    );
    ids.push(String(fila.id));
  }
  const { rows: [mesa] } = await query<{ id: number }>('SELECT id FROM mesas WHERE numero = $1 AND habilitada', [4]);
  const alta = await graphql(
    'mutation CrearPedido($input: NuevoPedidoInput!) { crearPedido(input: $input) { id estado total mesa { id numero } } }',
    { input: { mesaId: mesa.id, items: ids.map((id, indice) => ({ productoId: id, cantidad: indice === 0 ? 2 : 1 })) } },
  );
  expect(alta.body).toEqual({ data: { crearPedido: {
    id: expect.stringMatching(/^[1-9][0-9]*$/), estado: 'PENDIENTE', total: 17220, mesa: { id: String(mesa.id), numero: 4 },
  } } });
});

test('C03-CA-06 el sitio sirve el módulo de mismo origen bajo CSP', async () => {
  const pagina = await request(aplicacion.app).get('/').set('Host', host).expect(200);
  expect(pagina.headers['content-security-policy']).toMatch(/script-src 'self'/);
  expect(pagina.text).toMatch(/<script\s+type="module"\s+src="\/js\/app\.js"/);
  expect(pagina.text).not.toMatch(/<script\b[^>]*>\s*[^<\s]/);
});
