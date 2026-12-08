import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { CATALOGO } from '../../src/catalogo';
import { query } from '../../src/db';
import * as catalogo from '../../src/services/catalogo.service';
import { crearPedido } from '../../src/services/pedidos.service';

const host = 'origen.test';
const MESA_4 = 104;
const MOZO = 's30_mozo';
const CLAVE = 'S30-mozo-fixture';
const LOGIN = 'mutation Acceso($u: String!, $p: String!) { login(usuario: $u, contrasena: $p) { rol } }';
const CONSULTA = `query PedidoConDatosSensibles($id: ID!) {
  pedido(id: $id) { estado cliente mesa { numero pedidos { id } } }
}`;

let app: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => {
  app = await crearAplicacion();
  await query(
    `INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, 'mozo', 'Fixture S30')
     ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
    [MOZO, await bcrypt.hash(CLAVE, 10)],
  );
});
afterAll(async () => {
  await query('DELETE FROM usuarios WHERE username = $1', [MOZO]);
  await app?.cerrar();
});

let conContacto: number;
let otro: number;

beforeEach(async () => {
  await query('DELETE FROM pedidos');
  await query('DELETE FROM productos');
  const datos = CATALOGO.find((producto) => producto.nombre === 'Muffin de chocolate');
  if (!datos) throw new Error('Falta el muffin en el catálogo del TP4.');
  const { id: productoId } = await catalogo.crear(datos);
  conContacto = (await crearPedido({ mesaId: MESA_4, cliente: 'Caro', items: [{ productoId, cantidad: 1 }] })).id;
  otro = (await crearPedido({ mesaId: MESA_4, items: [{ productoId, cantidad: 2 }] })).id;
});

function enviar(cliente: ReturnType<typeof request.agent>, operationName: string, consulta: string, variables: Record<string, unknown>) {
  return cliente.post('/graphql').set('Host', host).set('Origin', `http://${host}`).send({ operationName, query: consulta, variables });
}

test('S30-CA-04 devuelve datos públicos y errores por campo al anónimo y el detalle al mozo por POST /graphql', async () => {
  const anonimo = await enviar(request.agent(app.app), 'PedidoConDatosSensibles', CONSULTA, { id: String(conContacto) });
  expect(anonimo.status).toBe(200);
  expect(anonimo.body.data).toEqual({ pedido: { estado: 'PENDIENTE', cliente: null, mesa: { numero: 4, pedidos: null } } });
  expect(anonimo.body.errors).toHaveLength(2);
  for (const error of anonimo.body.errors as { extensions?: { code?: string } }[]) {
    expect(error.extensions?.code).toBe('UNAUTHENTICATED');
  }
  const cuerpo = JSON.stringify(anonimo.body);
  expect(cuerpo).not.toContain('Caro');
  expect(cuerpo).not.toContain(`"${otro}"`);

  // Migra la aserción de contacto de «GET /api/pedidos/:id devuelve el pedido con sus items»
  // (pedidos.test.ts) al personal autorizado.
  const mozo = request.agent(app.app);
  const acceso = await enviar(mozo, 'Acceso', LOGIN, { u: MOZO, p: CLAVE });
  expect(acceso.body, 'El login GraphQL de F08 debe funcionar').toEqual({ data: { login: { rol: 'MOZO' } } });
  const autorizado = await enviar(mozo, 'PedidoConDatosSensibles', CONSULTA, { id: String(conContacto) });
  expect(autorizado.status).toBe(200);
  expect(autorizado.body).toEqual({
    data: { pedido: { estado: 'PENDIENTE', cliente: 'Caro', mesa: { numero: 4, pedidos: [{ id: String(conContacto) }, { id: String(otro) }] } } },
  });
});
