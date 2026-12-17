import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { CATALOGO } from '../../src/catalogo';
import { pool, query } from '../../src/db';
import * as catalogo from '../../src/services/catalogo.service';
import { crearPedido } from '../../src/services/pedidos.service';

const host = 'origen.test';
// Cinco mesas del inventario sembrado por F04 (`101/1` a `110/10`).
const MESAS = [101, 102, 103, 104, 105];
const PERSONAL = [['f10_barista', 'barista'], ['f10_mozo', 'mozo']] as const;
const CLAVE = 'F10-personal-fixture';
const LOGIN = 'mutation Acceso($u: String!, $p: String!) { login(usuario: $u, contrasena: $p) { rol } }';
const CON_DETALLE = `query PedidosConDetalle($n: Int) {
  pedidos(limit: $n) {
    id estado total creadoEn
    mesa { numero }
    items { cantidad subtotal producto { nombre precio variedad { nombre } } }
  }
}`;
const PEDIDOS_DE_LA_MESA = `query PedidosDeLaMesa($n: Int) {
  pedidos(limit: $n) { id mesa { numero pedidos(estado: PENDIENTE, limit: 3) { id } } }
}`;

let app: Awaited<ReturnType<typeof crearAplicacion>>;
let productoDeBaja: string;

beforeAll(async () => {
  app = await crearAplicacion();
  const hash = await bcrypt.hash(CLAVE, 10);
  for (const [username, rol] of PERSONAL) {
    await query(
      `INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, $3, 'Fixture F10')
       ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
      [username, hash, rol],
    );
  }
});
afterAll(async () => {
  await query('DELETE FROM usuarios WHERE username = ANY($1::text[])', [PERSONAL.map(([username]) => username)]);
  await app?.cerrar();
});
afterEach(() => vi.restoreAllMocks());

// 20 pedidos en 5 mesas, con 3 ítems de productos distintos cada uno; uno de los
// productos se da de baja después de vender y algunos pedidos pasan a preparación.
beforeEach(async () => {
  await query('DELETE FROM pedidos');
  await query('DELETE FROM productos');
  const nombres = ['Espresso Mediano Colombia', 'Muffin de chocolate', 'Porción de torta selva negra'];
  const productos = [];
  for (const nombre of nombres) {
    const datos = CATALOGO.find((producto) => producto.nombre === nombre);
    if (!datos) throw new Error(`Falta ${nombre} en el catálogo del TP4.`);
    productos.push(await catalogo.crear(datos));
  }
  for (let i = 0; i < 20; i += 1) {
    const pedido = await crearPedido({
      mesaId: MESAS[i % MESAS.length],
      items: productos.map((producto, j) => ({ productoId: producto.id, cantidad: j + 1 })),
    });
    if (i % 3 === 1) await query("UPDATE pedidos SET estado = 'preparando' WHERE id = $1", [pedido.id]);
  }
  await catalogo.eliminar(productos[2].id);
  productoDeBaja = productos[2].nombre;
});

async function conSesion(username: string) {
  const agente = request.agent(app.app);
  const enviar = (operationName: string, consulta: string, variables: Record<string, unknown>) =>
    agente.post('/graphql').set('Host', host).set('Origin', `http://${host}`).send({ operationName, query: consulta, variables });
  const acceso = await enviar('Acceso', LOGIN, { u: username, p: CLAVE });
  expect(acceso.body.errors, 'El login GraphQL de F08 debe funcionar').toBeUndefined();
  return enviar;
}

/** Ejecuta la petición contando las consultas SQL reales que pasan por el pool. */
async function contarConsultas(enviar: () => Promise<request.Response>) {
  const espia = vi.spyOn(pool, 'query');
  try {
    const respuesta = await enviar();
    return { respuesta, consultas: espia.mock.calls.length };
  } finally {
    espia.mockRestore();
  }
}

test('F10-CA-01 la misma selección de 1 y 20 pedidos ejecuta la misma cantidad de consultas, como máximo 4', async () => {
  const enviar = await conSesion('f10_barista');
  const { rows: esperados } = await query<{ id: number; numero: number }>(
    'SELECT p.id, m.numero FROM pedidos p JOIN mesas m ON m.id = p.mesa_id ORDER BY p.id',
  );

  const conteos: Record<number, number> = {};
  for (const n of [1, 20]) {
    const { respuesta, consultas } = await contarConsultas(() => enviar('PedidosConDetalle', CON_DETALLE, { n }));
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    const pedidos = respuesta.body.data.pedidos as { id: string; mesa: { numero: number }; items: { producto: { nombre: string } }[] }[];
    expect(pedidos.map(({ id, mesa }) => ({ id: Number(id), numero: mesa.numero }))).toEqual(esperados.slice(0, n));
    for (const pedido of pedidos) {
      expect(pedido.items).toHaveLength(3);
      expect(pedido.items[2].producto.nombre, 'El producto dado de baja sigue identificable').toBe(productoDeBaja);
    }
    conteos[n] = consultas;
  }
  expect(conteos[20], `Consultas SQL: ${conteos[1]} con 1 pedido y ${conteos[20]} con 20`).toBe(conteos[1]);
  expect(conteos[20]).toBeLessThanOrEqual(4);
});

test('F10-CA-05 los pedidos de las mesas de una lista se cargan en una consulta con su página', async () => {
  const enviar = await conSesion('f10_mozo');
  const { rows } = await query<{ id: number; numero: number; estado: string }>(
    'SELECT p.id, m.numero, p.estado FROM pedidos p JOIN mesas m ON m.id = p.mesa_id ORDER BY p.id',
  );
  const pendientesDe = (numero: number) =>
    rows.filter((p) => p.numero === numero && p.estado === 'abierto').slice(0, 3).map(({ id }) => ({ id: String(id) }));

  const conteos: Record<number, number> = {};
  for (const n of [1, 20]) {
    const { respuesta, consultas } = await contarConsultas(() => enviar('PedidosDeLaMesa', PEDIDOS_DE_LA_MESA, { n }));
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    expect(respuesta.body.data.pedidos).toEqual(rows.slice(0, n).map((p) => ({
      id: String(p.id), mesa: { numero: p.numero, pedidos: pendientesDe(p.numero) },
    })));
    conteos[n] = consultas;
  }
  expect(conteos[20], `Consultas SQL: ${conteos[1]} con 1 pedido y ${conteos[20]} con 20`).toBe(conteos[1]);
  expect(conteos[20]).toBeLessThanOrEqual(3);
});
