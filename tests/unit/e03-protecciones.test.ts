import type { ApolloServer } from '@apollo/server';
import { afterEach, expect, test, vi } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';

const { conectar, consulta } = vi.hoisted(() => ({ conectar: vi.fn(), consulta: vi.fn() }));
vi.mock('../../src/db', () => ({ pool: { connect: conectar }, query: consulta }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.resetAllMocks();
});

test.each([
  ['host ajeno', 'postgresql://origen_test_app:fixture@192.0.2.1:5432/origen_test'],
  ['base ajena', 'postgresql://origen_test_app:fixture@127.0.0.1:5432/origen'],
  ['otro rol', 'postgresql://fixture:fixture@127.0.0.1:5432/origen_test'],
  ['contraseña ausente', 'postgresql://origen_test_app@127.0.0.1:5432/origen_test'],
  ['puerto ausente', 'postgresql://origen_test_app:fixture@127.0.0.1/origen_test'],
])('E03-CA-02 la configuración P04 rechaza %s sin pedir conexión', async (_caso, url) => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('TEST_DATABASE_URL', url);
  await expect(import('../../src/config')).rejects.toThrow(/TEST_DATABASE_URL/);
  expect(conectar).not.toHaveBeenCalled();
});

const tokenValido = 'a'.repeat(64);
test.each([
  { campo: 'resetear', emitido: tokenValido, recibido: undefined, caso: 'sin cabecera' },
  { campo: 'sembrar', emitido: tokenValido, recibido: 'b'.repeat(64), caso: 'token incorrecto' },
  { campo: 'resetear', emitido: undefined, recibido: tokenValido, caso: 'sin token configurado' },
])('E03-CA-02 $campo rechaza $caso antes de obtener un cliente', async ({ campo, emitido, recibido }) => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('TEST_DATABASE_URL', 'postgresql://origen_test_app:fixture@127.0.0.1:1/origen_test');
  vi.stubEnv('E2E_FIXTURES_TOKEN', emitido);
  const { crearAplicacion } = await import('../../src/app');
  const aplicacion = await crearAplicacion();
  try {
    const apollo = aplicacion.apollo as ApolloServer<ContextoGraphQL>;
    const contexto = {
      req: { headers: recibido ? { 'x-e2e-fixtures-token': recibido } : {},
        get: (nombre: string) => nombre.toLowerCase() === 'x-e2e-fixtures-token' ? recibido : undefined },
      res: {},
      usuario: null,
    } as unknown as ContextoGraphQL;
    const { body, http } = await apollo.executeOperation({ query: `mutation Preparar { ${campo} }` }, { contextValue: contexto });
    expect(conectar).not.toHaveBeenCalled();
    expect(consulta).not.toHaveBeenCalled();
    if (body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
    expect(http.status ?? 200).toBe(200);
    expect(body.singleResult).toMatchObject({
      data: null,
      errors: [{ message: 'La preparación de datos de prueba no está autorizada.', extensions: { code: 'FORBIDDEN' } }],
    });
  } finally {
    await aplicacion.cerrar();
  }
});
