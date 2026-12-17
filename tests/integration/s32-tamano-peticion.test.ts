import { csrfFixtureF09 } from '../fixtures/f09-http';
import { once } from 'node:events';
import { readFile, readdir } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { basename, join } from 'node:path';
import { crc32, deflateSync, gzipSync } from 'node:zlib';
import { ApolloServer } from '@apollo/server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import config from '../../src/config';
import { cookieCruda, crearUsuarioDePrueba, prepararBase } from '../helpers';

const host = 'origen.test';
const origenPropio = `http://${host}`;
const tipoJson = 'application/json; charset=utf-8';
const limiteGraphQL = 102400;
const limiteRest = 1024 * 1024;
const limiteImagen = 512 * 1024;
const errorTamano = { error: 'La solicitud supera el límite de tamaño.' };
const operacion = {
  operationName: 'LimitePeticion',
  query: 'query LimitePeticion { yo { usuario } }\n# ',
  variables: {},
};
const bytesOperacion = Buffer.byteLength(JSON.stringify(operacion), 'utf8');

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => {
  aplicacion = await crearAplicacion();
});
afterAll(async () => { await aplicacion?.cerrar(); });
afterEach(() => vi.restoreAllMocks());

function cuerpoGraphQL(bytes: number, sufijo = ''): string {
  const relleno = 'a'.repeat(bytes - bytesOperacion - Buffer.byteLength(sufijo, 'utf8'));
  return JSON.stringify({ ...operacion, query: operacion.query + relleno + sufijo });
}

function enviarGraphQL(
  cuerpo: string, metodo: 'post' | 'put' = 'post', origen = origenPropio, tipo = tipoJson,
) {
  return request(aplicacion.app)[metodo]('/graphql')
    .set('Host', host).set('Origin', origen).set('Content-Type', tipo)
    .send(cuerpo);
}

async function verificarTamano(cuerpo: string, bytes: number, estado: 200 | 413): Promise<void> {
  expect(Buffer.byteLength(cuerpo, 'utf8')).toBe(bytes);
  const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest');
  const respuesta = await enviarGraphQL(cuerpo);

  expect.soft(respuesta.status).toBe(estado);
  if (estado === 200) {
    expect.soft(respuesta.body).toStrictEqual({ data: { yo: null } });
    expect.soft(ejecutar).toHaveBeenCalledTimes(1);
  } else {
    expect.soft(respuesta.body).toStrictEqual(errorTamano);
    expect.soft(ejecutar).not.toHaveBeenCalled();
  }
}

test.each([
  { bytes: limiteGraphQL - 1, estado: 200 },
  { bytes: limiteGraphQL, estado: 200 },
  { bytes: limiteGraphQL + 1, estado: 413 },
] as const)(
  'S32-CA-01 admite 102399 y 102400 bytes y rechaza 102401 antes de Apollo ($bytes bytes)',
  async ({ bytes, estado }) => {
    await verificarTamano(cuerpoGraphQL(bytes), bytes, estado);
  },
);

describe('Cuerpos gzip', () => {
  let servidor: Server | undefined;
  let origen: string;

  beforeAll(async () => {
    servidor = createServer(aplicacion.app).listen(0, '127.0.0.1');
    await once(servidor, 'listening');
    const direccion = servidor.address();
    if (!direccion || typeof direccion === 'string') throw new Error('Falta la dirección HTTP de la prueba gzip.');
    origen = `http://127.0.0.1:${direccion.port}`;
  });

  afterAll(async () => {
    if (!servidor?.listening) return;
    const cerrado = once(servidor, 'close');
    servidor.close();
    await cerrado;
  });

  test.each([
    { bytes: limiteGraphQL, estado: 200, cuerpoEsperado: { data: { yo: null } }, llamadas: 1 },
    { bytes: limiteGraphQL + 1, estado: 413, cuerpoEsperado: errorTamano, llamadas: 0 },
  ] as const)(
    'S32-CA-01 aplica el límite al cuerpo gzip descomprimido ($bytes bytes)',
    async ({ bytes, estado, cuerpoEsperado, llamadas }) => {
      const cuerpo = cuerpoGraphQL(bytes);
      expect(Buffer.byteLength(cuerpo, 'utf8')).toBe(bytes);
      const comprimido = Uint8Array.from(gzipSync(cuerpo));
      expect(comprimido.length).toBeLessThan(limiteGraphQL);
      const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest');
      const respuesta = await fetch(`${origen}/graphql`, {
        method: 'POST',
        headers: { Origin: origen, 'Content-Type': tipoJson, 'Content-Encoding': 'gzip' },
        body: comprimido,
        signal: AbortSignal.timeout(5000),
      });

      expect.soft(respuesta.status).toBe(estado);
      expect.soft(await respuesta.json()).toStrictEqual(cuerpoEsperado);
      expect.soft(ejecutar).toHaveBeenCalledTimes(llamadas);
    },
  );
});

test.each([
  { caso: 'ASCII al límite', bytes: limiteGraphQL, caracteres: limiteGraphQL, sufijo: '', estado: 200 },
  { caso: 'misma longitud con é', bytes: limiteGraphQL + 1, caracteres: limiteGraphQL, sufijo: 'é', estado: 413 },
  { caso: 'multibyte al límite', bytes: limiteGraphQL, caracteres: limiteGraphQL - 1, sufijo: 'é', estado: 200 },
] as const)('S32-CA-03 cuenta bytes UTF-8 en el cuerpo JSON ($caso)', async ({ bytes, caracteres, sufijo, estado }) => {
  const cuerpo = cuerpoGraphQL(bytes, sufijo);
  expect(cuerpo.length).toBe(caracteres);
  await verificarTamano(cuerpo, bytes, estado);
});

test.each([
  { caso: 'método', metodo: 'put', origen: origenPropio, tipo: tipoJson, estado: 405, error: 'Método no permitido.' },
  { caso: 'origen', metodo: 'post', origen: 'http://externo.test', tipo: tipoJson, estado: 403, error: 'Origen no permitido.' },
  { caso: 'tipo', metodo: 'post', origen: origenPropio, tipo: 'text/plain', estado: 415, error: 'Se requiere application/json.' },
] as const)(
  'S32-CA-04 conserva la precedencia de los controles de transporte ($caso)',
  async ({ metodo, origen, tipo, estado, error }) => {
    const cuerpo = cuerpoGraphQL(limiteGraphQL + 1);
    expect(Buffer.byteLength(cuerpo, 'utf8')).toBe(limiteGraphQL + 1);
    const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest');
    const respuesta = await enviarGraphQL(cuerpo, metodo, origen, tipo);

    expect.soft(respuesta.status).toBe(estado);
    expect.soft(respuesta.body).toStrictEqual({ error });
    expect.soft(respuesta.headers.allow).toBe(estado === 405 ? 'POST' : undefined);
    expect.soft(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    expect.soft(ejecutar).not.toHaveBeenCalled();
  },
);

test.each([
  { bytes: limiteGraphQL, estado: 400, error: { error: 'Solicitud JSON inválida.' } },
  { bytes: limiteGraphQL + 1, estado: 413, error: errorTamano },
])('S32-CA-04 conserva la precedencia de los controles de transporte (arreglo de $bytes bytes)', async ({ bytes, estado, error }) => {
  const cuerpo = `[${cuerpoGraphQL(bytes - 2)}]`;
  expect(Buffer.byteLength(cuerpo, 'utf8')).toBe(bytes);
  const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest');
  const respuesta = await enviarGraphQL(cuerpo);

  expect.soft(respuesta.status).toBe(estado);
  expect.soft(respuesta.body).toStrictEqual(error);
  expect.soft(ejecutar).not.toHaveBeenCalled();
});

function bloquePng(tipo: string, datos: Buffer): Buffer {
  const contenido = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const bloque = Buffer.alloc(datos.length + 12);
  bloque.writeUInt32BE(datos.length);
  contenido.copy(bloque, 4);
  bloque.writeUInt32BE(crc32(contenido), bloque.length - 4);
  return bloque;
}

function imagenPng(bytes: number): Buffer {
  const firma = Buffer.from('89504e470d0a1a0a', 'hex');
  const cabecera = bloquePng('IHDR', Buffer.from('00000001000000010800000000', 'hex'));
  const pixeles = bloquePng('IDAT', deflateSync(Buffer.from([0, 0])));
  const cierre = bloquePng('IEND', Buffer.alloc(0));
  const etiqueta = Buffer.from('Nota\0', 'ascii');
  // Un bloque de texto válido permite ajustar el tamaño del PNG de un píxel.
  const relleno = Buffer.alloc(bytes - firma.length - cabecera.length - pixeles.length - cierre.length - 12 - etiqueta.length, 0x61);
  const texto = bloquePng('tEXt', Buffer.concat([etiqueta, relleno]));
  return Buffer.concat([firma, cabecera, texto, pixeles, cierre]);
}

function cuerpoDeCarga(imagen: Buffer): string {
  return JSON.stringify({ nombre: 's32-fixture.png', contenidoBase64: imagen.toString('base64') });
}

async function sesionConCsrf(rol: 'admin' | 'cliente'): Promise<{ cookie: string; token: string }> {
  const { res } = await crearUsuarioDePrueba(`s32_${rol}`, 'S32-fixture-local', rol);
  expect(res.status).toBe(200);
  const sid = cookieCruda(res).split(';', 1)[0];
  expect(sid).toMatch(/^sid=.+/);

  if (rol === 'cliente') return csrfFixtureF09(sid.slice(4));
  const csrf = await request(aplicacion.app).post('/graphql').set('Cookie', sid)
    .send({ operationName: 'TokenS32', query: 'mutation TokenS32 { csrfTokenImagenes }' });
  expect(csrf.body.errors).toBeUndefined();
  return { cookie: `${sid}; ${cookieCruda(csrf).split(';', 1)[0]}`, token: csrf.body.data.csrfTokenImagenes };
}

function subir(cuerpo: string, cookie: string, token?: string) {
  const peticion = request(aplicacion.app).post('/api/admin/imagenes')
    .set('Host', host).set('Origin', origenPropio)
    .set('Content-Type', tipoJson).set('Cookie', cookie);
  if (token !== undefined) peticion.set('X-CSRF-Token', token);
  return peticion.send(cuerpo);
}

test('S32-CA-02 conserva los límites y controles de la carga REST', async () => {
  await prepararBase();
  const admin = await sesionConCsrf('admin');
  const cliente = await sesionConCsrf('cliente');
  const imagen = imagenPng(limiteImagen);
  const imagenExcedida = imagenPng(limiteImagen + 1);
  expect(imagen.length).toBe(limiteImagen);
  expect(imagenExcedida.length).toBe(limiteImagen + 1);

  const admitida = cuerpoDeCarga(imagen);
  const excedida = cuerpoDeCarga(imagenExcedida);
  for (const cuerpo of [admitida, excedida]) {
    const bytes = Buffer.byteLength(cuerpo, 'utf8');
    expect(bytes).toBeGreaterThan(limiteGraphQL);
    expect(bytes).toBeLessThan(limiteRest);
  }
  const excedidaRest = admitida + ' '.repeat(limiteRest + 1 - Buffer.byteLength(admitida, 'utf8'));
  expect(Buffer.byteLength(excedidaRest, 'utf8')).toBe(limiteRest + 1);

  const rechazoArchivo = await subir(excedida, admin.cookie, admin.token);
  expect.soft(rechazoArchivo.status).toBe(413);
  expect.soft(rechazoArchivo.body).toStrictEqual({ error: 'El archivo supera el tamaño máximo de 512 KB.' });

  const rechazoGeneral = await subir(excedidaRest, admin.cookie, admin.token);
  expect.soft(rechazoGeneral.status).toBe(413);
  expect.soft(rechazoGeneral.body).toStrictEqual({ error: 'No se pudo procesar la solicitud.' });

  const rechazoCsrf = await subir(admitida, admin.cookie);
  expect.soft(rechazoCsrf.status).toBe(403);
  expect.soft(rechazoCsrf.body).toStrictEqual({ error: 'Token anti-CSRF inválido o ausente.', codigo: 'csrf_invalido' });

  const rechazoRol = await subir(admitida, cliente.cookie, cliente.token);
  expect.soft(rechazoRol.status).toBe(403);
  expect.soft(rechazoRol.body).toStrictEqual({ error: 'No tenés permisos para esta operación.' });
  expect(await readdir(config.uploadsDir)).toEqual([]);

  const aceptada = await subir(admitida, admin.cookie, admin.token);
  expect(aceptada.status).toBe(201);
  expect(aceptada.body).toMatchObject({ mensaje: 'Archivo subido.', tipo: 'image/png', bytes: limiteImagen });
  expect(aceptada.body.url).toMatch(/^\/uploads\/[0-9a-f-]+\.png$/);
  const nombre = basename(aceptada.body.url);
  expect(await readdir(config.uploadsDir)).toEqual([nombre]);
  expect((await readFile(join(config.uploadsDir, nombre))).equals(imagen)).toBe(true);
});
