import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';
import type { Pool, PoolClient } from 'pg';
import { afterAll, beforeAll } from 'vitest';
import { esDestinoP04, RESERVA_P04 } from '../src/db/pruebas';

if (!process.env.TEST_DATABASE_URL && existsSync('.env.test')) {
  loadEnvFile('.env.test');
}

const uploadsDePrueba = mkdtempSync(join(tmpdir(), 'origen-uploads-test-'));
process.env.NODE_ENV = 'test';
process.env.UPLOADS_DIR = uploadsDePrueba;

let pool: Pool | undefined;
let conexion: PoolClient | undefined;
let fixtureReservado = false;

async function limpiarFixtures(cliente: PoolClient): Promise<void> {
  await cliente.query('BEGIN');
  try {
    await cliente.query('DELETE FROM comentarios');
    await cliente.query('DELETE FROM pedidos');
    await cliente.query('DELETE FROM productos');
    await cliente.query('DELETE FROM usuarios');
    await cliente.query('COMMIT');
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  }
}

beforeAll(async () => {
  ({ pool } = await import('../src/db'));
  conexion = await pool.connect();

  if (!(await esDestinoP04(conexion))) {
    throw new Error('La conexión no corresponde a la base PostgreSQL 16 dedicada a pruebas. Revisá la preparación del README.');
  }

  // La reserva pertenece a esta conexión y también serializa dos procesos de Vitest.
  await conexion.query('SELECT pg_advisory_lock($1)', [RESERVA_P04]);
  fixtureReservado = true;
  await limpiarFixtures(conexion);
});

afterAll(async () => {
  try {
    if (fixtureReservado && conexion) {
      await limpiarFixtures(conexion);
    }
  } finally {
    conexion?.release(true);
    try {
      await pool?.end();
    } finally {
      rmSync(uploadsDePrueba, { recursive: true, force: true });
    }
  }
});
