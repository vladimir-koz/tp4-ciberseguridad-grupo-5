import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

describe('Configuración aislada de PostgreSQL para pruebas', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DB_HOST', 'db');
    vi.stubEnv('DB_NAME', 'origen');
    vi.stubEnv('DB_USER', 'origen_app');
    vi.stubEnv('DB_PASSWORD', 'solo-fixture');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  test.each([
    undefined,
    'postgresql://origen_app:fixture@127.0.0.1:5432/origen',
    'postgresql://origen_test_app:fixture@db:5432/origen_test',
    'postgresql://origen_test_app:fixture@127.0.0.1:55432/origen_test?options=a',
  ])('rechaza una URL ausente o fuera del destino reservado', async (url) => {
    vi.stubEnv('TEST_DATABASE_URL', url);
    await expect(import('../../src/config')).rejects.toThrow('TEST_DATABASE_URL');
  });

  test('usa solo la conexión dedicada aunque existan variables de desarrollo', async () => {
    vi.stubEnv('TEST_DATABASE_URL', 'postgresql://origen_test_app:fixture%40local@127.0.0.1:55432/origen_test');
    const { default: config } = await import('../../src/config');
    expect(config.db).toEqual({
      host: '127.0.0.1',
      port: 55432,
      database: 'origen_test',
      user: 'origen_test_app',
      password: 'fixture@local',
    });
  });
});
