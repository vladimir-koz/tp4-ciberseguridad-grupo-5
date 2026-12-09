import { GraphQLError } from 'graphql';
import { z } from 'zod';
import type { DatosProducto } from '../../tipos';
import { VARIEDADES_ADMIN } from '../../catalogo';
import type { DatosProductoEntrada } from '../../services/catalogo.service';
import { TipoProducto } from '../generated/resolvers-types';
import { tiposDeBase } from '../resolvers/Producto';

export function validar<T extends z.ZodType>(esquema: T, valor: unknown, mensaje: string): z.output<T> {
  const resultado = esquema.safeParse(valor);
  if (!resultado.success) throw new GraphQLError(mensaje, { extensions: { code: 'BAD_USER_INPUT' } });
  return resultado.data;
}

const caracteresNoPersistibles = /[\u0000\uD800-\uDFFF]/u;

const perfil = z.strictObject({
  usuario: z.string().regex(/^[A-Za-z0-9._-]{3,30}$/).optional(),
  nombre: z.string().trim().min(2).max(60)
    .refine(valor => !caracteresNoPersistibles.test(valor)).optional(),
}).refine(({ usuario, nombre }) => usuario !== undefined || nombre !== undefined);

export function leerPerfil(input: unknown) {
  const { usuario, nombre } = validar(perfil, input, 'El nombre o el usuario indicado no es válido.');
  return { username: usuario, nombre };
}

const variedad = z.enum(VARIEDADES_ADMIN);

export function leerVariedad(valor: string) {
  return validar(variedad, valor, 'La variedad indicada no es válida.');
}

const coeficiente = z.string().regex(/^0*\d{1,8}(?:\.\d{1,2})?$/).transform((valor) => {
  const [pesos, centavos = ''] = valor.split('.');
  return pesos.replace(/^0+(?=\d)/, '') + '.' + centavos.padEnd(2, '0');
});

const producto = z.strictObject({
  nombre: z.string().trim().min(1).max(120).refine(valor => !caracteresNoPersistibles.test(valor)),
  tipo: z.enum(TipoProducto).transform(tipo => tiposDeBase[tipo]),
  variedad: variedad.nullish(),
  tamanio: z.enum(['Pocillo', 'Mediano', 'Taza grande']).nullish(),
  gramosCafe: z.number().int().min(0).max(2_147_483_647).nullish(),
  precioBase: coeficiente,
  precioPorGramo: coeficiente,
  descripcion: z.string().max(500).refine(valor => !caracteresNoPersistibles.test(valor)).nullish(),
});
const edicionProducto = producto.partial();
const MENSAJE_PRODUCTO = 'Los datos del producto no son válidos.';

export function leerAltaProducto(input: unknown): DatosProducto {
  const datos = validar(producto, input, MENSAJE_PRODUCTO);
  return {
    nombre: datos.nombre,
    tipo: datos.tipo,
    variedad: datos.variedad ?? null,
    tamano: datos.tamanio ?? null,
    gramos: datos.gramosCafe ?? null,
    precio_base: datos.precioBase,
    precio_por_gramo: datos.precioPorGramo,
    descripcion: datos.descripcion ?? null,
  };
}

export function leerEdicionProducto(input: unknown, activo: boolean | null | undefined): DatosProductoEntrada {
  const datos = validar(edicionProducto, input, MENSAJE_PRODUCTO);
  const cambios: DatosProductoEntrada = {
    nombre: datos.nombre,
    tipo: datos.tipo,
    variedad: datos.variedad,
    tamano: datos.tamanio,
    gramos: datos.gramosCafe,
    precio_base: datos.precioBase,
    precio_por_gramo: datos.precioPorGramo,
    descripcion: datos.descripcion,
    activo: activo ?? undefined,
  };
  const efectivos = Object.entries(cambios).filter(([, valor]) => valor !== undefined);
  if (!efectivos.length) throw new GraphQLError('No hay cambios para aplicar.', { extensions: { code: 'BAD_USER_INPUT' } });
  return Object.fromEntries(efectivos);
}

const formatoInstante = /^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.(\d{1,6}))?(?:Z|[+-]\d{2}:\d{2})$/;
const instante = z.iso.datetime({ offset: true }).transform((texto, contexto) => {
  const partes = texto.match(formatoInstante);
  const milisegundos = Date.parse(texto.replace(/\.\d+/, ''));
  if (!partes || !Number.isFinite(milisegundos)) {
    contexto.addIssue({ code: 'custom', message: 'Instante inválido.' });
    return z.NEVER;
  }
  const microsegundos = BigInt(milisegundos) * 1_000n + BigInt((partes[1] ?? '').padEnd(6, '0'));
  return { texto, microsegundos };
});

const intervalo = z.object({ desde: instante.nullish(), hasta: instante.nullish() })
  .refine(({ desde, hasta }) => !desde || !hasta || desde.microsegundos <= hasta.microsegundos);

export function leerIntervalo(datos: { desde?: string | null; hasta?: string | null }) {
  return validar(intervalo, datos, 'El intervalo de fechas no es válido.');
}
