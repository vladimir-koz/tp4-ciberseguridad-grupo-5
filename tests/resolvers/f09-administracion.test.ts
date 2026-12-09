import type { ApolloServer } from '@apollo/server';
import type { Request, Response } from 'express';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import type { UsuarioSesion } from '../../src/tipos';

const { ejecutar, leerDb } = vi.hoisted(() => ({ ejecutar: vi.fn(), leerDb: vi.fn() }));
vi.mock('child_process', () => ({ execFile: ejecutar }));
vi.mock('../../src/db', () => ({ query: leerDb }));
vi.mock('../../src/config', () => ({
  default: { nodeEnv: 'test', uploadsDir: '/tmp', sessionSecret: 'fixture sin acceso a servicios externos' },
}));

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
const admin: UsuarioSesion = { id: 41, username: 'admin_f09', rol: 'admin', nombre: null };
const cuentas = [
  { id: 41, username: 'admin_f09', rol: 'admin', nombre: null },
  { id: 45, username: 'barista_f09', rol: 'barista', nombre: 'Barista' },
  { id: 47, username: 'mozo_f09', rol: 'mozo', nombre: null },
  { id: 58, username: 'cliente_f09', rol: 'cliente', nombre: 'Cliente' },
];

beforeAll(async () => { aplicacion = await crearAplicacion(); });
afterAll(async () => { await aplicacion?.cerrar(); });
beforeEach(() => {
  ejecutar.mockReset();
  leerDb.mockReset();
  leerDb.mockResolvedValue({ rows: [] });
});

async function operar(query: string, variables: Record<string, unknown> = {}, usuario: UsuarioSesion | null = admin) {
  const apollo = aplicacion.apollo as ApolloServer<ContextoGraphQL>;
  const respuesta = await apollo.executeOperation({ query, variables, operationName: 'PruebaF09' }, {
    contextValue: { usuario, req: {} as Request, res: {} as Response },
  });
  expect(respuesta.body.kind).toBe('single');
  if (respuesta.body.kind !== 'single') throw new Error('La operación devolvió un cuerpo incremental.');
  return respuesta.body.singleResult;
}

test('F09-CA-01 mantiene usuarios sin argumentos y el tipo público Usuario sin datos sensibles', async () => {
  const res = await operar(`query PruebaF09 {
    __type(name: "Usuario") { fields { name } }
    __schema { queryType { fields { name args { name } } } }
  }`);
  expect(res.errors).toBeUndefined();
  expect(res.data?.__type).toEqual({
    fields: ['id', 'usuario', 'rol', 'nombre'].map(name => ({ name })),
  });
  expect(res.data?.__schema).toMatchObject({
    queryType: { fields: expect.arrayContaining([{ name: 'usuarios', args: [] }]) },
  });
});

test('F09-CA-01 lista los cuatro roles y nulos de nombre mediante la proyección de F08', async () => {
  leerDb.mockResolvedValue({ rows: cuentas.map(usuario => ({ ...usuario, password: 'secreto de fixture' })) });
  const res = await operar('query PruebaF09 { usuarios { id usuario rol nombre } }');
  expect(res.errors).toBeUndefined();
  expect(res.data?.usuarios).toEqual(cuentas.map(({ id, username, rol, nombre }) => ({
    id: String(id), usuario: username, rol: rol.toUpperCase(), nombre,
  })));
  expect(JSON.stringify(res)).not.toContain('secreto de fixture');
  expect(leerDb).toHaveBeenCalled();
  for (const [sql] of leerDb.mock.calls) {
    expect(sql).not.toMatch(/SELECT\s+\*|\bpassword\b/i);
  }
});

const operacionesAdmin = [
  'query PruebaF09 { lista: usuarios { ...Cuenta } } fragment Cuenta on Usuario { id }',
  'query PruebaF09 { usuariosPaginados { id } }',
  'query PruebaF09 { productosAdmin { id } }',
  'query PruebaF09 { variedadesAdmin { nombre } }',
  'query PruebaF09 { facturacion { facturado } }',
  'query PruebaF09 { cantidadVendidaPorTipo { tipo } }',
  'query PruebaF09 { masVendido { id } }',
  'query PruebaF09 { ticketPromedio { promedio } }',
  'query PruebaF09 { ventasPorVariedad(variedad: "Brasil") { nombre } }',
  'query PruebaF09 { reportePorOrigen { origen } }',
  'mutation PruebaF09 { cambiarRol(usuarioId: "50", rol: MOZO) { id } }',
  'mutation PruebaF09 { actualizarUsuario(usuarioId: "50", input: {nombre: "Nuevo"}) { id } }',
  'mutation PruebaF09 { crearProducto(input: {nombre: "Fixture", tipo: PASTELERIA}) { id } }',
  'mutation PruebaF09 { actualizarProducto(productoId: "50", input: {nombre: "Fixture"}) { id } }',
  'mutation PruebaF09 { desactivarProducto(productoId: "50") { id } }',
  'mutation PruebaF09 { cambiarContrasenaPropia(nueva: "Clave de fixture") }',
  'mutation PruebaF09 { probarConexion(host: "localhost") }',
  'mutation PruebaF09 { csrfTokenImagenes }',
];

test.each(operacionesAdmin)('F09-CA-02 exige ADMIN frente a %s', async (query) => {
  for (const rol of [null, 'cliente', 'barista', 'mozo'] as const) {
    const res = await operar(query, {}, rol && { ...admin, rol });
    const code = rol ? 'FORBIDDEN' : 'UNAUTHENTICATED';
    expect.soft(res.errors?.map(error => error.extensions?.code), rol ?? 'anónimo').toEqual([code]);
  }
  expect(leerDb).not.toHaveBeenCalled();
  expect(ejecutar).not.toHaveBeenCalled();
});

const conexion = 'mutation PruebaF09($host: String!) { probarConexion(host: $host) }';

type InformeProceso = (error: Error | null, stdout: string, stderr: string) => void;

test.each([
  { entrada: ' DB ', destino: 'db', fallo: null, esperado: true },
  { entrada: 'LOCALHOST', destino: 'localhost', fallo: Object.assign(new Error('sin respuesta'), { code: 1 }), esperado: false },
  { entrada: '127.0.0.1', destino: '127.0.0.1', fallo: Object.assign(new Error('plazo vencido'), { killed: true }), esperado: false },
])('F09-CA-12 ejecuta solamente el destino permitido $destino y devuelve $esperado', async ({ entrada, destino, fallo, esperado }) => {
  ejecutar.mockImplementation((_programa, _args, _opciones, devolver: InformeProceso) =>
    devolver(fallo, 'salida privada de fixture', 'detalle privado de fixture'));
  const res = await operar(conexion, { host: entrada });
  expect(res.errors).toBeUndefined();
  expect(res.data).toEqual({ probarConexion: esperado });
  expect(ejecutar).toHaveBeenCalledExactlyOnceWith('ping', ['-c', '3', '-W', '2', destino], {
    shell: false, timeout: 10_000, maxBuffer: 65_536,
  }, expect.any(Function));
  expect(JSON.stringify(res)).not.toContain('privada de fixture');
});

test.each(['servidor-no-configurado.test', '', 'localhost.localdomain'])('F09-CA-12 rechaza un destino ajeno (%#) sin iniciar proceso', async (host) => {
  const res = await operar(conexion, { host });
  expect(res.errors?.map(error => error.extensions?.code)).toEqual(['BAD_USER_INPUT']);
  expect(ejecutar).not.toHaveBeenCalled();
  if (host) expect(JSON.stringify(res)).not.toContain(host);
});

test('F09-CA-12 oculta el detalle de un fallo interno del ejecutor', async () => {
  ejecutar.mockImplementation((_programa, _args, _opciones, devolver: InformeProceso) =>
    devolver(Object.assign(new Error('detalle interno de fixture'), { code: 'ENOENT' }), '', ''));
  const res = await operar(conexion, { host: 'localhost' });
  expect(res.data).toBeNull();
  expect(res.errors).toMatchObject([{ message: 'Ocurrió un error interno.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }]);
  expect(JSON.stringify(res)).not.toContain('detalle interno de fixture');
});

const reporteOrigen = `query PruebaF09($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}`;

test('F09-CA-08 enlaza los extremos del intervalo como parámetros', async () => {
  const desde = '2040-06-12T07:20:30.000001Z';
  const hasta = '2040-06-12T07:20:30.000002Z';
  const res = await operar(reporteOrigen, { desde, hasta });
  expect(res.errors).toBeUndefined();
  expect(res.data).toEqual({ reportePorOrigen: [] });
  expect(leerDb).toHaveBeenCalled();
  const sentencia = leerDb.mock.calls.find(([sql]) =>
    /creado_en\s*>=\s*\$\d+/i.test(sql) && /creado_en\s*<\s*\$\d+/i.test(sql));
  expect(sentencia).toBeDefined();
  const parametros: unknown[] = sentencia?.[1] ?? [];
  expect(parametros.some(parametro => String(parametro).includes('.000001'))).toBe(true);
  expect(parametros.some(parametro => String(parametro).includes('.000002'))).toBe(true);
  for (const [sql] of leerDb.mock.calls) {
    expect(sql).not.toContain(desde);
    expect(sql).not.toContain(hasta);
  }
});

test('F09-CA-08 rechaza una fecha imposible sin leer PostgreSQL', async () => {
  const desde = '2040-02-31T07:20:30Z';
  const res = await operar(reporteOrigen, { desde });
  expect(res.errors).toMatchObject([{ extensions: { code: 'BAD_USER_INPUT' } }]);
  expect(JSON.stringify(res)).not.toContain(desde);
  expect(leerDb).not.toHaveBeenCalled();
});

test('F09-CA-08 sin extremos conserva la elegibilidad de fechas históricas ausentes', async () => {
  leerDb.mockResolvedValue({ rows: [{ origen: 'Brasil', unidades: '1', facturado: '12.00' }] });
  const res = await operar(reporteOrigen, { desde: null, hasta: null });
  expect(res.errors).toBeUndefined();
  expect(res.data).toEqual({ reportePorOrigen: [{ origen: 'Brasil', unidades: 1, facturado: 12 }] });
  expect(leerDb).toHaveBeenCalled();
  for (const [sql] of leerDb.mock.calls) expect(sql).not.toMatch(/creado_en\s+IS\s+NOT\s+NULL/i);
});

test('F09-CA-09 publica el tipo literal ReporteOrigen del enunciado', async () => {
  const res = await operar(`query PruebaF09 {
    __type(name: "ReporteOrigen") { fields { name type { kind ofType { name } } } }
  }`);
  expect(res.errors).toBeUndefined();
  expect(res.data?.__type).toEqual({
    fields: [
      { name: 'origen', type: { kind: 'NON_NULL', ofType: { name: 'String' } } },
      { name: 'unidades', type: { kind: 'NON_NULL', ofType: { name: 'Int' } } },
      { name: 'facturado', type: { kind: 'NON_NULL', ofType: { name: 'Int' } } },
    ],
  });
});

test('F09-CA-14 parametriza la variedad admitida en el reporte complementario', async () => {
  const variedad = 'Etiopía';
  const res = await operar(`query PruebaF09($variedad: String!) {
    ventasPorVariedad(variedad: $variedad) { variedad nombre unidades total }
  }`, { variedad });
  expect(res.errors).toBeUndefined();
  expect(res.data).toEqual({ ventasPorVariedad: [] });
  expect(leerDb.mock.calls.some(([, parametros]) =>
    Array.isArray(parametros) && parametros.includes(variedad))).toBe(true);
  for (const [sql] of leerDb.mock.calls) expect(sql).not.toContain(variedad);
});

test('F09-CA-06 un importe fraccionario de alta se rechaza antes de persistir', async () => {
  const res = await operar(`mutation PruebaF09($input: ProductoAdministradoInput!) {
    crearProducto(input: $input) { id }
  }`, { input: { nombre: 'Fixture fraccionaria', tipo: 'PASTELERIA', precioBase: '0.07' } });
  expect(res.errors).toMatchObject([{ extensions: { code: 'BAD_USER_INPUT' } }]);
  expect(leerDb).not.toHaveBeenCalled();
});
