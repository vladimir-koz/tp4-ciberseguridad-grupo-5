import { readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import config from '../../src/config';
import { sesiones } from '../../src/middleware/sesion';
import {
  claveF09, clienteF09, cuentaF09, erroresF09, graphqlF09, hostF09, loginGraphQLF09, origenF09, tokenRestF09,
  type ClienteF09,
} from '../fixtures/f09-http';

const ruta = '/api/admin/imagenes';
const rutaLegada = '/api/admin/subir-archivo';
const admin = 'c05_imagen_admin';
const cliente = 'c05_imagen_cliente';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+X1sAAAAASUVORK5CYII=', 'base64');
const carga = { nombre: 'foto-c05.png', contenidoBase64: png.toString('base64') };
const limite = 512 * 1024;
let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => {
  aplicacion = await crearAplicacion();
  await cuentaF09(admin, 'admin');
  await cuentaF09(cliente, 'cliente');
});
afterAll(async () => {
  sesiones.clear();
  await aplicacion?.cerrar();
});

async function iniciar(agente: ClienteF09, usuario: string) {
  const res = await graphqlF09(agente, loginGraphQLF09, { usuario, contrasena: claveF09 });
  expect(res.status).toBe(200);
  expect(res.body.errors).toBeUndefined();
  expect(res.body.data.login.usuario).toBe(usuario);
  return agente;
}

async function autenticar(usuario = admin) {
  return iniciar(clienteF09(aplicacion.app), usuario);
}

async function tokenDeImagen(agente: ClienteF09): Promise<string> {
  const res = await graphqlF09(agente, 'mutation PruebaF09 { csrfTokenImagenes }');
  expect(res.status).toBe(200);
  expect(res.body.errors).toBeUndefined();
  expect(res.body.data.csrfTokenImagenes).toMatch(/^[0-9a-f]{64}$/);
  return res.body.data.csrfTokenImagenes;
}

function subir(agente: ClienteF09, token?: string, datos = carga, url = ruta, origen = origenF09) {
  const solicitud = agente.post(url).set('Host', hostF09).set('Origin', origen).set('Content-Type', 'application/json');
  if (token !== undefined) solicitud.set('X-CSRF-Token', token);
  return solicitud.send(datos);
}

async function archivos() { return (await readdir(config.uploadsDir)).sort(); }

describe('C05-CA-02 ruta definitiva de imágenes', () => {
  test('acepta token F09, confina el archivo y sirve el PNG con su tipo y CSP', async () => {
    const agente = await autenticar();
    const antes = await archivos();
    const res = await subir(agente, await tokenDeImagen(agente), { ...carga, nombre: 'carpeta/foto-c05.png' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ mensaje: 'Archivo subido.', tipo: 'image/png', bytes: png.length });
    expect(res.body.url).toMatch(/^\/uploads\/[\da-f-]{36}\.png$/);
    const nombre = basename(res.body.url);
    expect(await archivos()).toEqual([...antes, nombre].sort());
    expect(await readFile(join(config.uploadsDir, nombre))).toEqual(png);
    const publicada = await agente.get(res.body.url);
    expect(publicada.status).toBe(200);
    expect(publicada.headers['content-type']).toMatch(/^image\/png\b/);
    expect(publicada.headers['content-security-policy']).toContain('sandbox');
    expect(publicada.body).toEqual(png);
  });

  test('mantiene el alias anterior protegido para los consumidores transitorios', async () => {
    const agente = await autenticar();
    const antes = await archivos();
    const res = await subir(agente, await tokenDeImagen(agente), carga, rutaLegada);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tipo: 'image/png', bytes: png.length });
    expect(await archivos()).toHaveLength(antes.length + 1);
  });

  test('GET de la ruta no ejecuta la subida', async () => {
    const agente = await autenticar();
    const antes = await archivos();
    const res = await agente.get(ruta);
    expect([404, 405]).toContain(res.status);
    expect(await archivos()).toEqual(antes);
  });

  test('la subida no acepta origen ajeno ni una solicitud sin token', async () => {
    const agente = await autenticar();
    const token = await tokenDeImagen(agente);
    const antes = await archivos();
    const origenAjeno = await subir(agente, token, carga, ruta, 'http://otro-origen.test');
    expect(origenAjeno).toMatchObject({ status: 403, body: { codigo: 'origen_invalido' } });
    const sinToken = await subir(agente);
    expect(sinToken).toMatchObject({ status: 403, body: { codigo: 'csrf_invalido' } });
    expect(await archivos()).toEqual(antes);
  });

  test.each([{ usuario: cliente, status: 403 }, { usuario: null, status: 401 }])(
    'la subida rechaza a una identidad sin ADMIN con HTTP $status aun con CSRF válido', async ({ usuario, status }) => {
      const agente = usuario ? await autenticar(usuario) : clienteF09(aplicacion.app);
      const res = await graphqlF09(agente, 'mutation PruebaF09 { csrfTokenImagenes }');
      erroresF09(res, usuario ? 'FORBIDDEN' : 'UNAUTHENTICATED');
      const token = await tokenRestF09(agente);
      const antes = await archivos();
      expect((await subir(agente, token)).status).toBe(status);
      expect(await archivos()).toEqual(antes);
    },
  );

  test('la renovación de sesión y otra cookie no admiten el token previo de otra sesión', async () => {
    const origen = await autenticar();
    const destino = await autenticar();
    const token = await tokenDeImagen(origen);
    await tokenDeImagen(destino);
    const antes = await archivos();
    const cruzada = await subir(destino, token);
    expect(cruzada).toMatchObject({ status: 403, body: { codigo: 'csrf_invalido' } });
    await iniciar(origen, admin);
    const antigua = await subir(origen, token);
    expect(antigua).toMatchObject({ status: 403, body: { codigo: 'csrf_invalido' } });
    expect(await archivos()).toEqual(antes);
    expect((await subir(origen, await tokenDeImagen(origen))).status).toBe(201);
  });

  test.each([
    { nombre: 'extensión no admitida', datos: { ...carga, nombre: 'foto.txt' } },
    { nombre: 'firma discordante', datos: { ...carga, nombre: 'foto.jpg' } },
    { nombre: 'contenido distinto de imagen', datos: { ...carga, contenidoBase64: Buffer.from('texto de fixture').toString('base64') } },
    { nombre: 'Base64 inválido', datos: { ...carga, contenidoBase64: 'no-es-base64' } },
  ])('rechaza $nombre sin escribir', async ({ datos }) => {
    const agente = await autenticar();
    const antes = await archivos();
    const res = await subir(agente, await tokenDeImagen(agente), datos);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await archivos()).toEqual(antes);
  });

  test('aplica el máximo decodificado de 512 KiB y mantiene el límite REST frente al límite GraphQL', async () => {
    const agente = await autenticar();
    const token = await tokenDeImagen(agente);
    const antes = await archivos();
    const imagenDe = (bytes: number) => Buffer.concat([png, Buffer.alloc(bytes - png.length)]);
    const demasiadoGrande = { ...carga, contenidoBase64: imagenDe(limite + 1).toString('base64') };
    expect((await subir(agente, token, demasiadoGrande)).status).toBe(413);
    expect(await archivos()).toEqual(antes);

    const imagen = imagenDe(limite);
    const exactamente = { ...carga, contenidoBase64: imagen.toString('base64') };
    const bytes = Buffer.byteLength(JSON.stringify(exactamente));
    expect(bytes).toBeGreaterThan(102400);
    expect(bytes).toBeLessThan(1024 * 1024);
    const res = await subir(agente, token, exactamente);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tipo: 'image/png', bytes: limite });
    expect(await readFile(join(config.uploadsDir, basename(res.body.url)))).toEqual(imagen);
  });
});
