import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { CATALOGO } from '../../src/catalogo';
import { query } from '../../src/db';
import * as catalogo from '../../src/services/catalogo.service';
import { crearPedido } from '../../src/services/pedidos.service';

const host = 'origen.test';
const SEGUIR_PEDIDO = `query SeguirPedido($id: ID!) {
  pedido(id: $id) {
    id estado creadoEn total
    mesa { numero }
    items { cantidad subtotal producto { nombre } }
  }
}`;
// Mesa 4 del inventario que siembra la migración de F04 (`101/1` a `110/10`).
const MESA_4 = 104;

function datosDe(nombre: string) {
  const datos = CATALOGO.find((producto) => producto.nombre === nombre);
  if (!datos) throw new Error(`Falta ${nombre} en el catálogo del TP4.`);
  return datos;
}

let app: Awaited<ReturnType<typeof crearAplicacion>>;
let expreso: Awaited<ReturnType<typeof catalogo.crear>>;
let muffin: typeof expreso;

beforeAll(async () => { app = await crearAplicacion(); });
afterAll(async () => { await app?.cerrar(); });

beforeEach(async () => {
  await query('DELETE FROM pedidos');
  await query('DELETE FROM productos');
  expreso = await catalogo.crear(datosDe('Espresso Mediano Colombia'));
  muffin = await catalogo.crear(datosDe('Muffin de chocolate'));
});

// Sin cookie: el seguimiento es público.
function seguir(id: string) {
  return request(app.app).post('/graphql')
    .set('Host', host).set('Origin', `http://${host}`)
    .set('Content-Type', 'application/json; charset=utf-8')
    .send({ operationName: 'SeguirPedido', query: SEGUIR_PEDIDO, variables: { id } });
}

test('F05-CA-04 conserva precios de venta, productos dados de baja y orden de los ítems', async () => {
  // El muffin se carga primero aunque su ID de producto es mayor: el orden es el de carga.
  const pedido = await crearPedido({
    mesaId: MESA_4,
    cliente: 'Caro',
    items: [{ productoId: muffin.id, cantidad: 1 }, { productoId: expreso.id, cantidad: 2 }],
  });

  const datosExpreso = datosDe('Espresso Mediano Colombia');
  await catalogo.actualizar(expreso.id, { ...datosExpreso, precio_base: Number(datosExpreso.precio_base) + 1000 });
  await catalogo.eliminar(muffin.id);

  const respuesta = await seguir(String(pedido.id));
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  expect(respuesta.body.data.pedido).toMatchObject({
    total: 17220,
    items: [
      { cantidad: 1, subtotal: 2500, producto: { nombre: 'Muffin de chocolate' } },
      { cantidad: 2, subtotal: 14720, producto: { nombre: 'Espresso Mediano Colombia' } },
    ],
  });
});

// Migra «GET /api/pedidos/:id devuelve el pedido con sus items» (pedidos.test.ts).
// La aserción sobre `cliente` pasa a S30: en GraphQL el contacto no es público.
test('F05-CA-06 sigue un pedido por POST /graphql sin sesión', async () => {
  const pedido = await crearPedido({
    mesaId: MESA_4,
    cliente: 'Caro',
    items: [{ productoId: expreso.id, cantidad: 2 }, { productoId: muffin.id, cantidad: 1 }],
  });

  const respuesta = await seguir(String(pedido.id));
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  expect(respuesta.body.data).toEqual({
    pedido: {
      id: String(pedido.id),
      estado: 'PENDIENTE',
      creadoEn: pedido.creado_en.toISOString(),
      total: 17220,
      mesa: { numero: 4 },
      items: [
        { cantidad: 2, subtotal: 14720, producto: { nombre: 'Espresso Mediano Colombia' } },
        { cantidad: 1, subtotal: 2500, producto: { nombre: 'Muffin de chocolate' } },
      ],
    },
  });
  expect(JSON.stringify(respuesta.body)).not.toContain('Caro');
});
