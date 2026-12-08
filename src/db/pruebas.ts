import type { PoolClient } from 'pg';

export const RESERVA_P04 = 256604;

export async function esDestinoP04(cliente: Pick<PoolClient, 'query'>): Promise<boolean> {
  const { rows } = await cliente.query<{ apto: boolean }>(`
    SELECT
      current_database() = 'origen_test'
      AND current_user = 'origen_test_app'
      AND session_user = current_user
      AND current_setting('server_version_num')::integer BETWEEN 160000 AND 169999
      AND NOT (rol.rolsuper OR rol.rolcreatedb OR rol.rolcreaterole
               OR rol.rolreplication OR rol.rolbypassrls)
      AND NOT has_database_privilege(current_database(), 'CREATE')
      AND NOT has_schema_privilege('public', 'CREATE')
      AND COALESCE(shobj_description(base.oid, 'pg_database') = 'cafeteria-origen:testing', false)
      AS apto
    FROM pg_catalog.pg_database base
    JOIN pg_catalog.pg_roles rol ON rol.rolname = current_user
    WHERE base.datname = current_database()
  `);
  return rows[0]?.apto === true;
}
