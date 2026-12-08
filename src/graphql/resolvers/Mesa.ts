import type { MesaPersistida } from '../../tipos';
import { soloPersonal } from '../autorizacion';
import { estadoAPersistido } from '../estado-pedido';
import type { ContextoGraphQL } from '../contexto';
import type { MesaPedidosArgs, MesaResolvers } from '../generated/resolvers-types';
import { loadersDe } from '../lecturas';
import { leerPaginacion } from '../validaciones/paginacion';

export const Mesa: MesaResolvers = {
  id: (mesa) => String(mesa.id),
  // S30: reservado al personal; el rol se controla antes de cargar (F10: el loader no decide permisos).
  pedidos: soloPersonal((mesa: MesaPersistida, args: MesaPedidosArgs, contexto: ContextoGraphQL) => loadersDe(contexto).pedidosPorMesa.load({
    mesaId: mesa.id,
    ...(args.estado ? { estado: estadoAPersistido(args.estado) } : {}),
    ...leerPaginacion(args),
  })),
};
