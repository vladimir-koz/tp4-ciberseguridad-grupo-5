import { EstadoPedido } from './generated/resolvers-types';

const pares = [
  ['abierto', EstadoPedido.Pendiente],
  ['preparando', EstadoPedido.EnPreparacion],
  ['listo', EstadoPedido.Listo],
  ['entregado', EstadoPedido.Entregado],
  ['cancelado', EstadoPedido.Cancelado],
] as const;

type EstadoPersistido = typeof pares[number][0];

const desdePersistido = new Map<string, EstadoPedido>(pares);
const aPersistido = new Map<EstadoPedido, EstadoPersistido>(pares.map(([persistido, estado]) => [estado, persistido]));

export function estadoDesdePersistido(estado: string): EstadoPedido {
  const resultado = desdePersistido.get(estado);
  if (!resultado) throw new Error('Estado persistido de pedido desconocido.');
  return resultado;
}

export function estadoAPersistido(estado: EstadoPedido): EstadoPersistido {
  const resultado = aPersistido.get(estado);
  if (!resultado) throw new Error('Estado GraphQL de pedido desconocido.');
  return resultado;
}
