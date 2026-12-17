import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { query } from '../../src/db';

const host = 'origen.test';
const credencialesFixture = { usuario: 'cliente_c04', contrasena: ' clave de fixture C04 ' };
let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => {
  aplicacion = await crearAplicacion();
  await query('INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, $3, $4)', [
    credencialesFixture.usuario, await bcrypt.hash(credencialesFixture.contrasena, 4), 'cliente', 'Cliente C04',
  ]);
  await query('INSERT INTO comentarios (autor, texto, calificacion, creado_en) VALUES (NULL, NULL, NULL, NULL)');
});

afterAll(async () => { await aplicacion?.cerrar(); });

test('C04-CA-01 y CA-07 la página ofrece acceso por POST sin autor editable y bajo la CSP existente', async () => {
  const pagina = await request(aplicacion.app).get('/').set('Host', host).expect(200);
  expect.soft(pagina.headers['content-security-policy']).toMatch(/script-src 'self'/);
  expect.soft(pagina.text).toMatch(/<script\b[^>]*type="module"[^>]*src="\/js\/app\.js"/);
  expect.soft(pagina.text).not.toMatch(/<script\b[^>]*>\s*[^<\s]/);
  const acceso = pagina.text.match(/<form\b[^>]*id="form-acceso-sitio"[^>]*>/)?.[0];
  expect.soft(acceso ?? '').toMatch(/\bmethod="post"/i);
  expect.soft(pagina.text).toMatch(/<input\b[^>]*type="password"[^>]*id="acceso-contrasena"/);
  expect(pagina.text).not.toContain('id="resena-autor"');
});

test('C04-CA-01, CA-02, CA-03 y CA-06 F07 y F08 ejecutan el recorrido real con la misma cookie', async () => {
  const agente = request.agent(aplicacion.app);
  const gql = (operationName: string, documento: string, variables = {}) =>
    agente.post('/graphql').set('Host', host).set('Origin', 'http://' + host)
      .send({ operationName, query: documento, variables }).expect(200);

  const yo = () => gql('IdentidadSitio', 'query IdentidadSitio { yo { usuario nombre } }');
  const lista = () => gql('ResenasSitio',
    'query ResenasSitio($limit: Int!, $offset: Int!) { resenas(limit: $limit, offset: $offset) { id autor texto puntaje creadaEn } }',
    { limit: 20, offset: 0 },
  );
  const texto = '  Mi café <em>favorito</em> ☕  ';
  const publicar = () => gql('PublicarResenaSitio',
    'mutation PublicarResenaSitio($texto: String!, $puntaje: Int!) { crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn } }',
    { texto, puntaje: 4 },
  );

  expect((await yo()).body).toEqual({ data: { yo: null } });
  expect((await lista()).body).toEqual({ data: { resenas: [
    { id: expect.any(String), autor: null, texto: null, puntaje: null, creadaEn: null },
  ] } });
  const inicio = await gql('IniciarSesionSitio',
    'mutation IniciarSesionSitio($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { usuario nombre } }',
    credencialesFixture,
  );
  const usuario = { usuario: credencialesFixture.usuario, nombre: 'Cliente C04' };
  expect(inicio.body).toEqual({ data: { login: usuario } });
  expect((await yo()).body).toEqual({ data: { yo: usuario } });

  const publicada = await publicar();
  expect(publicada.body).toEqual({ data: { crearResena: {
    id: expect.any(String), autor: credencialesFixture.usuario, texto, puntaje: 4, creadaEn: expect.stringMatching(/Z$/),
  } } });
  expect((await lista()).body.data.resenas[0]).toEqual(publicada.body.data.crearResena);

  expect((await gql('CerrarSesionSitio', 'mutation CerrarSesionSitio { logout }')).body).toEqual({ data: { logout: true } });
  expect((await yo()).body).toEqual({ data: { yo: null } });
  expect((await publicar()).body).toMatchObject({ data: null, errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] });
  expect((await lista()).body.data.resenas).toHaveLength(2);
});
