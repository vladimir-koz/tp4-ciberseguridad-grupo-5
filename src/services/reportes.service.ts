import { VARIEDADES_ADMIN } from '../catalogo';
import * as db from '../db';
import type { Numerico } from '../tipos';
import { ESTADOS_PERSISTIDOS } from './estados-pedido';

export interface Facturacion {
  facturado: Numerico;
  pedidos: Numerico;
}

export interface ProductoMasVendido {
  id: number;
  nombre: string;
  tipo: string;
  unidades: Numerico;
}

export interface VentaPorVariedad {
  variedad: string;
  nombre: string;
  unidades: Numerico;
  total: Numerico;
}

/** Facturación total: suma de los totales de todos los pedidos. */
export async function facturacion(): Promise<Facturacion> {
  const { rows } = await db.query<Facturacion>(
    'SELECT COALESCE(SUM(total), 0) AS facturado, COUNT(*) AS pedidos FROM pedidos'
  );
  return rows[0];
}

export async function unidadesPorTipo(pagina?: db.PaginaConsulta): Promise<{ tipo: string; unidades: Numerico }[]> {
  const { rows } = await db.query<{ tipo: string; unidades: Numerico }>(
    `SELECT pr.tipo, SUM(pi.cantidad::numeric) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.tipo
      ORDER BY unidades DESC, pr.tipo COLLATE "C"`,
    [],
    pagina,
  );
  return rows;
}

/** El contrato REST conserva el mapa con sus cantidades numéricas. */
export async function cantidadVendidaPorTipo(): Promise<Record<string, number>> {
  return Object.fromEntries((await unidadesPorTipo()).map(({ tipo, unidades }) => [tipo, Number(unidades)]));
}

/** Producto más vendido. */
export async function masVendido(): Promise<ProductoMasVendido | null> {
  const { rows } = await db.query<ProductoMasVendido>(
    `SELECT pr.id, pr.nombre, pr.tipo, SUM(pi.cantidad::numeric) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC, pr.id
      LIMIT 1`
  );
  return rows[0] || null;
}

/** Ventas por origen (variedad). */
export async function ventasPorVariedad(variedad: string, pagina?: db.PaginaConsulta): Promise<VentaPorVariedad[]> {
  const sql = `
    SELECT pr.variedad, pr.nombre, SUM(pi.cantidad::numeric) AS unidades,
           SUM(pi.cantidad * pi.precio_unitario) AS total
      FROM pedido_items pi
      JOIN productos pr ON pr.id = pi.producto_id
     WHERE pr.variedad = $1
     GROUP BY pr.variedad, pr.nombre
     ORDER BY pr.nombre COLLATE "C", MIN(pr.id)`;

  const { rows } = await db.query<VentaPorVariedad>(sql, [variedad], pagina);
  return rows;
}

/** Ticket promedio por pedido. */
export async function ticketPromedio(): Promise<{ promedio: Numerico }> {
  const { rows } = await db.query<{ promedio: Numerico }>(
    'SELECT COALESCE(AVG(total), 0) AS promedio FROM pedidos'
  );
  return rows[0];
}

const ESTADOS_FACTURADOS = ESTADOS_PERSISTIDOS.filter(estado => estado !== 'cancelado');

interface AgregadoOrigen {
  origen: string;
  unidades: Numerico;
  facturado: Numerico;
}

export async function reportePorOrigen(desde: string | null, hasta: string | null): Promise<AgregadoOrigen[]> {
  const condiciones = ['pr.variedad = ANY($1::text[])', 'p.estado = ANY($2::text[])'];
  const valores: unknown[] = [VARIEDADES_ADMIN, ESTADOS_FACTURADOS];
  if (desde !== null) {
    valores.push(desde);
    condiciones.push(`p.creado_en >= $${valores.length}::timestamptz`);
  }
  if (hasta !== null) {
    valores.push(hasta);
    condiciones.push(`p.creado_en < $${valores.length}::timestamptz`);
  }

  const { rows } = await db.query<AgregadoOrigen>(
    `SELECT pr.variedad AS origen, SUM(pi.cantidad::numeric) AS unidades,
            SUM(pi.cantidad * pi.precio_unitario) AS facturado
       FROM pedido_items pi
       JOIN pedidos p ON p.id = pi.pedido_id
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE ${condiciones.join(' AND ')}
      GROUP BY pr.variedad
      ORDER BY pr.variedad COLLATE "C"`,
    valores,
  );
  return rows;
}
