import { GRAPHQL_MAX_INT, GRAPHQL_MIN_INT } from 'graphql';
import { VARIEDADES_ADMIN } from '../../catalogo';
import type { Numerico } from '../../tipos';
import { exigirRol } from '../autorizacion';
import type { QueryResolvers } from '../generated/resolvers-types';
import { aProductoAdministrado } from '../producto-administrado';
import { aUsuario } from '../usuario';
import { leerIntervalo, leerVariedad } from '../validaciones/administracion';
import { leerPaginacion } from '../validaciones/paginacion';
import { aVariedad } from './Producto';

function decimal(valor: Numerico): string {
  const texto = String(valor);
  if (!/^-?\d+(?:\.\d+)?$/.test(texto)) throw new RangeError('El informe contiene un decimal no disponible.');
  return texto;
}

function enteroDeReporte(valor: Numerico): number {
  const coincidencia = String(valor).match(/^(-?\d+)(?:\.0+)?$/);
  if (!coincidencia) throw new RangeError('El agregado no es un entero.');
  const entero = BigInt(coincidencia[1]);
  if (entero < GRAPHQL_MIN_INT || entero > GRAPHQL_MAX_INT) throw new RangeError('El agregado excede GraphQL Int.');
  return Number(entero);
}

export const consultasAdmin = {
  async usuarios(_raiz, _argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const { listarPagina } = await import('../../services/usuarios.service');
    return (await listarPagina(leerPaginacion({}))).map(aUsuario);
  },
  async usuariosPaginados(_raiz, argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const pagina = leerPaginacion(argumentos);
    const { listarPagina } = await import('../../services/usuarios.service');
    return (await listarPagina(pagina)).map(aUsuario);
  },
  async productosAdmin(_raiz, argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const { activo = true } = argumentos;
    const pagina = leerPaginacion(argumentos);
    const catalogo = await import('../../services/catalogo.service');
    return (await catalogo.listarAdministrados(activo, pagina))
      .map(producto => aProductoAdministrado(producto, catalogo.precioAdministrado(producto)));
  },
  variedadesAdmin(_raiz, _argumentos, contexto) {
    exigirRol(contexto, 'admin');
    return VARIEDADES_ADMIN.map(aVariedad);
  },
  async facturacion(_raiz, _argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const reportes = await import('../../services/reportes.service');
    const { facturado, pedidos } = await reportes.facturacion();
    return { facturado: decimal(facturado), pedidos: decimal(pedidos) };
  },
  async cantidadVendidaPorTipo(_raiz, argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const pagina = leerPaginacion(argumentos);
    const { unidadesPorTipo } = await import('../../services/reportes.service');
    const filas = await unidadesPorTipo(pagina);
    return filas.map(({ tipo, unidades }) => ({ tipo, unidades: decimal(unidades) }));
  },
  async masVendido(_raiz, _argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const reportes = await import('../../services/reportes.service');
    const fila = await reportes.masVendido();
    return fila ? { ...fila, id: String(fila.id), unidades: decimal(fila.unidades) } : null;
  },
  async ticketPromedio(_raiz, _argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const reportes = await import('../../services/reportes.service');
    const { promedio } = await reportes.ticketPromedio();
    return { promedio: decimal(promedio) };
  },
  async ventasPorVariedad(_raiz, argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const variedad = leerVariedad(argumentos.variedad);
    const pagina = leerPaginacion(argumentos);
    const { ventasPorVariedad } = await import('../../services/reportes.service');
    const filas = await ventasPorVariedad(variedad, pagina);
    return filas.map(fila => ({ ...fila, unidades: decimal(fila.unidades), total: decimal(fila.total) }));
  },
  async reportePorOrigen(_raiz, argumentos, contexto) {
    exigirRol(contexto, 'admin');
    const { desde, hasta } = leerIntervalo(argumentos);
    if (desde && hasta && desde.microsegundos === hasta.microsegundos) return [];
    const reportes = await import('../../services/reportes.service');
    const filas = await reportes.reportePorOrigen(desde?.texto ?? null, hasta?.texto ?? null);
    return filas.map(({ origen, unidades, facturado }) => ({
      origen, unidades: enteroDeReporte(unidades), facturado: enteroDeReporte(facturado),
    }));
  },
} satisfies QueryResolvers;
