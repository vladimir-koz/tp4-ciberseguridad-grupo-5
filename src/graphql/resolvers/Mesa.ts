import { listarParaPersonal } from '../../services/pedidos.service';
import type { MesaPersistida } from '../../tipos';
import { soloPersonal } from '../autorizacion';
import { estadoAPersistido } from '../estado-pedido';
import type { MesaPedidosArgs, MesaResolvers } from '../generated/resolvers-types';
import { leerPaginacion } from '../validaciones/paginacion';

export const Mesa: MesaResolvers = {
  id: (mesa) => String(mesa.id),
  // S30: reservado al personal; el rol se controla antes de leer.
  pedidos: soloPersonal((mesa: MesaPersistida, args: MesaPedidosArgs) => listarParaPersonal({
    mesaId: mesa.id,
    ...(args.estado ? { estado: estadoAPersistido(args.estado) } : {}),
    ...leerPaginacion(args),
  })),
};
