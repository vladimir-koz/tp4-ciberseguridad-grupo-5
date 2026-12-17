import { readFile, readdir } from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { query } from '../../src/db';
import { cuentaF09, graphqlF09, loginGraphQLF09, claveF09, cookiesF09, hostF09, origenF09 } from '../fixtures/f09-http';

const retiradas = [
  ['get', '/csrf-token'], ['get', '/_diagnostico'],
  ['post', '/auth/login'], ['post', '/auth/logout'], ['get', '/auth/yo'],
  ['get', '/productos'], ['get', '/productos/variedades'], ['get', '/productos/1'],
  ['get', '/pedidos'], ['post', '/pedidos'], ['get', '/pedidos/1'], ['patch', '/pedidos/1/estado'],
  ['get', '/reportes/facturacion'], ['get', '/reportes/cantidad-vendida'], ['get', '/reportes/mas-vendido'],
  ['get', '/reportes/ticket-promedio'], ['get', '/reportes/ventas-por-variedad?variedad=Colombia'],
  ['get', '/comentarios'], ['post', '/comentarios'], ['delete', '/comentarios/1'],
  ['get', '/admin/usuarios'], ['put', '/admin/usuarios/1'],
  ['post', '/admin/productos'], ['put', '/admin/productos/1'], ['delete', '/admin/productos/1'],
  ['post', '/admin/cambiar-contrasena'], ['post', '/admin/probar-conexion'], ['post', '/admin/subir-archivo'],
] as const;
const imagen = {
  nombre: 'c08.png',
  contenidoBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jDQ0AAAAASUVORK5CYII=',
};
let instancia: Awaited<ReturnType<typeof crearAplicacion>>;
const cliente = () => request.agent(instancia.app);

beforeAll(async () => {
  instancia = await crearAplicacion();
  await cuentaF09('admin_c08', 'admin');
  await cuentaF09('cliente_c08', 'cliente');
});
afterAll(async () => { await instancia?.cerrar(); });

async function cookiesDe(usuario: string) {
  const respuesta = await graphqlF09(cliente(), loginGraphQLF09, { usuario, contrasena: claveF09 });
  expect(respuesta.body.errors).toBeUndefined();
  return cookiesF09(respuesta).map(cookie => cookie.split(';', 1)[0]).join('; ');
}

async function tokenDe(cookie: string) {
  const respuesta = await graphqlF09(cliente(), 'mutation PruebaF09 { csrfTokenImagenes }').set('Cookie', cookie);
  expect(respuesta.body.errors).toBeUndefined();
  return {
    token: String(respuesta.body.data.csrfTokenImagenes),
    cookie: [cookie, ...cookiesF09(respuesta).map(c => c.split(';', 1)[0])].join('; '),
  };
}

async function estadoPersistido() {
  const { rows } = await query(`SELECT
    (SELECT jsonb_agg(to_jsonb(u) ORDER BY id) FROM usuarios u) usuarios,
    (SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM pedidos p) pedidos,
    (SELECT jsonb_agg(to_jsonb(i) ORDER BY id) FROM pedido_items i) items,
    (SELECT jsonb_agg(to_jsonb(c) ORDER BY id) FROM comentarios c) comentarios,
    (SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM productos p) productos`);
  return { filas: rows, archivos: (await readdir(process.env.UPLOADS_DIR!)).sort() };
}

test.each(retiradas)('C08-CA-01 retira %s %s sin Cookies nuevas ni escrituras', async (metodo, ruta) => {
  const par = await tokenDe(await cookiesDe('admin_c08'));
  const { rows: [ids] } = await query<{ producto: number; pedido: number; resena: number; cuenta: number }>(`
    WITH p AS (INSERT INTO productos(nombre,tipo,precio_base) VALUES ($1,'pasteleria',2500) RETURNING id),
         o AS (INSERT INTO pedidos(estado,total) VALUES ('abierto',0) RETURNING id),
         c AS (INSERT INTO comentarios(autor,texto,calificacion) VALUES ('Fixture C08','Texto fixture',4) RETURNING id)
    SELECT p.id AS producto, o.id AS pedido, c.id AS resena,
           (SELECT id FROM usuarios WHERE username='cliente_c08') AS cuenta FROM p,o,c`,
  ['Fixture superficie ' + metodo + ' ' + ruta]);
  const destino = ruta.replace('/1', '/' + (
    ruta.startsWith('/pedidos') ? ids.pedido : ruta.startsWith('/comentarios') ? ids.resena
      : ruta.startsWith('/admin/usuarios') ? ids.cuenta : ids.producto
  ));
  const antes = await estadoPersistido();
  const cuerpo = ruta === '/admin/subir-archivo' ? imagen
    : ruta === '/comentarios' ? { autor: 'Autor fixture', texto: 'Reseña de fixture C08', calificacion: 4 }
      : ruta === '/auth/login' ? { username: 'cliente_c08', password: claveF09 }
        : ruta === '/pedidos' ? { mesa: '4', cliente: 'Fixture', items: [{ productoId: ids.producto, cantidad: 1 }] }
          : ruta.endsWith('/estado') ? { estado: 'preparando' }
            : ruta.startsWith('/admin/productos') ? {
              nombre: 'Producto retirado C08 ' + metodo, tipo: 'pasteleria', precio_base: 2500,
            } : {};
  for (const cookie of ['', await cookiesDe('cliente_c08'), par.cookie]) {
    const peticion = cliente()[metodo]('/api' + destino)
      .set('Host', hostF09).set('Origin', origenF09).set('Cookie', cookie);
    if (cookie === par.cookie) peticion.set('X-CSRF-Token', par.token);
    if (metodo !== 'get') peticion.send(cuerpo);
    const respuesta = await peticion;
    expect.soft(respuesta.status).toBe(404);
    expect.soft(respuesta.headers['set-cookie']).toBeUndefined();
  }
  expect.soft(JSON.stringify(await estadoPersistido()) === JSON.stringify(antes), 'cambió la BD o el directorio temporal').toBe(true);
});

test('C08-CA-01 conserva salud, estáticos, cabeceras y POST GraphQL', async () => {
  const respuesta = await cliente().get('/api/salud');
  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toMatchObject({ ok: true, servicio: 'cafeteria-origen', hora: expect.any(String) });
  for (const ruta of ['/', '/admin.html', '/barra.html']) {
    const vista = await cliente().get(ruta);
    expect(vista.status).toBe(200);
    expect(vista.headers['content-type']).toContain('text/html');
    expect(vista.headers['content-security-policy']).toEqual(expect.any(String));
  }
  expect((await cliente().get('/graphql')).status).toBe(405);
  expect((await graphqlF09(cliente(), 'query PruebaF09 { yo { id } }')).body).toEqual({ data: { yo: null } });
  const sdl = await readFile('src/graphql/schema.graphql', 'utf8');
  expect(sdl).not.toMatch(/_diagnostico|\bdiagnostico\s*[:(]/i);
});

test('C08-CA-01 conserva la imagen definitiva con token GraphQL y sandbox', async () => {
  const par = await tokenDe(await cookiesDe('admin_c08'));
  const salida = (cookie: string) => cliente().post('/api/admin/imagenes')
    .set('Host', hostF09).set('Origin', origenF09).set('Cookie', cookie);
  const antes = await readdir(process.env.UPLOADS_DIR!);
  expect((await salida(par.cookie).send(imagen)).status).toBe(403);
  expect(await readdir(process.env.UPLOADS_DIR!)).toEqual(antes);
  const subida = await salida(par.cookie).set('X-CSRF-Token', par.token).send(imagen);
  expect(subida.status).toBe(201);
  expect(subida.body).toMatchObject({ mensaje: expect.any(String), tipo: 'image/png',
    bytes: Buffer.from(imagen.contenidoBase64, 'base64').length, url: expect.stringMatching(/^\/uploads\/[\w-]+\.png$/) });
  const publicada = await cliente().get(subida.body.url);
  expect(publicada.status).toBe(200);
  expect(publicada.headers['content-type']).toContain('image/png');
  expect(publicada.headers['content-security-policy']).toContain('sandbox');
});
