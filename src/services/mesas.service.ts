import { query, type PaginaConsulta } from '../db';
import type { MesaPersistida, ReferenciaMesaPedido } from '../tipos';

export async function listarHabilitadas(pagina: PaginaConsulta): Promise<MesaPersistida[]> {
  const { rows } = await query<MesaPersistida>(
    'SELECT id, numero FROM mesas WHERE habilitada ORDER BY numero, id',
    [],
    pagina,
  );
  return rows;
}

interface FilaReferencia {
  pedido_id: number;
  id: number | null;
  numero: number | null;
  tiene_texto: boolean;
  retiro_confirmado: boolean;
}

function aReferencia(fila: FilaReferencia): ReferenciaMesaPedido {
  if (fila.id !== null && fila.numero !== null) return { tipo: 'mesa', mesa: { id: fila.id, numero: fila.numero } };
  if (fila.retiro_confirmado) return { tipo: 'retiro' };
  return { tipo: fila.tiene_texto ? 'pendiente' : 'sin_dato' };
}

export async function referenciaDePedido(pedidoId: number): Promise<ReferenciaMesaPedido> {
  const { rows: [fila] } = await query<FilaReferencia>(
    `SELECT p.id AS pedido_id, m.id, m.numero, p.mesa IS NOT NULL AS tiene_texto, p.retiro_confirmado
       FROM pedidos p LEFT JOIN mesas m ON m.id = p.mesa_id WHERE p.id = $1`,
    [pedidoId],
  );
  if (!fila) throw new Error('No se encuentra la cabecera del pedido.');
  return aReferencia(fila);
}

/** F10 — Referencias de mesa de varios pedidos en una consulta; los inexistentes no aparecen. */
export async function referenciasDePedidos(
  pedidoIds: readonly number[],
): Promise<{ pedidoId: number; referencia: ReferenciaMesaPedido }[]> {
  const { rows } = await query<FilaReferencia>(
    `SELECT p.id AS pedido_id, m.id, m.numero, p.mesa IS NOT NULL AS tiene_texto, p.retiro_confirmado
       FROM pedidos p LEFT JOIN mesas m ON m.id = p.mesa_id WHERE p.id = ANY($1::integer[])`,
    [pedidoIds],
  );
  return rows.map((fila) => ({ pedidoId: fila.pedido_id, referencia: aReferencia(fila) }));
}
