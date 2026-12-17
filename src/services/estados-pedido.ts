/**
 * F06 — Reglas de transición de estado de un pedido, en el vocabulario
 * persistido del TP4. La traducción al enum de GraphQL vive en
 * src/graphql/estado-pedido.ts (F04).
 */
export const ESTADOS_PERSISTIDOS = ['abierto', 'preparando', 'listo', 'entregado', 'cancelado'] as const;

export type EstadoPersistido = typeof ESTADOS_PERSISTIDOS[number];

// Cada destino válido tiene un único origen permitido; `abierto` no tiene.
const origenes = new Map<string, EstadoPersistido>([
  ['preparando', 'abierto'],
  ['listo', 'preparando'],
  ['entregado', 'listo'],
  ['cancelado', 'abierto'],
]);

export function origenPermitido(destino: string): EstadoPersistido | null {
  return origenes.get(destino) ?? null;
}

export function esTransicionValida(actual: string, destino: string): boolean {
  const origen = origenPermitido(destino);
  return origen !== null && origen === actual;
}

export class ErrorTransicionPedido extends Error {
  constructor(mensaje = 'La transición de estado no es válida.') {
    super(mensaje);
    this.name = 'ErrorTransicionPedido';
  }
}
