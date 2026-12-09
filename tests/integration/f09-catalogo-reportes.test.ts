import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import * as db from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import {
  clienteF09, cuentaF09, erroresF09, graphqlF09, loginF09, type ClienteF09,
} from '../fixtures/f09-http';

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let admin: ClienteF09;

beforeAll(async () => {
  aplicacion = await crearAplicacion();
  await cuentaF09('f09_informes', 'admin');
  await cuentaF09('f09_informes_cliente', 'cliente');
  await cuentaF09('f09_informes_barista', 'barista');
  await cuentaF09('f09_informes_mozo', 'mozo');
  admin = clienteF09(aplicacion.app);
  expect((await loginF09(admin, 'f09_informes')).status).toBe(200);
});
beforeEach(async () => {
  await db.query('DELETE FROM pedidos');
  await db.query('DELETE FROM productos');
});
afterAll(async () => {
  sesiones.clear();
  await aplicacion?.cerrar();
});

async function producto(nombre: string, variedad: string | null = 'Colombia', tipo = 'espresso', activo = true, precio = '2000.00') {
  const { rows: [fila] } = await db.query<{ id: number }>(
    'INSERT INTO productos (nombre, tipo, variedad, activo, precio_base) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [nombre, tipo, variedad, activo, precio],
  );
  return fila.id;
}

async function venta(
  productoId: number, cantidad: number, unitario: string, total: string, estado = 'abierto',
  fecha = '2026-12-01T00:00:00Z', mesaId: number | null = null,
) {
  const { rows: [pedido] } = await db.query<{ id: number }>(
    'INSERT INTO pedidos (creado_en, total, estado, mesa_id, retiro_confirmado) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [fecha, total, estado, mesaId, mesaId === null],
  );
  await db.query('INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
    [pedido.id, productoId, cantidad, unitario]);
  return pedido.id;
}

const camposProducto = 'id nombre tipo variedad tamanio gramosCafe descripcion activo precioBase precioPorGramo precio';
const alta = `mutation PruebaF09($input: ProductoAdministradoInput!) { crearProducto(input: $input) { ${camposProducto} } }`;
const edicion = `mutation PruebaF09($id: ID!, $input: ActualizarProductoInput!, $activo: Boolean) {
  actualizarProducto(productoId: $id, input: $input, activo: $activo) { ${camposProducto} }
}`;
const baja = `mutation PruebaF09($id: ID!) { desactivarProducto(productoId: $id) { id activo } }`;
const entrada = {
  nombre: 'Espresso F09', tipo: 'EXPRESO', tamanio: 'Mediano', gramosCafe: 27,
  variedad: 'Colombia', precioBase: '5200.00', precioPorGramo: '80.00', descripcion: 'Descripción de fixture',
};
const listaProductos = `query PruebaF09($activo: Boolean, $limit: Int, $offset: Int) {
  productosAdmin(activo: $activo, limit: $limit, offset: $offset) { ${camposProducto} }
}`;

test('F09-CA-06 alta, edición, precio de F03 y baja lógica conservan la venta', async () => {
  const altaRes = await graphqlF09(admin, alta, { input: entrada });
  expect(altaRes.body.errors).toBeUndefined();
  const creada = altaRes.body.data.crearProducto;
  expect(creada).toEqual({ ...entrada, id: expect.any(String), activo: true, precio: 7360, tipo: 'espresso' });
  const pedido = await venta(Number(creada.id), 2, '7360.00', '14720.00');
  const editar = await graphqlF09(admin, edicion, {
    id: creada.id, input: { precioBase: '5300', precioPorGramo: '79.00', descripcion: null },
  });
  expect(editar.body.errors).toBeUndefined();
  expect(editar.body.data.actualizarProducto).toMatchObject({
    id: creada.id, activo: true, nombre: entrada.nombre, descripcion: null, precio: 7433,
  });
  const catalogo = 'query PruebaF09($id: ID!) { producto(id: $id) { id precio descripcion } }';
  expect((await graphqlF09(admin, catalogo, { id: creada.id })).body.data.producto)
    .toEqual({ id: creada.id, precio: 7433, descripcion: null });
  const bajas = [await graphqlF09(admin, baja, { id: creada.id }), await graphqlF09(admin, baja, { id: creada.id })];
  for (const respuesta of bajas) {
    expect(respuesta.body).toEqual({ data: { desactivarProducto: { id: creada.id, activo: false } } });
  }
  expect((await graphqlF09(admin, catalogo, { id: creada.id })).body.data.producto).toBeNull();
  const { rows } = await db.query(
    'SELECT p.total, pi.producto_id, pi.precio_unitario, pi.cantidad FROM pedidos p JOIN pedido_items pi ON pi.pedido_id = p.id WHERE p.id = $1',
    [pedido],
  );
  expect(rows).toEqual([{ total: '14720.00', producto_id: Number(creada.id), precio_unitario: '7360.00', cantidad: 2 }]);
});

test('F09-CA-06 aplica filtro antes de paginar y conserva coeficientes y nulos históricos', async () => {
  const inactivo = await producto('Histórico de fixture', 'Etiopía', 'espresso', false, '0.07');
  const activo = await producto('Muffin de fixture', null, 'pasteleria');
  const segundo = await producto('Café de fixture', 'Colombia');
  const todas = await graphqlF09(admin, listaProductos, { activo: null });
  expect(todas.body.errors).toBeUndefined();
  expect(todas.body.data.productosAdmin.map(({ id }: { id: string }) => id)).toEqual([inactivo, activo, segundo].map(String));
  const seleccion = await graphqlF09(admin, listaProductos, { activo: true, limit: 1, offset: 1 });
  expect(seleccion.body.data.productosAdmin).toMatchObject([{ id: String(segundo) }]);
  const dadasDeBaja = await graphqlF09(admin, listaProductos, { activo: false });
  expect(dadasDeBaja.body.data.productosAdmin).toMatchObject([{
    id: String(inactivo), precio: null, precioBase: '0.07', activo: false, descripcion: null, tamanio: null, gramosCafe: null,
  }]);
  const res = await graphqlF09(admin, edicion, { id: String(inactivo), input: { descripcion: 'Texto conservado' } });
  expect(res.body.data.actualizarProducto).toMatchObject({ precioBase: '0.07', precio: null, activo: false });
  const variedades = await graphqlF09(admin, 'query PruebaF09 { variedadesAdmin { nombre } variedades { nombre } }');
  expect(variedades.body).toEqual({ data: {
    variedadesAdmin: ['Brasil', 'Colombia', 'Etiopía'].map(nombre => ({ nombre })),
    variedades: [{ nombre: 'Colombia' }],
  } });
});

test.each([
  { variedad: 'Origen fuera de inventario' }, { gramosCafe: -1 }, { precioBase: '0.001' },
  { precioBase: '5200.01' }, { precioPorGramo: '99999999.00' }, { precioBase: '1e2' },
])('F09-CA-06 rechaza valores incompatibles de producto: %j', async (cambio) => {
  const respuesta = await graphqlF09(admin, alta, { input: { ...entrada, ...cambio } });
  erroresF09(respuesta, 'BAD_USER_INPUT');
  expect((await db.query('SELECT id FROM productos')).rows).toEqual([]);
});

test('F09-CA-06 duplicados e inexistentes informan errores públicos', async () => {
  await producto(entrada.nombre);
  erroresF09(await graphqlF09(admin, alta, { input: entrada }), 'BAD_USER_INPUT');
  erroresF09(await graphqlF09(admin, edicion, { id: '2147483647', input: { nombre: 'Nuevo nombre' } }), 'NOT_FOUND');
  erroresF09(await graphqlF09(admin, baja, { id: '2147483647' }), 'NOT_FOUND');
  expect((await db.query('SELECT nombre, activo FROM productos')).rows).toEqual([{ nombre: entrada.nombre, activo: true }]);
});

const rutas = ['facturacion', 'cantidad-vendida', 'mas-vendido', 'ticket-promedio', 'ventas-por-variedad?variedad=Colombia'];

test.each(rutas)('F09-CA-02 protege el reporte REST %s y conserva la lectura ADMIN', async (ruta) => {
  const url = '/api/reportes/' + ruta;
  expect.soft((await clienteF09(aplicacion.app).get(url)).status).toBe(401);
  for (const rol of ['cliente', 'barista', 'mozo']) {
    const agente = clienteF09(aplicacion.app);
    expect((await loginF09(agente, 'f09_informes_' + rol)).status).toBe(200);
    expect.soft((await agente.get(url)).status, rol).toBe(403);
  }
  expect((await admin.get(url)).status).toBe(200);
});

const informes = `query PruebaF09($variedad: String!) {
  facturacion { facturado pedidos } cantidadVendidaPorTipo { tipo unidades }
  masVendido { id nombre tipo unidades } ticketPromedio { promedio }
  ventasPorVariedad(variedad: $variedad) { variedad nombre unidades total }
}`;

test('F09-CA-07 compara cinco reportes con REST y precios históricos, incluidos cancelados y bajas', async () => {
  const inactivo = await producto('Primero', 'Colombia', 'espresso', false);
  const vigente = await producto('Segundo', 'Colombia', 'filtrado');
  await venta(inactivo, 2, '120.25', '240.50', 'cancelado');
  await venta(vigente, 2, '300.00', '600.00', 'entregado');

  const resultados = await Promise.all(rutas.map(ruta => admin.get('/api/reportes/' + ruta)));
  expect(resultados.map(res => res.status)).toEqual([200, 200, 200, 200, 200]);
  const [fact, cantidad, masVendido, ticket, ventas] = resultados.map(res => res.body);
  const datos = await graphqlF09(admin, informes, { variedad: 'Colombia' });
  expect(datos.body.errors).toBeUndefined();
  const reportes = datos.body.data;
  expect(reportes.facturacion).toEqual({ facturado: '840.50', pedidos: '2' });
  expect(reportes.facturacion).toEqual(fact);
  expect(reportes.cantidadVendidaPorTipo).toEqual([
    { tipo: 'espresso', unidades: '2' }, { tipo: 'filtrado', unidades: '2' },
  ]);
  expect(Object.fromEntries(reportes.cantidadVendidaPorTipo.map(({ tipo, unidades }: { tipo: string; unidades: string }) =>
    [tipo, Number(unidades)]))).toEqual(cantidad.cantidadVendida);
  expect([inactivo, vigente]).toContain(masVendido.producto.id);
  expect(masVendido.producto.unidades).toBe('2');
  expect(reportes.masVendido).toEqual({ id: String(inactivo), nombre: 'Primero', tipo: 'espresso', unidades: '2' });
  expect(reportes.ticketPromedio).toEqual(ticket);
  expect(reportes.ticketPromedio.promedio).toMatch(/^420\.250*$/);
  expect(reportes.ventasPorVariedad).toEqual([
    { variedad: 'Colombia', nombre: 'Primero', unidades: '2', total: '240.50' },
    { variedad: 'Colombia', nombre: 'Segundo', unidades: '2', total: '600.00' },
  ]);
  expect(reportes.ventasPorVariedad).toEqual(expect.arrayContaining(ventas.ventas));
});

test('F09-CA-07 reportes vacíos tienen cero, nulo o lista vacía según el contrato', async () => {
  const res = await graphqlF09(admin, informes, { variedad: 'Colombia' });
  expect(res.body).toEqual({ data: {
    facturacion: { facturado: '0', pedidos: '0' }, cantidadVendidaPorTipo: [], masVendido: null,
    ticketPromedio: { promedio: '0' }, ventasPorVariedad: [],
  } });
});

const origen = `query PruebaF09($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}`;
const desde = '2026-12-01T00:00:00Z';
const hasta = '2026-12-02T00:00:00Z';
const colombia = (unidades: number, facturado: number) => ({ origen: 'Colombia', unidades, facturado });
const etiopia = { origen: 'Etiopía', unidades: 1, facturado: 100 };

test('F09-CA-08 agrupa fuentes históricas, aplica semintervalos, zonas, microsegundos y ambos tipos de pedido', async () => {
  const espresso = await producto('Colombia de fixture');
  const editado = await producto('Variedad editada de fixture', 'Brasil');
  const pasteleria = await producto('Muffin con origen', 'Etiopía', 'pasteleria');
  const sinOrigen = await producto('Muffin sin origen', null, 'pasteleria');
  const ajeno = await producto('Origen histórico sin inventario', 'Variedad histórica');
  await venta(espresso, 1, '50.00', '50.00', 'abierto', '2026-11-30T23:59:59.999999Z');
  await venta(espresso, 2, '7360.00', '14720.00', 'abierto', desde, 104);
  await venta(editado, 1, '1000.00', '1000.00', 'listo', '2026-12-01T23:59:59.999999Z');
  await db.query('UPDATE productos SET variedad = $1 WHERE id = $2', ['Colombia', editado]);
  await venta(espresso, 1, '800.00', '800.00', 'entregado', hasta);
  await venta(espresso, 1, '900.00', '900.00', 'preparando', '2026-12-02T00:00:00.000001Z');
  await venta(espresso, 1, '999.00', '999.00', 'cancelado', desde);
  await venta(pasteleria, 1, '100.00', '100.00');
  await venta(sinOrigen, 1, '100.00', '100.00');
  await venta(ajeno, 1, '100.00', '100.00');
  const casos = [
    [{ desde, hasta }, [colombia(3, 15_720), etiopia]],
    [{ desde: '2026-11-30T21:00:00-03:00', hasta: '2026-12-01T21:00:00-03:00' }, [colombia(3, 15_720), etiopia]],
    [{ desde }, [colombia(5, 17_420), etiopia]],
    [{ hasta }, [colombia(4, 15_770), etiopia]],
    [{ desde: null, hasta: null }, [colombia(6, 17_470), etiopia]],
    [{ desde, hasta: desde }, []],
    [{ desde: '2026-12-02T00:00:00.000000Z', hasta: '2026-12-02T00:00:00.000001Z' }, [colombia(1, 800)]],
  ] as const;
  for (const [variables, esperado] of casos) {
    expect.soft((await graphqlF09(admin, origen, variables)).body, JSON.stringify(variables))
      .toEqual({ data: { reportePorOrigen: esperado } });
  }
  const { rows: [fecha] } = await db.query<{ is_nullable: string }>(
    "SELECT is_nullable FROM information_schema.columns WHERE table_name = 'pedidos' AND column_name = 'creado_en'",
  );
  expect(fecha.is_nullable).toBe('NO');
});

test.each([
  { desde: '2026-02-30T00:00:00Z' }, { desde: '2026-12-01T00:00:00' },
  { hasta: '2026-12-01T25:00:00Z' }, { desde: hasta, hasta: desde },
  { desde: '2026-12-02T00:00:00.000002Z', hasta: '2026-12-02T00:00:00.000001Z' },
])('F09-CA-08 fechas inválidas se rechazan antes de la consulta: %j', async (variables) => {
  const consulta = vi.spyOn(db, 'query');
  try {
    const res = await graphqlF09(admin, origen, variables);
    erroresF09(res, 'BAD_USER_INPUT');
    expect(consulta).not.toHaveBeenCalled();
    for (const valor of Object.values(variables)) expect(res.text).not.toContain(valor);
  } finally {
    consulta.mockRestore();
  }
});

test.each([2_147_483_647, -2_147_483_648])('F09-CA-09 conserva el extremo exacto de GraphQL Int %d', async (borde) => {
  const id = await producto('Límite representable');
  await venta(id, borde, '1.00', String(borde));
  expect((await graphqlF09(admin, origen)).body).toEqual({ data: { reportePorOrigen: [colombia(borde, borde)] } });
});

test('F09-CA-09 comprueba el entero después de sumar los centavos históricos', async () => {
  const id = await producto('Centavos agregables');
  await venta(id, 1, '0.07', '0.07');
  await venta(id, 1, '0.93', '0.93');
  expect((await graphqlF09(admin, origen)).body).toEqual({ data: { reportePorOrigen: [colombia(2, 1)] } });
});

test.each([
  { caso: 'fracción residual', cantidad: 1, precio: '0.07', total: '0.07' },
  { caso: 'desborde positivo de unidades', cantidad: 2147483647, precio: '0.00', total: '0.00', extra: 1 },
  { caso: 'desborde negativo de unidades', cantidad: -2147483648, precio: '0.00', total: '0.00', extra: -1 },
  { caso: 'desborde positivo de facturación', cantidad: 100, precio: '21474836.48', total: '2147483648.00' },
  { caso: 'desborde negativo de facturación', cantidad: -100, precio: '21474836.49', total: '-2147483649.00' },
])('F09-CA-09 falla sin alterar históricos ante $caso', async ({ cantidad, precio, total, extra }) => {
  const id = await producto('Grupo no representable');
  const valido = await producto('Grupo representable', 'Brasil');
  await venta(id, cantidad, precio, total);
  if (extra) await venta(id, extra, '0.00', '0.00');
  await venta(valido, 1, '12.00', '12.00');
  const sql = 'SELECT pi.cantidad, pi.precio_unitario, p.total FROM pedido_items pi JOIN pedidos p ON p.id = pi.pedido_id ORDER BY pi.id';
  const antes = (await db.query(sql)).rows;
  const res = await graphqlF09(admin, origen);
  erroresF09(res, 'INTERNAL_SERVER_ERROR');
  expect(res.body.data).toBeNull();
  expect(res.body.errors[0].message).toBe('Ocurrió un error interno.');
  expect((await db.query(sql)).rows).toEqual(antes);
});

test.each([0, 51])('F09-CA-14 rechaza una página inválida con limit %d', async (limit) => {
  erroresF09(await graphqlF09(admin, listaProductos, { limit }), 'BAD_USER_INPUT', 400);
});

test('F09-CA-14 rechaza offset literal fuera de rango antes de acceder a servicios', async () => {
  const consulta = vi.spyOn(db, 'query');
  try {
    const fuera = 'query PruebaF09 { productosAdmin(offset: 10001) { id } }';
    erroresF09(await graphqlF09(admin, fuera), 'BAD_USER_INPUT', 400);
    expect(consulta).not.toHaveBeenCalled();
  } finally {
    consulta.mockRestore();
  }
});

test('F09-CA-14 rechaza una operación mixta por costo sin ejecutar resolvers', async () => {
  const consulta = vi.spyOn(db, 'query');
  try {
    const costosa = `query PruebaF09 {
      usuarios { id }
      pedidos(limit: 50) { items { producto { id nombre descripcion tamanio gramosCafe precio variedad { nombre } } } }
    }`;
    erroresF09(await graphqlF09(admin, costosa), 'TOO_MANY_REQUESTS', 400);
    expect(consulta).not.toHaveBeenCalled();
  } finally {
    consulta.mockRestore();
  }
});

test('F09-CA-14 permite el resumen del panel y próximas páginas válidas sin reflejar valores inválidos', async () => {
  const res = await graphqlF09(admin, informes, { variedad: 'Colombia' });
  expect(res.body.errors).toBeUndefined();
  const borde = await graphqlF09(admin, listaProductos, { limit: 50, offset: 10_000, activo: null });
  expect(borde.body).toEqual({ data: { productosAdmin: [] } });
  const atipico = 'variedad ajena de fixture';
  const rechazo = await graphqlF09(admin, informes, { variedad: atipico });
  erroresF09(rechazo, 'BAD_USER_INPUT');
  expect(rechazo.text).not.toContain(atipico);
});
