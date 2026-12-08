import * as db from '../db';
import { calcularPrecio, precioEnCentavos } from '../catalogo';
import type { AltaPedidoValidada } from '../graphql/validaciones/pedidos';
import type {
  MesaPersistida, Pedido, PedidoCabecera, PedidoConItems, PedidoItem, PedidoItemPersistido, PedidoProyectable,
  Producto, ReferenciaMesaPedido,
} from '../tipos';
import { ErrorTransicionPedido, origenPermitido } from './estados-pedido';
import { pesosComoInt } from './importes-pedido';

/** Un renglón del pedido, tal como llega en el cuerpo de la petición. */
export interface ItemPedido {
  productoId: number;
  cantidad: number;
}

/** Pedido nuevo, tal como llega en el cuerpo de la petición. */
export interface NuevoPedido {
  mesa: string;
  cliente: string;
  items: ItemPedido[];
}

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

const MAX_ITEMS = 50;
const MAX_CANTIDAD = 100;
const MAX_ID = 2147483647;

export class ErrorValidacionPedido extends Error {}

/** F05 — Cabecera de un pedido para el seguimiento; los ítems y la mesa se leen por campo. */
export async function obtener(id: number): Promise<PedidoCabecera | null> {
  const { rows } = await db.query<PedidoCabecera>(
    'SELECT id, mesa_id, cliente, estado, total, creado_en FROM pedidos WHERE id = $1',
    [id],
  );
  return rows[0] ?? null;
}

/** F06 — Filtros de la cola del personal; `estado` en el vocabulario persistido. */
export interface FiltrosCola {
  mesaId?: number;
  estado?: string;
  limit: number;
  offset: number;
}

/** F06 — Pedidos que cumplen los filtros, por orden de llegada y con la página aplicada después de filtrar. */
export async function listarParaPersonal({ mesaId, estado, limit, offset }: FiltrosCola): Promise<PedidoCabecera[]> {
  const { rows } = await db.query<PedidoCabecera>(
    `SELECT id, mesa_id, cliente, estado, total, creado_en
       FROM pedidos
      WHERE ($1::integer IS NULL OR mesa_id = $1)
        AND ($2::text IS NULL OR estado = $2)
      ORDER BY id
      LIMIT $3 OFFSET $4`,
    [mesaId ?? null, estado ?? null, limit, offset],
  );
  return rows;
}

/**
 * F06 — Cambio de estado en una sola sentencia condicionada al único origen
 * permitido: entre cambios simultáneos solo prospera uno compatible.
 * Devuelve null si el pedido no existe y lanza ErrorTransicionPedido si la
 * transición no está permitida desde su estado actual.
 */
export async function cambiarEstadoAtomico(id: number, destino: string): Promise<PedidoCabecera | null> {
  const origen = origenPermitido(destino);
  if (origen) {
    const { rows } = await db.query<PedidoCabecera>(
      `UPDATE pedidos SET estado = $1
        WHERE id = $2 AND estado = $3
       RETURNING id, mesa_id, cliente, estado, total, creado_en`,
      [destino, id, origen],
    );
    if (rows[0]) return rows[0];
  }
  const { rows: existentes } = await db.query('SELECT 1 FROM pedidos WHERE id = $1', [id]);
  if (!existentes[0]) return null;
  throw new ErrorTransicionPedido();
}

/** F10 — Ítems de varios pedidos en una consulta, ordenados por pedido y por carga. */
export async function listarItemsDePedidos(pedidoIds: readonly number[]): Promise<PedidoItemPersistido[]> {
  const { rows } = await db.query<PedidoItemPersistido>(
    `SELECT id, pedido_id, producto_id, cantidad, precio_unitario
       FROM pedido_items WHERE pedido_id = ANY($1::integer[]) ORDER BY pedido_id, id`,
    [pedidoIds],
  );
  return rows;
}

/** F10 — Filtros comunes a todas las mesas de un lote; `estado` en el vocabulario persistido. */
export interface FiltrosPorMesa {
  estado?: string;
  limit: number;
  offset: number;
}

/**
 * F10 — Pedidos de varias mesas en una consulta. La función de ventana aplica a
 * cada mesa el mismo filtro, orden por llegada y página que listarParaPersonal.
 */
export async function listarPorMesas(mesaIds: readonly number[], { estado, limit, offset }: FiltrosPorMesa): Promise<PedidoCabecera[]> {
  const { rows } = await db.query<PedidoCabecera>(
    `SELECT id, mesa_id, cliente, estado, total, creado_en
       FROM (SELECT id, mesa_id, cliente, estado, total, creado_en,
                    ROW_NUMBER() OVER (PARTITION BY mesa_id ORDER BY id) AS n
               FROM pedidos
              WHERE mesa_id = ANY($1::integer[]) AND ($2::text IS NULL OR estado = $2)) AS ventana
      WHERE n > $3 AND n <= $3 + $4
      ORDER BY mesa_id, id`,
    [mesaIds, estado ?? null, offset, limit],
  );
  return rows;
}

export async function listarItems(pedidoId: Id): Promise<PedidoItemPersistido[]> {
  const { rows } = await db.query<PedidoItemPersistido>(
    `SELECT id, pedido_id, producto_id, cantidad, precio_unitario
       FROM pedido_items WHERE pedido_id = $1 ORDER BY id`,
    [pedidoId],
  );
  return rows;
}

const precioUnitarioMaximo = 9_999_999_999n;
const mensajeImporteInvalido = 'Los importes del pedido no se pueden representar en pesos enteros.';

function calcularImportes(items: AltaPedidoValidada['items'], productos: Map<number, Producto>) {
  let total = 0n;
  const venta = items.map(({ productoId, cantidad }) => {
    const producto = productos.get(productoId);
    if (!producto) throw new ErrorValidacionPedido('Uno de los productos del pedido no está disponible.');

    const centavos = BigInt(precioEnCentavos(producto));
    if (centavos < 0n || centavos > precioUnitarioMaximo) throw new RangeError('Precio unitario fuera del rango persistible.');
    const subtotal = centavos * BigInt(cantidad);
    pesosComoInt(subtotal);
    total += subtotal;
    const precioUnitario = `${centavos / 100n}.${String(centavos % 100n).padStart(2, '0')}`;
    return { producto, cantidad, precioUnitario, precio: Number(centavos) / 100 };
  });
  return { venta, total: pesosComoInt(total) };
}

/** Alta GraphQL sobre argumentos ya validados y una vista consistente de la venta. */
export async function crearPedido(entrada: AltaPedidoValidada): Promise<PedidoProyectable> {
  const conexion = await db.pool.connect();
  let descartarConexion = false;
  try {
    await conexion.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    let referenciaVenta: ReferenciaMesaPedido = { tipo: 'retiro' };
    if (entrada.mesaId != null) {
      const { rows: [mesa] } = await conexion.query<MesaPersistida>(
        'SELECT id, numero FROM mesas WHERE id = $1 AND habilitada', [entrada.mesaId],
      );
      if (!mesa) throw new ErrorValidacionPedido('La mesa indicada no está disponible.');
      referenciaVenta = { tipo: 'mesa', mesa };
    }

    const ids = [...new Set(entrada.items.map(({ productoId }) => productoId))];
    const { rows } = await conexion.query<Producto>(
      'SELECT * FROM productos WHERE id = ANY($1::integer[]) AND activo ORDER BY id FOR SHARE', [ids],
    );
    let importes: ReturnType<typeof calcularImportes>;
    try {
      importes = calcularImportes(entrada.items, new Map(rows.map(producto => [producto.id, producto])));
    } catch (error) {
      if (error instanceof RangeError) throw new ErrorValidacionPedido(mensajeImporteInvalido);
      throw error;
    }

    const mesa = referenciaVenta.tipo === 'mesa' ? referenciaVenta.mesa : null;
    const { rows: [cabecera] } = await conexion.query<PedidoCabecera>(
      `INSERT INTO pedidos (mesa, mesa_id, retiro_confirmado, cliente, estado, total)
       VALUES ($1, $2, $3, $4, 'abierto', $5)
       RETURNING id, mesa_id, cliente, estado, total, creado_en`,
      [mesa ? String(mesa.numero) : null, mesa?.id ?? null, mesa === null, entrada.cliente ?? null, importes.total],
    );
    const itemsVenta: PedidoItemPersistido[] = [];
    for (const { producto, cantidad, precioUnitario, precio } of importes.venta) {
      const { rows: [item] } = await conexion.query<PedidoItemPersistido>(
        `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)
         RETURNING id, pedido_id, producto_id, cantidad, precio_unitario`,
        [cabecera.id, producto.id, cantidad, precioUnitario],
      );
      itemsVenta.push({ ...item, productoVenta: { ...producto, precio } });
    }
    await conexion.query('COMMIT');
    return { ...cabecera, itemsVenta, referenciaVenta };
  } catch (error) {
    try {
      await conexion.query('ROLLBACK');
    } catch {
      descartarConexion = true;
    }
    throw error;
  } finally {
    conexion.release(descartarConexion);
  }
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function validarPedido(datos: unknown): asserts datos is NuevoPedido {
  if (!esObjeto(datos)) {
    throw new ErrorValidacionPedido('El pedido debe ser un objeto.');
  }
  if (typeof datos.mesa !== 'string' || datos.mesa.trim().length < 1 || datos.mesa.length > 10) {
    throw new ErrorValidacionPedido('La mesa debe ser un texto de 1 a 10 caracteres.');
  }
  if (typeof datos.cliente !== 'string' || datos.cliente.trim().length < 2 || datos.cliente.length > 40) {
    throw new ErrorValidacionPedido('El cliente debe ser un texto de 2 a 40 caracteres.');
  }
  if (!Array.isArray(datos.items) || datos.items.length < 1 || datos.items.length > MAX_ITEMS) {
    throw new ErrorValidacionPedido(`El pedido debe contener entre 1 y ${MAX_ITEMS} items.`);
  }
  for (const item of datos.items) {
    if (!esObjeto(item) || typeof item.productoId !== 'number' ||
        !Number.isInteger(item.productoId) || item.productoId < 1 || item.productoId > MAX_ID) {
      throw new ErrorValidacionPedido('Cada productoId debe ser un entero positivo válido.');
    }
    if (typeof item.cantidad !== 'number' || !Number.isInteger(item.cantidad) ||
        item.cantidad < 1 || item.cantidad > MAX_CANTIDAD) {
      throw new ErrorValidacionPedido(`La cantidad debe ser un entero entre 1 y ${MAX_CANTIDAD}.`);
    }
  }
}

/**
 * Crea un pedido a partir de una lista de items { productoId, cantidad }.
 * Total = suma de calcularPrecio(producto) x cantidad
 */
export async function crear(datos: unknown): Promise<PedidoConItems | null> {
  validarPedido(datos);
  const { mesa, cliente, items } = datos;
  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];

  for (const item of items) {
    const producto = await buscarProducto(item.productoId);
    if (!producto) {
      throw new ErrorValidacionPedido('Uno de los productos del pedido no existe.');
    }
    const precioUnitario = calcularPrecio(producto);
    if (!Number.isFinite(precioUnitario) || precioUnitario < 0 || precioUnitario > 99999999.99) {
      throw new ErrorValidacionPedido('Uno de los productos tiene un precio no válido para el pedido.');
    }
    filas.push({
      productoId: producto.id,
      cantidad: item.cantidad,
      precioUnitario,
    });
  }

  const total = filas.reduce(
    (acc, f) => acc + f.precioUnitario * f.cantidad,
    0
  );
  if (!Number.isFinite(total) || total > 9999999999.99) {
    throw new ErrorValidacionPedido('El total del pedido supera el importe admitido.');
  }

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total, mesa_id)
     VALUES ($1, $2, 'abierto', $3,
       (SELECT id FROM mesas WHERE numero::text = $1::text COLLATE "C" AND habilitada))
     RETURNING *`,
    [mesa, cliente, total]
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario]
    );
  }

  return obtenerConItems(pedido.id);
}

/** Busca un producto por id (helper interno). */
async function buscarProducto(productoId: number): Promise<Producto | null> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [productoId]);
  return rows[0] || null;
}

/** Lista pedidos (con filtro opcional por mesa). */
export async function listar(mesa?: unknown): Promise<Pedido[]> {
  if (mesa !== undefined && (typeof mesa !== 'string' || mesa.length > 10)) {
    throw new ErrorValidacionPedido('El filtro de mesa debe ser un texto de hasta 10 caracteres.');
  }
  let sql = 'SELECT * FROM pedidos';
  const valores: unknown[] = [];
  if (mesa) {
    sql += ' WHERE mesa = $1';
    valores.push(mesa);
  }
  sql += ' ORDER BY id DESC';

  const { rows } = await db.query<Pedido>(sql, valores);
  return rows;
}

/** Devuelve un pedido con sus items. */
export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const { rows: pedidos } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1`,
    [id]
  );

  return { ...pedido, items };
}

/** Cambia el estado de un pedido. */
export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estado, id]
  );
  return rows[0] || null;
}
