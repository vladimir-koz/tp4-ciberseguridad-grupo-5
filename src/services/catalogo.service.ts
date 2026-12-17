import * as db from '../db';
import { calcularPrecio, precioEnCentavos } from '../catalogo';
import { enTransaccion } from '../db/transaccion';
import type { DatosProducto, Producto, ProductoConPrecio } from '../tipos';
import { pesosComoInt } from './importes-pedido';

/** Filtros del menú, tal como llegan en la query string. */
export interface FiltrosCatalogo {
  tipo?: string;
  variedad?: string;
  q?: string;
}

/** Datos que manda el panel de administración al crear o editar. */
export type DatosProductoEntrada = Partial<DatosProducto> & { activo?: boolean };

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/**
 * Servicio de catálogo.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * Los filtros del catálogo (tipo, variedad, búsqueda) se concatenan en el
 * texto SQL. Un valor con comillas rompe la consulta y permite modificar su
 * lógica: ampliar el conjunto de resultados, leer otras tablas mediante UNION
 * o incluso borrar datos.
 *
 * Corrección: consultas parametrizadas con $1, $2, ... y listas blancas
 * (validar que `tipo` sea uno de los valores conocidos antes de usarlo).
 * -----------------------------------------------------------------------------
 */

async function listarActivos(filtros: FiltrosCatalogo, pagina?: db.PaginaConsulta): Promise<Producto[]> {
  const { tipo, variedad, q } = filtros;

  const condiciones = ['activo = true'];
  const valores: unknown[] = [];

  if (tipo) {
    valores.push(tipo);
    condiciones.push(`tipo = $${valores.length}`);
  }

  if (variedad) {
    valores.push(variedad);
    condiciones.push(`variedad = $${valores.length}`);
  }

  if (q) {
    // El texto buscado viaja como valor; en el SQL sólo va el marcador
    // posicional, que se reutiliza para las dos columnas.
    valores.push(`%${q}%`);
    condiciones.push(`(nombre ILIKE $${valores.length} OR descripcion ILIKE $${valores.length})`);
  }

  const sql = `SELECT * FROM productos WHERE ${condiciones.join(' AND ')} ORDER BY tipo, variedad NULLS FIRST, id`;
  const { rows } = await db.query<Producto>(sql, valores, pagina);
  return rows;
}

function conPrecio(producto: Producto): ProductoConPrecio {
  return { ...producto, precio: calcularPrecio(producto) };
}

/** Lista productos REST con los filtros del menú, incluidos los comodines de búsqueda. */
export async function listar(filtros: FiltrosCatalogo = {}): Promise<ProductoConPrecio[]> {
  return (await listarActivos(filtros)).map(conPrecio);
}

/** Lista productos GraphQL con búsqueda literal y la página efectiva de S28. */
export async function listarParaGraphQL(
  filtros: FiltrosCatalogo,
  pagina: db.PaginaConsulta,
  precioMax?: number | null,
): Promise<ProductoConPrecio[]> {
  const filtrosLiterales = { ...filtros, q: filtros.q?.replace(/[\\%_]/g, '\\$&') };
  if (precioMax == null) return (await listarActivos(filtrosLiterales, pagina)).map(conPrecio);

  // precioMax es un Int de GraphQL en pesos. Su rango también cabe en centavos.
  const maximoCentavos = precioMax * 100;
  const { offset, limit } = pagina;
  const productos = await listarActivos(filtrosLiterales);
  return productos.filter((producto) => precioEnCentavos(producto) <= maximoCentavos)
    .slice(offset, offset + limit)
    .map(conPrecio);
}

/** Obtiene un producto por id. */
export async function obtener(id: Id): Promise<ProductoConPrecio | null> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [id]);
  if (!rows[0]) return null;
  return conPrecio(rows[0]);
}

/** F10 — Productos por ID en una consulta, incluidos los dados de baja (referencias históricas). */
export async function obtenerPorIds(ids: readonly number[]): Promise<ProductoConPrecio[]> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = ANY($1::integer[])', [ids]);
  return rows.map(conPrecio);
}

function datosDeProducto(datos: DatosProductoEntrada) {
  return [
    datos.nombre,
    datos.tipo,
    datos.variedad ?? null,
    datos.tamano ?? null,
    datos.gramos ?? null,
    datos.precio_base ?? 0,
    datos.precio_por_gramo ?? 0,
    datos.descripcion ?? null,
  ];
}

async function insertar(datos: DatosProductoEntrada): Promise<Producto> {
  const { rows: [producto] } = await db.query<Producto>(
    `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    datosDeProducto(datos),
  );
  return producto;
}

const ACTUALIZAR_PRODUCTO = `UPDATE productos
   SET nombre = $1, tipo = $2, variedad = $3, tamano = $4, gramos = $5,
       precio_base = $6, precio_por_gramo = $7, descripcion = $8, activo = $9
 WHERE id = $10
 RETURNING *`;

function normalizarRest(datos: DatosProductoEntrada): DatosProductoEntrada {
  return { ...datos, variedad: datos.variedad || null, tamano: datos.tamano || null, descripcion: datos.descripcion || '' };
}

/** Mantiene la normalización del formulario REST de TP4. */
export function crear(datos: DatosProductoEntrada): Promise<Producto> {
  return insertar(normalizarRest(datos));
}

export async function actualizar(id: Id, datos: DatosProductoEntrada): Promise<Producto | null> {
  const { rows: [producto] } = await db.query<Producto>(
    ACTUALIZAR_PRODUCTO,
    [...datosDeProducto(normalizarRest(datos)), datos.activo !== false, id],
  );
  return producto ?? null;
}

export async function listarAdministrados(activo: boolean | null, pagina: db.PaginaConsulta): Promise<Producto[]> {
  const { rows } = await db.query<Producto>(
    'SELECT * FROM productos WHERE ($1::boolean IS NULL OR activo = $1) ORDER BY id',
    [activo],
    pagina,
  );
  return rows;
}

type FactoresPrecio = Pick<DatosProducto, 'gramos' | 'precio_base' | 'precio_por_gramo'>;

export function precioAdministrado(datos: FactoresPrecio): number | null {
  try {
    return pesosComoInt(BigInt(precioEnCentavos(datos)));
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export class PrecioProductoNoRepresentable extends Error {}

function comprobarPrecio(datos: FactoresPrecio): void {
  if (precioAdministrado(datos) === null) throw new PrecioProductoNoRepresentable();
}

export function crearAdministrado(datos: DatosProducto): Promise<Producto> {
  comprobarPrecio(datos);
  return insertar(datos);
}

export function actualizarAdministrado(id: number, cambios: DatosProductoEntrada): Promise<Producto | null> {
  return enTransaccion(async (cliente) => {
    const { rows: [previo] } = await cliente.query<Producto>('SELECT * FROM productos WHERE id = $1 FOR UPDATE', [id]);
    if (!previo) return null;

    const nuevo = { ...previo, ...cambios };
    if (nuevo.gramos !== previo.gramos || nuevo.precio_base !== previo.precio_base
      || nuevo.precio_por_gramo !== previo.precio_por_gramo) comprobarPrecio(nuevo);

    const { rows: [actualizado] } = await cliente.query<Producto>(
      ACTUALIZAR_PRODUCTO,
      [...datosDeProducto(nuevo), nuevo.activo, id],
    );
    return actualizado;
  });
}

/** Elimina (desactiva) un producto. */
export async function eliminar(id: Id): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    'UPDATE productos SET activo = false WHERE id = $1 RETURNING *',
    [id]
  );
  return rows[0] || null;
}

/** Lista las variedades disponibles en el catálogo. */
export async function variedades({ soloActivos = false } = {}): Promise<string[]> {
  const { rows } = await db.query<{ variedad: string }>(
    `SELECT DISTINCT variedad FROM productos
     WHERE variedad IS NOT NULL AND (NOT $1::boolean OR activo = true)
     ORDER BY variedad`,
    [soloActivos],
  );
  return rows.map((r) => r.variedad);
}
