import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { query } from '../../src/db';
import { insertarCatalogo } from '../../src/inicializar';
import { clienteF09, cookiesF09, cuentaF09, claveF09, graphqlF09, loginGraphQLF09 } from '../fixtures/f09-http';

let instancia: Awaited<ReturnType<typeof crearAplicacion>>;
type Cliente = ReturnType<typeof clienteF09>;
const publico = () => request.agent(instancia.app);
let admin: Cliente;

beforeAll(async () => {
  instancia = await crearAplicacion();
  await insertarCatalogo(query);
  await cuentaF09('informes_c08', 'admin');
  admin = publico();
  const acceso = await graphqlF09(admin, loginGraphQLF09, { usuario: 'informes_c08', contrasena: claveF09 });
  expect(acceso.body.errors).toBeUndefined();
});
afterAll(async () => { await instancia?.cerrar(); });

async function operar<T>(cliente: Cliente, documento: string, variables = {}): Promise<T> {
  const respuesta = await graphqlF09(cliente, documento, variables);
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  return respuesta.body.data;
}

type Producto = { id: string; nombre: string; precio: number; tipo: string; variedad: { nombre: string } | null };
const productos = 'query PruebaF09($filtro: FiltroProductos) { productos(filtro: $filtro, limit: 50) { id nombre precio tipo variedad { nombre } } }';
async function catalogo(filtro = {}) {
  return (await operar<{ productos: Producto[] }>(publico(), productos, { filtro })).productos;
}

test('C08-CA-02 preserva el catálogo, filtros, precios y detalle originales del TP4', async () => {
  const lista = await catalogo();
  expect(lista).toHaveLength(20);
  expect(lista.map(fila => fila.nombre)).toEqual(expect.arrayContaining([
    'Espresso Pocillo Colombia', 'Filtrado Taza grande Etiopía', 'Muffin de chocolate', 'Porción de torta selva negra',
  ]));
  const precios = Object.fromEntries(lista.map(fila => [fila.nombre, fila.precio]));
  expect(precios).toMatchObject({
    'Espresso Pocillo Brasil': 5020, 'Espresso Taza grande Etiopía': 11140,
    'Filtrado Pocillo Brasil': 4040, 'Filtrado Taza grande Etiopía': 9200,
    'Muffin de chocolate': 2500, 'Porción de torta selva negra': 4200,
  });
  for (const [filtro, cantidad] of [[{ tipo: 'EXPRESO' }, 9], [{ tipo: 'PASTELERIA' }, 2], [{ origen: 'Colombia' }, 6]] as const) {
    const filtrados = await catalogo(filtro);
    expect(filtrados).toHaveLength(cantidad);
    for (const producto of filtrados) {
      if ('tipo' in filtro) expect(producto.tipo).toBe(filtro.tipo);
      if ('origen' in filtro) expect(producto.variedad?.nombre).toBe(filtro.origen);
    }
  }
  const id = lista.find(p => p.nombre === 'Espresso Pocillo Brasil')!.id;
  const detalle = 'query PruebaF09($id: ID!) { producto(id: $id) { id tipo } }';
  expect(await operar(publico(), detalle, { id })).toEqual({ producto: { id, tipo: 'EXPRESO' } });
  expect(await operar(publico(), detalle, { id: '2147483647' })).toEqual({ producto: null });
});

type Pedido = { id: string; total: number; estado: string; mesa: { numero: number }; items: { cantidad: number; subtotal: number }[] };

async function crear(numero: number, cliente: string, lineas: [string, number][]) {
  const { rows: [mesa] } = await query<{ id: number }>('SELECT id FROM mesas WHERE numero = $1 AND habilitada', [numero]);
  const lista = await catalogo();
  const items = lineas.map(([nombre, cantidad]) => ({ productoId: lista.find(p => p.nombre === nombre)!.id, cantidad }));
  return (await operar<{ crearPedido: Pedido }>(publico(),
    'mutation PruebaF09($input: NuevoPedidoInput!) { crearPedido(input: $input) { id total estado mesa { numero } items { cantidad subtotal } } }',
    { input: { mesaId: mesa.id, cliente, items } })).crearPedido;
}

test('C08-CA-02 conserva pedido de referencia TP4, cantidades, listado, detalle y transición', async () => {
  const primero = await crear(3, 'Ana', [['Espresso Pocillo Colombia', 2], ['Muffin de chocolate', 1]]);
  expect(primero).toMatchObject({ mesa: { numero: 3 }, estado: 'PENDIENTE', total: 13980,
    items: [{ cantidad: 2, subtotal: 11480 }, { cantidad: 1, subtotal: 2500 }] });
  const segundo = await crear(1, 'Beto', [['Filtrado Taza grande Brasil', 3]]);
  expect(segundo.total).toBe(20100);
  const listado = await operar<{ pedidos: { id: string }[] }>(admin, 'query PruebaF09 { pedidos(limit: 50) { id } }');
  expect(listado.pedidos).toEqual(expect.arrayContaining([{ id: primero.id }, { id: segundo.id }]));
  const tercero = await crear(7, 'Caro', [['Espresso Taza grande Etiopía', 1]]);
  const detalle = 'query PruebaF09($id: ID!) { pedido(id: $id) { total items { cantidad } } }';
  expect(await operar(publico(), detalle, { id: tercero.id })).toEqual({ pedido: { total: 11140, items: [{ cantidad: 1 }] } });
  expect(await operar(admin, 'query PruebaF09($id: ID!) { pedido(id: $id) { cliente } }', { id: tercero.id }))
    .toEqual({ pedido: { cliente: 'Caro' } });
  const cuarto = await crear(2, 'Dani', [['Espresso Pocillo Colombia', 1]]);
  expect(await operar(admin, 'mutation PruebaF09($id: ID!) { cambiarEstadoPedido(id: $id, estado: EN_PREPARACION) { estado } }',
    { id: cuarto.id })).toEqual({ cambiarEstadoPedido: { estado: 'EN_PREPARACION' } });
});

test('C08-CA-02 conserva el incremento exacto de facturación del TP4 y sus agrupaciones', async () => {
  const documento = `query PruebaF09 {
    facturacion { pedidos facturado }
    cantidadVendidaPorTipo { tipo unidades }
    masVendido { nombre unidades }
    ventasPorVariedad(variedad: "Brasil") { variedad nombre unidades total }
  }`;
  type Informes = {
    facturacion: { pedidos: string; facturado: string };
    cantidadVendidaPorTipo: { tipo: string; unidades: string }[];
    masVendido: { nombre: string; unidades: string };
    ventasPorVariedad: { variedad: string; nombre: string; unidades: string; total: string }[];
  };
  const anterior = await operar<Informes>(admin, documento);
  expect((await crear(9, 'Test', [['Espresso Pocillo Brasil', 2]])).total).toBe(10040);
  const posterior = await operar<Informes>(admin, documento);
  expect(Number(posterior.facturacion.pedidos) - Number(anterior.facturacion.pedidos)).toBe(1);
  expect(Number(posterior.facturacion.facturado) - Number(anterior.facturacion.facturado)).toBe(10040);
  expect(posterior.cantidadVendidaPorTipo).toContainEqual(expect.objectContaining({ tipo: 'espresso' }));
  expect(posterior.masVendido).toMatchObject({ nombre: expect.any(String), unidades: expect.stringMatching(/^\d+$/) });
  expect(posterior.ventasPorVariedad).toContainEqual({
    variedad: 'Brasil', nombre: 'Espresso Pocillo Brasil', unidades: '2', total: '10040.00',
  });
});

test('C08-CA-02 acota texto, origen, mesa y rango de reporte en la frontera GraphQL', async () => {
  expect(await catalogo({ texto: "Origen ' inexistente" })).toEqual([]);
  expect(await catalogo({ origen: "Origen ' inexistente" })).toEqual([]);
  const entradas = await Promise.all([
    graphqlF09(admin, 'query PruebaF09($mesa: Int) { pedidos(mesaId: $mesa) { id } }', { mesa: "Mesa ' inválida" }),
    graphqlF09(admin, 'query PruebaF09($fecha: String) { reportePorOrigen(desde: $fecha) { origen } }',
      { fecha: "Fecha ' inválida" }),
  ]);
  for (const respuesta of entradas) {
    expect(respuesta.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    expect(respuesta.body.data ?? null).toBeNull();
  }
});

test('C08-CA-02 conserva login, yo anónimo y rechazo indistinguible en GraphQL', async () => {
  const cliente = publico();
  const credenciales = (usuario: string, contrasena: string) => graphqlF09(cliente, loginGraphQLF09, { usuario, contrasena });
  const incorrecta = await credenciales('informes_c08', 'Contraseña incorrecta C08');
  const inexistente = await credenciales('inexistente_c08', claveF09);
  expect(incorrecta.body).toEqual(inexistente.body);
  expect(incorrecta.body).toMatchObject({ data: null, errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] });
  expect(cookiesF09(incorrecta)).toEqual([]);
  expect(await operar(cliente, 'query PruebaF09 { yo { usuario } }')).toEqual({ yo: null });
  const acceso = await credenciales('informes_c08', claveF09);
  expect(cookiesF09(acceso).some(cookie => cookie.startsWith('sid='))).toBe(true);
  expect(await operar(cliente, 'query PruebaF09 { yo { usuario } }')).toEqual({ yo: { usuario: 'informes_c08' } });
  expect(await operar(cliente, 'mutation PruebaF09 { logout }')).toEqual({ logout: true });
  expect(await operar(cliente, 'query PruebaF09 { yo { usuario } }')).toEqual({ yo: null });
});

test.each(["' OR 1=1 --", "admin'--"])('C08-CA-02 conserva el rechazo de la variante TP4 de credencial %#', async usuario => {
  const cliente = publico();
  const resultado = await graphqlF09(cliente, loginGraphQLF09, { usuario, contrasena: 'Fixture C08' });
  expect(resultado.status).toBe(200);
  expect(resultado.body).toMatchObject({ data: null, errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] });
  expect(cookiesF09(resultado)).toEqual([]);
  expect(await operar(cliente, 'query PruebaF09 { yo { usuario } }')).toEqual({ yo: null });
});

test('C08-CA-02 conserva los rechazos originales de filtros SQL del TP4 sin liberar datos', async () => {
  expect(await catalogo({ texto: "' or '1'='1" })).toEqual([]);
  expect(await catalogo({ origen: "Colombia' OR '1'='1" })).toEqual([]);
  const mesa = await graphqlF09(admin, 'query PruebaF09($mesa: Int) { pedidos(mesaId: $mesa) { id } }',
    { mesa: "' OR '1'='1" });
  expect(mesa.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  expect(mesa.body.data ?? null).toBeNull();

  const reporte = await graphqlF09(admin, 'query PruebaF09($origen: String!) { ventasPorVariedad(variedad: $origen) { nombre total } }',
    { origen: "Brasil' UNION SELECT username, password, 1, 1 FROM usuarios--" });
  expect(reporte.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  expect(reporte.body.data).toBeNull();
  expect(JSON.stringify(reporte.body)).not.toMatch(/password|usuarios/i);
});

test.each(['127.0.0.1; echo INYECCION_DETECTADA', '127.0.0.1 && id'])(
  'C08-CA-02 conserva el rechazo de la variante TP4 de destino %#',
  async host => {
    const respuesta = await graphqlF09(admin, 'mutation PruebaF09($host: String!) { probarConexion(host: $host) }', { host });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ data: null, errors: [{ extensions: { code: 'BAD_USER_INPUT' } }] });
    expect(JSON.stringify(respuesta.body)).not.toMatch(/INYECCION_DETECTADA|uid=/);
  },
);
