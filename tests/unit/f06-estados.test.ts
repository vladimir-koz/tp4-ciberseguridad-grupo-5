import { expect, test } from 'vitest';
import { estadoAPersistido, estadoDesdePersistido } from '../../src/graphql/estado-pedido';
import { EstadoPedido } from '../../src/graphql/generated/resolvers-types';

type ModuloEstados = { esTransicionValida: (actual: string, destino: string) => boolean };

// Orden del contrato; el enum generado por Codegen viene ordenado alfabéticamente.
const estados = [
  EstadoPedido.Pendiente, EstadoPedido.EnPreparacion, EstadoPedido.Listo, EstadoPedido.Entregado, EstadoPedido.Cancelado,
];
const validas = new Set([
  `${EstadoPedido.Pendiente}>${EstadoPedido.EnPreparacion}`,
  `${EstadoPedido.EnPreparacion}>${EstadoPedido.Listo}`,
  `${EstadoPedido.Listo}>${EstadoPedido.Entregado}`,
  `${EstadoPedido.Pendiente}>${EstadoPedido.Cancelado}`,
]);
const pares = estados.flatMap((actual) => estados.map((destino) => [actual, destino, validas.has(`${actual}>${destino}`)] as const));

test('F06-CA-02 la matriz cubre los cinco estados del contrato', () => {
  expect(estados).toHaveLength(5);
  expect(pares).toHaveLength(25);
  expect(pares.filter(([, , valida]) => valida)).toHaveLength(4);
});

test.each(pares)('F06-CA-02 admite solo las cuatro transiciones válidas entre los cinco estados (%s → %s)',
  async (actual, destino, valida) => {
    const rutaEstados = '../../src/services/estados-pedido';
    const modulo = await import(rutaEstados).catch(() => ({})) as Partial<ModuloEstados>;
    expect(modulo.esTransicionValida, 'F06 debe exportar esTransicionValida').toBeTypeOf('function');
    if (!modulo.esTransicionValida) return;
    // Las reglas trabajan en el vocabulario persistido del TP4.
    expect(modulo.esTransicionValida(estadoAPersistido(actual), estadoAPersistido(destino))).toBe(valida);
  });

test('F06-CA-06 traduce los estados conocidos y rechaza los desconocidos', () => {
  // El mapa es de F04 (F04-CA-13); F06 lo reutiliza y lo registra como regresión.
  const persistidos = ['abierto', 'preparando', 'listo', 'entregado', 'cancelado'];
  expect(persistidos.map(estadoDesdePersistido)).toEqual(estados);
  expect(estados.map(estadoAPersistido)).toEqual(persistidos);
  let error: unknown;
  try {
    estadoDesdePersistido('en_espera');
  } catch (capturado) {
    error = capturado;
  }
  expect(error).toBeInstanceOf(Error);
  expect(error).not.toHaveProperty('extensions');
});
