import { afterEach, expect, test, vi } from 'vitest';
import { prepararDOM } from '../fixtures/dom-menu';

type Solicitud = { operationName: string; query: string; variables: Record<string, unknown> };
type Responder = (solicitud: Solicitud) => Response | Promise<Response>;

const mesa4 = { id: '104', numero: 4 };
const mesa7 = { id: '107', numero: 7 };
const expreso = { id: 24, nombre: 'Espresso Mediano Colombia', precio: 6200, cantidad: 2 };
const muffin = { id: '31', nombre: 'Muffin de chocolate', precio: 2500, cantidad: 1 };
const carritoReferencia = JSON.stringify([expreso, muffin]);

const json = (valor: unknown, status = 200) => Response.json(valor, { status });
const inventario = (...mesas: { id: string; numero: number }[]) => json({ data: { mesas } });
const confirmado = (mesa: typeof mesa4 | null = mesa4) => json({
  data: { crearPedido: { id: '51', estado: 'PENDIENTE', total: 17220, mesa } },
});
const rechazo = (mensaje: string, data?: unknown) =>
  json({ ...(data ? { data } : {}), errors: [{ message: mensaje, extensions: { code: 'BAD_USER_INPUT' } }] });
const esperar = () => vi.advanceTimersByTimeAsync(0);

async function preparar(opciones: { guardado?: string; mesas?: Responder; crear?: Responder } = {}) {
  vi.useFakeTimers();
  vi.resetModules();

  const dom = prepararDOM();
  let guardado = opciones.guardado ?? carritoReferencia;
  const storage = {
    getItem: vi.fn(() => guardado),
    setItem: vi.fn((_clave: string, valor: string) => { guardado = valor; }),
  };
  const solicitudes: Solicitud[] = [];
  const fetch = vi.fn(async (ruta: string, init?: RequestInit) => {
    if (ruta === '/graphql') {
      const solicitud: Solicitud = JSON.parse(String(init?.body));
      solicitudes.push(solicitud);
      switch (solicitud.operationName) {
        case 'Catalogo':
          return json({ data: { productos: [{
            id: '24', nombre: expreso.nombre, tipo: 'EXPRESO', tamanio: 'Mediano', descripcion: null,
            precio: 7360, variedad: { nombre: 'Colombia' },
          }] } });
        case 'VariedadesMenu':
          return json({ data: { variedades: [{ nombre: 'Colombia' }] } });
        case 'MesasParaPedido':
          return opciones.mesas?.(solicitud) ?? inventario(mesa4, mesa7);
        case 'IdentidadSitio':
          return json({ data: { yo: { usuario: 'ana', nombre: 'Ana' } } });
        case 'ResenasSitio':
          return json({ data: { resenas: [{ id: '3', autor: 'Ana', texto: 'Muy buen café', puntaje: 5, creadaEn: null }] } });
        case 'PublicarResenaSitio':
          return json({ data: { crearResena: {
            id: '10', autor: 'ana', texto: 'Muy buen café', puntaje: 5, creadaEn: '2026-12-09T15:00:00.000Z',
          } } });
        case 'CrearPedido':
          return opciones.crear?.(solicitud) ?? confirmado();
      }
    }
    if (ruta === '/api/csrf-token') return json({ token: 'token-de-prueba' });
    if (ruta === '/api/pedidos') return json({ id: 3, mesa: '4', total: 14900 }, 201);
    if (ruta === '/api/comentarios') {
      if (init?.method === 'POST') return json({ id: 10 }, 201);
      return json({ comentarios: [{ autor: 'Ana', texto: 'Muy buen café', calificacion: 5 }] });
    }
    throw new Error('Ruta inesperada del sitio: ' + ruta);
  });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', dom.documento);
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('fetch', fetch);
  await vi.importActual('../../src/public/js/app.js');
  await esperar();

  return {
    ...dom, fetch, storage, guardado: () => guardado,
    altas: () => solicitudes.filter(solicitud => solicitud.operationName === 'CrearPedido'),
    consultas: () => solicitudes.filter(solicitud => solicitud.operationName === 'MesasParaPedido'),
    publicaciones: () => solicitudes.filter(solicitud => solicitud.operationName === 'PublicarResenaSitio'),
  };
}

async function seleccionar(menu: Awaited<ReturnType<typeof preparar>>, id: string) {
  menu.mesa.value = id;
  await menu.mesa.disparar('change');
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('C03-CA-01 muestra el comprobante de F04 y vacía el carrito solo al confirmar', async () => {
  const menu = await preparar();
  await seleccionar(menu, mesa4.id);
  expect(menu.total.textContent).toMatch(/14[.]900/);
  expect(menu.confirmadoId.textContent).toBe('');

  await menu.pedido.disparar('submit');
  await esperar();

  expect(menu.confirmadoId.textContent).toBe('51');
  expect(menu.comprobante.textContent).toMatch(/pendiente/i);
  expect(menu.comprobante.textContent).toMatch(/mesa 4/i);
  expect(menu.comprobante.textContent).toMatch(/17[.]220/);
  expect(JSON.parse(menu.guardado())).toEqual([]);
  expect(menu.total.textContent).toMatch(/0,00/);
  expect(menu.pedido.reset).toHaveBeenCalledOnce();
  expect(menu.fetch).toHaveBeenCalledWith('/graphql', expect.objectContaining({ credentials: 'same-origin' }));
});

test('C03-CA-03 usa el ID de la mesa y serializa solo los datos de F04 en variables', async () => {
  const menu = await preparar();
  await seleccionar(menu, mesa4.id);
  menu.cliente.value = '  Ana "de prueba"  ';
  await menu.pedido.disparar('submit');
  await esperar();

  expect(menu.altas()).toMatchObject([{
    operationName: 'CrearPedido',
    query: expect.stringMatching(/mutation\s+CrearPedido\s*\(\$input:\s*NuevoPedidoInput!\)/),
    variables: { input: { mesaId: 104, cliente: 'Ana "de prueba"', items: [
      { productoId: '24', cantidad: 2 }, { productoId: '31', cantidad: 1 },
    ] } },
  }]);
  expect(menu.altas()[0].variables).toEqual({ input: { mesaId: 104, cliente: 'Ana "de prueba"', items: [
    { productoId: '24', cantidad: 2 }, { productoId: '31', cantidad: 1 },
  ] } });
  expect(menu.altas()[0].query).not.toMatch(/cliente|Ana de prueba|\b104\b/);
});

test('C03-CA-03 un retiro omite la mesa y el contacto vacío y muestra el retiro confirmado', async () => {
  const menu = await preparar({ crear: () => confirmado(null) });
  await seleccionar(menu, '');
  menu.cliente.value = '   ';
  await menu.pedido.disparar('submit');
  await esperar();

  expect(menu.altas().map(({ variables }) => variables)).toEqual([{ input: { items: [
    { productoId: '24', cantidad: 2 }, { productoId: '31', cantidad: 1 },
  ] } }]);
  expect(menu.comprobante.textContent).toMatch(/retir/i);
  expect(menu.confirmadoId.textContent).toBe('51');
});

test('C03-CA-03 admite 20 filas y cantidades de 1 y 20', async () => {
  const lineas = Array.from({ length: 20 }, (_, i) => ({ ...expreso, id: i + 1, cantidad: i ? 1 : 20 }));
  const menu = await preparar({ guardado: JSON.stringify(lineas), crear: () => confirmado(null) });
  await menu.pedido.disparar('submit');
  await esperar();
  expect(menu.altas().map(({ variables }) => variables)).toEqual([{ input: { items: lineas.map(({ id, cantidad }) => ({
    productoId: String(id), cantidad,
  })) } }]);
});

test.each([
  { caso: 'carrito vacío', guardado: '[]', cliente: '' },
  { caso: '21 filas', guardado: JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ ...expreso, id: i + 1 }))), cliente: '' },
  { caso: 'cantidad 21', guardado: JSON.stringify([{ ...expreso, cantidad: 21 }]), cliente: '' },
  { caso: 'contacto demasiado corto', guardado: carritoReferencia, cliente: ' A ' },
  { caso: 'contacto demasiado largo', guardado: carritoReferencia, cliente: 'a'.repeat(41) },
])('C03-CA-03 explica $caso antes de llamar al servidor', async ({ guardado, cliente }) => {
  const menu = await preparar({ guardado });
  menu.cliente.value = cliente;
  await menu.pedido.disparar('submit');
  await esperar();

  expect.soft(menu.fetch.mock.calls.some(([ruta]) => ruta === '/api/pedidos')).toBe(false);
  expect.soft(menu.altas()).toHaveLength(0);
  expect.soft(menu.guardado()).toBe(guardado);
  expect(menu.feedback.textContent).toMatch(/carrito|pedido|cantidad|contacto|nombre/i);
  expect(menu.enviar.disabled).toBe(false);
});

test('C03-CA-04 recorre páginas antes de ofrecer retiro y números visibles con sus IDs reales', async () => {
  const filas = Array.from({ length: 50 }, (_, i) => ({ id: String(i + 300), numero: i + 20 }));
  const menu = await preparar({
    mesas: ({ variables }) => variables.offset === 0 ? inventario(...filas) : inventario(mesa7),
  });
  expect(menu.consultas().map(({ variables }) => variables)).toEqual([{ limit: 50, offset: 0 }, { limit: 50, offset: 50 }]);
  expect(menu.mesa.children).toHaveLength(52);
  expect(menu.mesa.children[0].getAttribute('value')).toBe('');
  expect(menu.mesa.children.at(-1)?.getAttribute('value')).toBe(mesa7.id);
  expect(menu.mesa.children.at(-1)?.textContent).toBe('Mesa 7');
});

test('C03-CA-04 una lectura fallida permite retiro y reintentar el inventario', async () => {
  let fallar = true;
  const menu = await preparar({
    mesas: () => fallar ? json({ data: { mesas: null } }) : inventario(mesa4),
    crear: () => confirmado(null),
  });
  expect.soft(menu.mesa.children.map(opcion => opcion.textContent)).toEqual(['Para retirar']);
  expect.soft(menu.estadoMesas.textContent).toMatch(/no se pudo|error|no es válida/i);
  await seleccionar(menu, '');
  await menu.pedido.disparar('submit');
  await esperar();
  expect.soft(menu.confirmadoId.textContent).toBe('51');

  fallar = false;
  await menu.reintentarMesas.disparar('click');
  await esperar();
  expect(menu.mesa.children.map(opcion => opcion.textContent)).toEqual(['Para retirar', 'Mesa 4']);
});

test('C03-CA-04 una mesa perdida tras refrescar exige elegir nuevamente', async () => {
  let respuesta = inventario(mesa4, mesa7);
  const menu = await preparar({
    mesas: () => respuesta.clone(),
    crear: () => rechazo('La mesa no está habilitada.'),
  });
  await seleccionar(menu, '999');
  await menu.pedido.disparar('submit');
  await esperar();
  expect.soft(menu.altas()).toHaveLength(0);
  expect.soft(menu.guardado()).toBe(carritoReferencia);

  await seleccionar(menu, mesa4.id);
  respuesta = inventario(mesa7);
  await menu.pedido.disparar('submit');
  await esperar();
  expect.soft(menu.consultas()).toHaveLength(2);
  expect.soft(menu.mesa.children.map(opcion => opcion.textContent)).toContain('Mesa 7');
  expect.soft(menu.estadoMesas.textContent).toMatch(/eleg|seleccion|disponible/i);
  await menu.pedido.disparar('submit');
  await esperar();
  expect(menu.altas()).toHaveLength(1);
  expect(menu.guardado()).toBe(carritoReferencia);
});

test('C03-CA-04 un fallo al refrescar conserva la selección y las opciones válidas', async () => {
  let carga = 0;
  const menu = await preparar({
    mesas: () => ++carga === 1 ? inventario(mesa4, mesa7) : rechazo('Inventario temporalmente no disponible.'),
    crear: () => rechazo('Un producto no está disponible.'),
  });
  await seleccionar(menu, mesa4.id);
  await menu.pedido.disparar('submit');
  await esperar();

  expect.soft(menu.consultas()).toHaveLength(2);
  expect.soft(menu.mesa.children.map(opcion => opcion.textContent)).toEqual(['Para retirar', 'Mesa 4', 'Mesa 7']);
  expect(menu.mesa.value).toBe(mesa4.id);
  expect(menu.estadoMesas.textContent).toContain('Inventario temporalmente no disponible.');
});

test('C03-CA-05 un intento pendiente bloquea otro envío y cambios al carrito', async () => {
  let resolver!: (respuesta: Response) => void;
  const enVuelo = new Promise<Response>(resolve => { resolver = resolve; });
  const menu = await preparar({ crear: () => enVuelo });
  await seleccionar(menu, mesa4.id);
  menu.cliente.value = 'Ana';
  const primero = menu.pedido.disparar('submit');
  const segundo = menu.pedido.disparar('submit');
  await esperar();

  expect.soft(menu.altas()).toHaveLength(1);
  expect.soft(menu.enviar.disabled).toBe(true);
  expect.soft(menu.cliente.disabled).toBe(true);
  const agregar = menu.grilla.buscar(nodo => nodo.dataset.id === '24')[0];
  expect.soft(agregar.disabled).toBe(true);
  await agregar.disparar('click');
  const quitar = menu.carrito.buscar(nodo => nodo.dataset.acc === 'quitar')[0];
  if (quitar) await quitar.disparar('click');
  expect.soft(menu.guardado()).toBe(carritoReferencia);
  expect.soft(menu.confirmadoId.textContent).toBe('');

  resolver(rechazo('Un producto no está disponible.'));
  await Promise.all([primero, segundo]);
  await esperar();
  expect.soft(menu.enviar.disabled).toBe(false);
  expect.soft(menu.cliente.value).toBe('Ana');
  expect.soft(menu.mesa.value).toBe(mesa4.id);
  expect(menu.guardado()).toBe(carritoReferencia);
});

test.each([
  { caso: 'error de dominio', responder: () => rechazo('<em>La mesa no está habilitada.</em>'), incierto: false },
  { caso: 'error con datos parciales', responder: () => rechazo('Solicitud rechazada.', { crearPedido: { id: '51' } }), incierto: false },
  { caso: 'respuesta inválida', responder: () => json({ data: { crearPedido: { id: '51', total: 17220 } } }), incierto: true },
  { caso: 'mesa distinta de la elegida', responder: () => confirmado(mesa7), incierto: true },
  { caso: 'error HTTP', responder: () => json({ estado: 'incompleto' }, 503), incierto: true },
  { caso: 'error de red', responder: () => Promise.reject(new Error('Red simulada')), incierto: true },
])('C03-CA-05 conserva la entrada y no reintenta ante $caso', async ({ responder, incierto }) => {
  const menu = await preparar({ crear: responder });
  await seleccionar(menu, mesa4.id);
  menu.cliente.value = 'Ana';
  await menu.pedido.disparar('submit');
  await esperar();

  expect.soft(menu.altas()).toHaveLength(1);
  expect.soft(menu.guardado()).toBe(carritoReferencia);
  expect.soft(menu.storage.setItem).not.toHaveBeenCalled();
  expect.soft(menu.pedido.reset).not.toHaveBeenCalled();
  expect.soft(menu.enviar.disabled).toBe(false);
  expect.soft(menu.cliente.value).toBe('Ana');
  expect.soft(menu.confirmadoId.textContent).toBe('');
  if (incierto) expect(menu.feedback.textContent).toMatch(/no se pudo confirmar.*verific/i);
  else expect(menu.feedback.textContent).toMatch(/mesa no está habilitada|solicitud rechazada/i);
});

test('C03-CA-06 presenta el error de pedido como texto y preserva el flujo GraphQL de reseñas', async () => {
  const mensaje = '<em>Un producto no está disponible.</em>';
  const menu = await preparar({ crear: () => rechazo(mensaje) });
  await seleccionar(menu, mesa4.id);
  await menu.pedido.disparar('submit');
  await esperar();
  expect.soft(menu.feedback.textContent).toContain(mensaje);
  expect.soft(menu.documento.creados.some(nodo => nodo.tagName === 'EM')).toBe(false);

  expect(menu.resenas.textContent).toContain('Muy buen café');
  menu.documento.getElementById('resena-texto')!.value = 'Muy buen café';
  menu.documento.getElementById('resena-calificacion')!.value = '5';
  await menu.resena.disparar('submit');
  await esperar();
  expect(menu.publicaciones().map(({ variables }) => variables)).toEqual([{ texto: 'Muy buen café', puntaje: 5 }]);
  expect(menu.fetch.mock.calls.some(([ruta]) => ruta === '/api/comentarios' || ruta === '/api/csrf-token')).toBe(false);
  expect(menu.feedback.textContent).toContain(mensaje);
  expect(menu.guardado()).toBe(carritoReferencia);
});
