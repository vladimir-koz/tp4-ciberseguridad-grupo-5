import type { ApolloServer } from '@apollo/server';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import * as comentarios from '../../src/services/comentarios.service';
import type { Comentario, Rol, UsuarioSesion } from '../../src/tipos';

await vi.hoisted(async () => {
  const { existsSync } = await import('node:fs');
  const { loadEnvFile } = await import('node:process');
  if (!process.env.TEST_DATABASE_URL && existsSync('.env.test')) loadEnvFile('.env.test');
});

const fecha = '2026-01-02T15:34:56.789Z';
const texto = '  Café <em>reseña</em> ☕  ';
const campos = 'id autor texto puntaje creadaEn';
const alta = `mutation Alta($texto: String!, $puntaje: Int!) { crearResena(texto: $texto, puntaje: $puntaje) { ${campos} } }`;
const baja = 'mutation Baja($id: ID!) { eliminarResena(id: $id) }';
const mensajeEntrada = 'La reseña debe tener un texto de 1 a 500 caracteres válido y un puntaje entero de 1 a 5.';
const mensajeDocumento = 'El documento GraphQL no es válido para el esquema.';

const existente: Comentario = { id: 91, autor: 'f07_historica', texto, calificacion: 4, creado_en: new Date(fecha) };
// La columna SQL admite NULL aunque el tipo de fila previo a F07 declara Date.
const historica = { id: 90, autor: null, texto: null, calificacion: null, creado_en: null } as unknown as Comentario;

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let servidor: ApolloServer<ContextoGraphQL>;

beforeAll(async () => {
  aplicacion = await crearAplicacion();
  servidor = aplicacion.apollo as ApolloServer<ContextoGraphQL>;
});

afterEach(() => vi.restoreAllMocks());
afterAll(async () => { await aplicacion?.cerrar(); });

function identidad(rol: Rol): UsuarioSesion {
  return { id: 10, username: 'f07_usuario', nombre: 'Nombre para mostrar', rol };
}

async function ejecutar(query: string, usuario: UsuarioSesion | null = null, variables?: Record<string, unknown>) {
  const contextValue: ContextoGraphQL = {
    req: {} as ContextoGraphQL['req'],
    res: {} as ContextoGraphQL['res'],
    usuario,
  };
  const { body, http } = await servidor.executeOperation({ query, variables }, { contextValue });
  if (body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
  return { ...body.singleResult, estado: http.status ?? 200 };
}

function errorUnico(respuesta: Awaited<ReturnType<typeof ejecutar>>, codigo: string, message: string, campo?: string) {
  expect(respuesta.errors).toHaveLength(1);
  expect(respuesta.errors?.[0]).toMatchObject({ message, extensions: { code: codigo } });
  if (campo) {
    expect(respuesta.estado).toBe(200);
    expect(respuesta.errors?.[0].path).toEqual([campo]);
    expect(respuesta.data).toBeNull();
  } else {
    expect(respuesta.estado).toBe(400);
    expect(respuesta.data).toBeUndefined();
  }
}

test('F07-CA-01 lista como anónimo y conserva fechas, nulos y texto original', async () => {
  vi.spyOn(comentarios, 'listar').mockResolvedValue([existente, historica]);
  const respuesta = await ejecutar(`query Resenas { resenas { ${campos} } }`);
  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({
    resenas: [
      { id: '91', autor: 'f07_historica', texto, puntaje: 4, creadaEn: fecha },
      { id: '90', autor: null, texto: null, puntaje: null, creadaEn: null },
    ],
  });
});

test('F07-CA-01 Resena expone solo los cinco campos públicos', async () => {
  const respuesta = await ejecutar('query Campos { __type(name: "Resena") { fields { name } } }');
  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({
    __type: { fields: expect.arrayContaining(campos.split(' ').map(name => ({ name }))) },
  });
  const tipo = respuesta.data?.__type as { fields: { name: string }[] };
  expect(tipo.fields).toHaveLength(5);
});

test.each(['admin', 'barista', 'mozo', 'cliente'] as const)('F07-CA-02 el rol %s publica con su username', async (rol) => {
  const usuario = identidad(rol);
  const crear = vi.spyOn(comentarios, 'crear').mockResolvedValue({ ...existente, autor: usuario.username });
  const respuesta = await ejecutar(alta, usuario, { texto, puntaje: 4 });
  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({ crearResena: { id: '91', autor: usuario.username, texto, puntaje: 4, creadaEn: fecha } });
  expect(crear).toHaveBeenCalledExactlyOnceWith({ autor: usuario.username, texto, calificacion: 4 });
});

test('F07-CA-02 la publicación sin sesión devuelve UNAUTHENTICATED sin escribir', async () => {
  const crear = vi.spyOn(comentarios, 'crear');
  const respuesta = await ejecutar(alta, null, { texto, puntaje: 4 });
  expect(crear).not.toHaveBeenCalled();
  errorUnico(respuesta, 'UNAUTHENTICATED', 'Necesitás iniciar sesión.', 'crearResena');
});

test('F07-CA-02 la creación rechaza el argumento autor sin llamar al servicio', async () => {
  const crear = vi.spyOn(comentarios, 'crear');
  const usuario = identidad('cliente');
  const respuesta = await ejecutar('mutation Firma { crearResena(texto: "café", puntaje: 3, autor: "otro") { id } }', usuario);
  expect(crear).not.toHaveBeenCalled();
  errorUnico(respuesta, 'GRAPHQL_VALIDATION_FAILED', mensajeDocumento);
  expect(respuesta.errors?.[0].locations).toEqual([{ line: 1, column: 57 }]);
});

test.each([
  { caso: 'texto blanco', texto: '  \t ', puntaje: 3 },
  { caso: 'texto largo', texto: '😀'.repeat(501), puntaje: 3 },
  { caso: 'puntaje 6', texto, puntaje: 6 },
])('F07-CA-03 el resolver rechaza $caso con mensaje público y sin escribir', async (entrada) => {
  const crear = vi.spyOn(comentarios, 'crear');
  const respuesta = await ejecutar(alta, identidad('cliente'), { texto: entrada.texto, puntaje: entrada.puntaje });
  expect(crear).not.toHaveBeenCalled();
  errorUnico(respuesta, 'BAD_USER_INPUT', mensajeEntrada, 'crearResena');
});

test('F07-CA-03 un Int incompatible en variables falla en coerción sin escribir', async () => {
  const crear = vi.spyOn(comentarios, 'crear');
  const respuesta = await ejecutar(alta, identidad('cliente'), { texto, puntaje: 'puntaje de prueba' });
  expect(crear).not.toHaveBeenCalled();
  errorUnico(respuesta, 'BAD_USER_INPUT', 'El dato indicado no es válido.');
});

test('F07-CA-03 un literal fraccionario se rechaza al validar el documento', async () => {
  const crear = vi.spyOn(comentarios, 'crear');
  const respuesta = await ejecutar('mutation Literal { crearResena(texto: "café", puntaje: 1.5) { id } }', identidad('cliente'));
  expect(crear).not.toHaveBeenCalled();
  errorUnico(respuesta, 'GRAPHQL_VALIDATION_FAILED', mensajeDocumento);
  expect(respuesta.errors?.[0].locations).toEqual([{ line: 1, column: 56 }]);
});

test.each([91, '91'])('F07-CA-04 ADMIN elimina el ID %j y recibe true', async (id) => {
  const eliminar = vi.spyOn(comentarios, 'eliminar').mockResolvedValue(existente);
  const respuesta = await ejecutar(baja, identidad('admin'), { id });
  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({ eliminarResena: true });
  expect(eliminar).toHaveBeenCalledExactlyOnceWith(91);
});

test.each(['0', '-1', '2147483648', 'abc', '01'])('F07-CA-04 el ID %j inválido se rechaza sin consultar', async (id) => {
  const eliminar = vi.spyOn(comentarios, 'eliminar');
  const respuesta = await ejecutar(baja, identidad('admin'), { id });
  expect(eliminar).not.toHaveBeenCalled();
  errorUnico(respuesta, 'BAD_USER_INPUT', 'El identificador de reseña no es válido.', 'eliminarResena');
});

test('F07-CA-04 un ID válido en el límite sin fila devuelve NOT_FOUND', async () => {
  const eliminar = vi.spyOn(comentarios, 'eliminar').mockResolvedValue(null);
  const respuesta = await ejecutar(baja, identidad('admin'), { id: '2147483647' });
  expect(eliminar).toHaveBeenCalledExactlyOnceWith(2147483647);
  errorUnico(respuesta, 'NOT_FOUND', 'Reseña no encontrada.', 'eliminarResena');
});

test.each([
  { rol: null, id: '91', codigo: 'UNAUTHENTICATED', mensaje: 'Necesitás iniciar sesión.' },
  { rol: 'barista', id: '91', codigo: 'FORBIDDEN', mensaje: 'No tenés permisos para esta operación.' },
  { rol: 'mozo', id: '92', codigo: 'FORBIDDEN', mensaje: 'No tenés permisos para esta operación.' },
  { rol: 'cliente', id: 'abc', codigo: 'FORBIDDEN', mensaje: 'No tenés permisos para esta operación.' },
] as const)('F07-CA-04 el rol $rol recibe $codigo antes de consultar o validar el ID $id', async ({ rol, id, codigo, mensaje }) => {
  const eliminar = vi.spyOn(comentarios, 'eliminar');
  const respuesta = await ejecutar(baja, rol ? identidad(rol) : null, { id });
  expect(eliminar).not.toHaveBeenCalled();
  errorUnico(respuesta, codigo, mensaje, 'eliminarResena');
});
