import { query } from '../db';
import type { ReferenciaMesaPedido } from '../tipos';

export async function referenciaDePedido(pedidoId: number): Promise<ReferenciaMesaPedido> {
  const { rows: [fila] } = await query<{
    id: number | null;
    numero: number | null;
    tiene_texto: boolean;
    retiro_confirmado: boolean;
  }>(
    `SELECT m.id, m.numero, p.mesa IS NOT NULL AS tiene_texto, p.retiro_confirmado
     FROM pedidos p LEFT JOIN mesas m ON m.id = p.mesa_id WHERE p.id = $1`,
    [pedidoId],
  );
  if (!fila) throw new Error('No se encuentra la cabecera del pedido.');
  if (fila.id !== null && fila.numero !== null) return { tipo: 'mesa', mesa: { id: fila.id, numero: fila.numero } };
  if (fila.retiro_confirmado) return { tipo: 'retiro' };
  return { tipo: fila.tiene_texto ? 'pendiente' : 'sin_dato' };
}
