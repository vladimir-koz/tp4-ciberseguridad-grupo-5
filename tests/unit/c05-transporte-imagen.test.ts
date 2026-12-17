import { afterEach, beforeEach, expect, test, vi } from 'vitest';

type Carga = { nombre: string; contenidoBase64: string };
type Resultado = {
  ok: boolean;
  status: number | null;
  data: Record<string, unknown> | null;
  errores: Array<{ tipo: string; codigo: string; mensaje: string; ruta: unknown }>;
};
type Modulo = { subirImagen?: (carga: Carga, token: string) => Promise<Resultado> };

const token = 'ab'.repeat(32);
const carga = { nombre: 'c05.png', contenidoBase64: 'aW1hZ2Vu' };
const recibida = { mensaje: 'Archivo subido.', url: '/uploads/123e4567-e89b-12d3-a456-426614174000.png', tipo: 'image/png', bytes: 6 };
const red = vi.fn<typeof fetch>();

async function transportar(datos = carga, csrf = token) {
  const { subirImagen } = await vi.importActual<Modulo>('../../src/public/js/graphql.js');
  expect(subirImagen, 'Falta el transporte compartido de la excepción de imágenes').toBeTypeOf('function');
  return subirImagen!(datos, csrf);
}

beforeEach(() => { red.mockReset(); vi.stubGlobal('fetch', red); });
afterEach(() => vi.unstubAllGlobals());

test('C05-CA-02 el transporte común envía el POST REST único con JSON y token y reconoce HTTP 201', async () => {
  red.mockResolvedValueOnce(Response.json(recibida, { status: 201 }));
  expect(await transportar()).toEqual({ ok: true, status: 201, data: recibida, errores: [] });
  expect(red).toHaveBeenCalledTimes(1);
  const [url, opciones] = red.mock.calls[0];
  expect(url).toBe('/api/admin/imagenes');
  expect(opciones).toMatchObject({ method: 'POST', credentials: 'same-origin', redirect: 'error' });
  const cabeceras = new Headers(opciones?.headers);
  expect(cabeceras.get('Content-Type')).toBe('application/json');
  expect(cabeceras.get('X-CSRF-Token')).toBe(token);
  expect(JSON.parse(String(opciones?.body))).toEqual(carga);
});

test('C05-CA-02 el transporte conserva el código CSRF y entrega el rechazo sin reintentar', async () => {
  red.mockResolvedValueOnce(Response.json({ error: 'Token anti-CSRF inválido o ausente.', codigo: 'csrf_invalido' }, { status: 403 }));
  expect(await transportar()).toMatchObject({
    ok: false, status: 403, data: null,
    errores: [{ tipo: 'http', codigo: 'csrf_invalido', mensaje: 'Token anti-CSRF inválido o ausente.' }],
  });
  expect(red).toHaveBeenCalledTimes(1);
});

test('C05-CA-02 sin token no inicia el POST', async () => {
  const resultado = await transportar(carga, '');
  expect(resultado).toMatchObject({ ok: false, status: null, data: null, errores: [{ tipo: 'solicitud_invalida' }] });
  expect(red).not.toHaveBeenCalled();
});

test.each([
  { nombre: 'HTML', respuesta: () => new Response('<p>Detalle interno de fixture</p>', { status: 502, headers: { 'Content-Type': 'text/html' } }), status: 502 },
  { nombre: 'respuesta 201 incompleta', respuesta: () => Response.json({ url: '/uploads/fixture.png' }, { status: 201 }), status: 201 },
  { nombre: 'respuesta 200 ajena al contrato', respuesta: () => Response.json(recibida, { status: 200 }), status: 200 },
])('C05-CA-03 normaliza $nombre sin mostrar la respuesta cruda', async ({ respuesta, status }) => {
  red.mockResolvedValueOnce(respuesta());
  const resultado = await transportar();
  expect(resultado).toMatchObject({ ok: false, status, data: null, errores: [{ mensaje: expect.any(String) }] });
  expect(JSON.stringify(resultado)).not.toContain('<p>');
  expect(JSON.stringify(resultado)).not.toContain('Detalle interno de fixture');
});

test('C05-CA-03 oculta el detalle de un error de red y no reenvía el archivo', async () => {
  red.mockRejectedValueOnce(new Error('Detalle interno de fixture'));
  expect(await transportar()).toMatchObject({ ok: false, status: null, data: null, errores: [{ tipo: 'red' }] });
  expect(red).toHaveBeenCalledTimes(1);
});
