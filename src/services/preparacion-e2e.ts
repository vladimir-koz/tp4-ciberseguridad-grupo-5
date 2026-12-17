import bcrypt from 'bcryptjs';
import { GraphQLError } from 'graphql';
import type { PoolClient } from 'pg';
import { pool } from '../db';
import { esDestinoP04, RESERVA_P04 } from '../db/pruebas';
import { insertarCatalogo } from '../inicializar';
import { revocarSesionesDePrueba } from '../middleware/sesion';

export const tokenFixturesValido = (token: unknown): token is string =>
  typeof token === 'string' && /^[a-f0-9]{64}$/i.test(token);

const tablas = ['comentarios', 'pedido_items', 'pedidos', 'productos', 'usuarios'] as const;
const usuarios = [
  { usuario: 'e2e_cliente', clave: 'cliente-e03-solo-test', rol: 'cliente', nombre: 'Cliente E2E' },
  { usuario: 'e2e_barista', clave: 'barista-e03-solo-test', rol: 'barista', nombre: 'Barista E2E' },
];
const destinoInvalido = () => new GraphQLError('El destino de pruebas no está habilitado para esta operación.', {
  extensions: { code: 'FORBIDDEN' },
});

export async function verificarDestinoE03(cliente: PoolClient): Promise<void> {
  if (!(await esDestinoP04(cliente))) throw destinoInvalido();

  const { rows: [esquema] } = await cliente.query<{ apto: boolean }>(`
    SELECT (inet_server_addr() = '127.0.0.1'::inet
      AND NOT EXISTS (
        SELECT FROM unnest($1::text[]) AS tabla(nombre)
        CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) AS permiso(nombre)
        WHERE NOT COALESCE(has_table_privilege(to_regclass('public.' || tabla.nombre), permiso.nombre), false)
      )
      AND has_table_privilege(to_regclass('public.mesas'), 'SELECT')
      AND NOT has_table_privilege(to_regclass('public.mesas'), 'INSERT, UPDATE, DELETE, TRUNCATE')
      AND EXISTS (SELECT FROM pg_catalog.pg_constraint
                  WHERE conrelid = to_regclass('public.pedidos') AND conname = 'pedidos_estado_valido'
                    AND contype = 'c' AND convalidated)) AS apto
  `, [tablas]);
  if (esquema?.apto !== true) throw destinoInvalido();

  const { rows: [inventario] } = await cliente.query<{ apto: boolean }>(`
    SELECT (count(*) FILTER (WHERE id BETWEEN 101 AND 110 AND numero = id - 100 AND habilitada) = 10
      AND count(*) FILTER (WHERE id = 199 AND numero = 99 AND NOT habilitada) = 1) AS apto
    FROM public.mesas
  `);
  if (inventario?.apto !== true) throw destinoInvalido();
}

async function preparar(operacion: (cliente: PoolClient) => Promise<void>): Promise<boolean> {
  const cliente = await pool.connect();
  let descartarCliente = false;
  try {
    await cliente.query('BEGIN');
    await verificarDestinoE03(cliente);
    const { rows: [reserva] } = await cliente.query<{ tomada: boolean }>(
      'SELECT pg_try_advisory_xact_lock($1) AS tomada', [RESERVA_P04],
    );
    if (reserva?.tomada !== true) {
      throw new GraphQLError('La base de pruebas está reservada por otra operación.', {
        extensions: { code: 'TOO_MANY_REQUESTS' },
      });
    }
    await operacion(cliente);
    await cliente.query('COMMIT');
    revocarSesionesDePrueba();
    return true;
  } catch (error) {
    try {
      await cliente.query('ROLLBACK');
    } catch {
      descartarCliente = true;
    }
    throw error;
  } finally {
    cliente.release(descartarCliente);
  }
}

export function resetear(): Promise<boolean> {
  return preparar(async cliente => {
    await cliente.query('DELETE FROM public.comentarios');
    await cliente.query('DELETE FROM public.pedido_items');
    await cliente.query('DELETE FROM public.pedidos');
    await cliente.query('DELETE FROM public.productos');
    await cliente.query('DELETE FROM public.usuarios');
  });
}

export function sembrar(): Promise<boolean> {
  return preparar(async cliente => {
    const { rows: [estado] } = await cliente.query<{ vacio: boolean }>(`
      SELECT NOT (
        EXISTS (SELECT FROM public.comentarios)
        OR EXISTS (SELECT FROM public.pedido_items)
        OR EXISTS (SELECT FROM public.pedidos)
        OR EXISTS (SELECT FROM public.productos)
        OR EXISTS (SELECT FROM public.usuarios)
      ) AS vacio
    `);
    if (estado?.vacio !== true) {
      throw new GraphQLError('Ejecutá resetear antes de sembrar.', { extensions: { code: 'BAD_USER_INPUT' } });
    }

    for (const { usuario, clave, rol, nombre } of usuarios) {
      const hash = await bcrypt.hash(clave, 10);
      await cliente.query(
        'INSERT INTO public.usuarios (username, password, rol, nombre) VALUES ($1, $2, $3, $4)',
        [usuario, hash, rol, nombre],
      );
    }
    await insertarCatalogo((sql, parametros) => cliente.query(sql, parametros));
  });
}
