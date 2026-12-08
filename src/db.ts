import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import config from './config';

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  console.error('[db] error inesperado en el pool:', err.message);
});

export interface PaginaConsulta {
  limit: number;
  offset: number;
}

/**
 * Ejecuta una consulta y devuelve el resultado de `pg`.
 * @param text   Consulta SQL (preferiblemente parametrizada: $1, $2, ...)
 * @param params Valores de los parámetros
 * @param pagina Página ya validada para una consulta SELECT con orden estable
 *
 * El tipo `T` describe la forma de cada fila: `db.query<Producto>(...)`.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  pagina?: PaginaConsulta,
): Promise<QueryResult<T>> {
  if (!pagina) return pool.query<T>(text, params);

  const sql = `${text} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  return pool.query<T>(sql, [...params, pagina.limit, pagina.offset]);
}
