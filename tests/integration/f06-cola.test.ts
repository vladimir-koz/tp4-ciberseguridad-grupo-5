import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { CATALOGO } from '../../src/catalogo';
import { query } from '../../src/db';
import * as catalogo from '../../src/services/catalogo.service';
import * as pedidos from '../../src/services/pedidos.service';
import type { PedidoCabecera } from '../../src/tipos';

const host = 'origen.test';
// Mesas del inventario sembrado por la migración de F04 (`101/1` a `110/10`).
const MESA_4 = 104;
const MESA_5 = 105;
const MESA_SIN_PEDIDOS = 106;
const BARISTA = 'f06_barista';
const CLAVE = 'F06-cola-fixture';

const LOGIN = 'mutation Acceso($u: String!, $p: String!) { login(usuario: $u, contrasena: $p) { rol } }';
const COLA = `query Cola($mesaId: Int, $estado: EstadoPedido, $limit: Int, $offset: Int) {
  pedidos(mesaId: $mesaId, estado: $estado, limit: $limit, offset: $offset) { id }
}`;
const CAMBIO = `mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}`;

// F06 agrega esta función; se accede sin importarla para que el RED compile.
const cambiarEstadoAtomico = Reflect.get(pedidos, 'cambiarEstadoAtomico') as
  ((id: number, destino: string) => Promise<PedidoCabecera | null>) | undefined;

let app: Awaited<ReturnType<typeof crearAplicacion>>;
let productoId: number;

beforeAll(async () => {
  app = await crearAplicacion();
  // Usuario con hash bcrypt, como los del TP4: el login lo verifica con bcrypt.
  await query(
    `INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, 'barista', 'Fixture F06')
     ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
    [BARISTA, await bcrypt.hash(CLAVE, 10)],
  );
});
afterAll(async () => {
  await query('DELETE FROM usuarios WHERE username = $1', [BARISTA]);
  await app?.cerrar();
});

beforeEach(async () => {
  await query('DELETE FROM pedidos');
  await query('DELETE FROM productos');
  const datos = CATALOGO.find((producto) => producto.nombre === 'Muffin de chocolate');
  if (!datos) throw new Error('Falta el muffin en el catálogo del TP4.');
  productoId = (await catalogo.crear(datos)).id;
});

async function pedidoEn(mesaId: number | null, estado = 'abierto'): Promise<number> {
  const pedido = await pedidos.crearPedido({ mesaId, items: [{ productoId, cantidad: 1 }] });
  if (estado !== 'abierto') await query('UPDATE pedidos SET estado = $1 WHERE id = $2', [estado, pedido.id]);
  return pedido.id;
}

async function baristaConSesion() {
  const agente = request.agent(app.app);
  const acceso = await agente.post('/graphql').set('Host', host).set('Origin', `http://${host}`)
    .send({ operationName: 'Acceso', query: LOGIN, variables: { u: BARISTA, p: CLAVE } });
  expect(acceso.body, 'El login GraphQL de F08 debe funcionar').toEqual({ data: { login: { rol: 'BARISTA' } } });
  const enviar = (operationName: string, query: string, variables: Record<string, unknown>) =>
    agente.post('/graphql').set('Host', host).set('Origin', `http://${host}`).send({ operationName, query, variables });
  return { enviar };
}

test('F06-CA-01 filtra por mesa y estado, pagina después de filtrar y ordena por llegada', async () => {
  const p1 = await pedidoEn(MESA_4);
  const p2 = await pedidoEn(MESA_5);
  const p3 = await pedidoEn(MESA_4, 'preparando');
  const p4 = await pedidoEn(null, 'listo');
  const p5 = await pedidoEn(MESA_4);
  const { enviar } = await baristaConSesion();
  const ids = async (variables: Record<string, unknown>) => {
    const respuesta = await enviar('Cola', COLA, variables);
    expect(respuesta.status, JSON.stringify(respuesta.body.errors)).toBe(200);
    expect(respuesta.body.errors).toBeUndefined();
    return (respuesta.body.data.pedidos as { id: string }[]).map(({ id }) => Number(id));
  };

  expect(await ids({})).toEqual([p1, p2, p3, p4, p5]);
  expect(await ids({ mesaId: MESA_4 })).toEqual([p1, p3, p5]);
  expect(await ids({ estado: 'PENDIENTE' })).toEqual([p1, p2, p5]);
  expect(await ids({ mesaId: MESA_4, estado: 'PENDIENTE' })).toEqual([p1, p5]);
  expect(await ids({ limit: 2, offset: 2 })).toEqual([p3, p4]);
  expect(await ids({ mesaId: MESA_SIN_PEDIDOS })).toEqual([]);

  // Migra «el filtro por mesa NO se puede ampliar con SQL» (seguridad.test.ts):
  // el texto de inyección viaja como variable y la coerción de Int lo rechaza.
  const inyeccion = await enviar('Cola', COLA, { mesaId: "' OR '1'='1" });
  expect(inyeccion.status).toBe(400);
  expect(inyeccion.body.data).toBeUndefined();
  expect(inyeccion.body.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');

  const mesaInvalida = await enviar('Cola', COLA, { mesaId: 0 });
  expect(mesaInvalida.body.data).toEqual({ pedidos: null });
  expect(mesaInvalida.body.errors?.[0]).toMatchObject({
    message: 'El identificador de mesa no es válido.',
    extensions: { code: 'BAD_USER_INPUT' },
  });
});

test('F06-CA-05 acepta uno solo de dos cambios simultáneos incompatibles', async () => {
  expect(cambiarEstadoAtomico, 'F06 debe exportar cambiarEstadoAtomico').toBeTypeOf('function');
  if (!cambiarEstadoAtomico) return;

  for (let repeticion = 0; repeticion < 10; repeticion += 1) {
    const id = await pedidoEn(MESA_4);
    const [aPreparacion, aCancelado] = await Promise.allSettled([
      cambiarEstadoAtomico(id, 'preparando'),
      cambiarEstadoAtomico(id, 'cancelado'),
    ]);
    const aceptados = [aPreparacion, aCancelado].filter((r) => r.status === 'fulfilled');
    const rechazados = [aPreparacion, aCancelado].filter((r) => r.status === 'rejected');
    expect(aceptados, `repetición ${repeticion}`).toHaveLength(1);
    expect(rechazados, `repetición ${repeticion}`).toHaveLength(1);
    expect(rechazados[0]).toMatchObject({ reason: { name: 'ErrorTransicionPedido' } });

    const aceptado = aceptados[0];
    const estadoAceptado = aceptado?.status === 'fulfilled' ? aceptado.value?.estado : undefined;
    const { rows: [fila] } = await query<{ estado: string }>('SELECT estado FROM pedidos WHERE id = $1', [id]);
    expect(fila.estado).toBe(estadoAceptado);
  }
});

// Migra «el estado de un pedido se puede actualizar» (pedidos.test.ts) al personal autorizado.
test('F06-CA-08 una barista ve la cola y avanza un pedido por POST /graphql', async () => {
  const id = await pedidoEn(MESA_4);
  const { enviar } = await baristaConSesion();

  const cola = await enviar('Cola', COLA, { estado: 'PENDIENTE' });
  expect(cola.status).toBe(200);
  expect(cola.body).toEqual({ data: { pedidos: [{ id: String(id) }] } });

  const cambio = await enviar('CambiarEstadoPedido', CAMBIO, { id: String(id), estado: 'EN_PREPARACION' });
  expect(cambio.status).toBe(200);
  expect(cambio.body).toEqual({ data: { cambiarEstadoPedido: { id: String(id), estado: 'EN_PREPARACION' } } });
  const { rows: [fila] } = await query<{ estado: string }>('SELECT estado FROM pedidos WHERE id = $1', [id]);
  expect(fila.estado).toBe('preparando');
});
