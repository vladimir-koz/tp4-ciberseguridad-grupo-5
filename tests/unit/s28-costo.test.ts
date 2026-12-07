import {
  buildSchema,
  getOperationAST,
  parse,
  type DocumentNode,
  type GraphQLSchema,
  type OperationDefinitionNode,
} from 'graphql';
import { describe, expect, test } from 'vitest';
import {
  casosDeCosto,
  colaDeLaBarra,
  COSTO_COLA_DE_LA_BARRA,
  COSTO_PEDIDOS_F10,
  pedidosConDetalleF10ConLimit,
  sdlControlado,
} from '../fixtures/s27-esquema';

type EntradaCosto = {
  esquema: GraphQLSchema;
  documento: DocumentNode;
  operacion: OperationDefinitionNode;
  variables?: Record<string, unknown>;
};
type ModuloS28 = {
  COSTO_MAXIMO: number;
  calcularCosto: (entrada: EntradaCosto) => number;
};

const esquema = buildSchema(sdlControlado);

async function cargarCalculo(): Promise<ModuloS28['calcularCosto'] | undefined> {
  const rutaSeguridad = '../../src/graphql/seguridad';
  const modulo = await import(rutaSeguridad) as Partial<ModuloS28>;
  expect(modulo.COSTO_MAXIMO, 'S28 debe exportar COSTO_MAXIMO').toBe(5000);
  expect(modulo.calcularCosto, 'S28 debe exportar calcularCosto').toBeTypeOf('function');
  return modulo.calcularCosto;
}

function entrada(texto: string, nombre?: string, variables?: Record<string, unknown>): EntradaCosto {
  const documento = parse(texto);
  const operacion = getOperationAST(documento, nombre);
  if (!operacion) throw new Error('El fixture debe tener la operación indicada');
  return { esquema, documento, operacion, variables };
}

describe('S28 — cálculo de costo', () => {
  test.each(casosDeCosto)(
    'S28-CA-01 pondera el costo por cardinalidad con alias, fragments, variables y valores por defecto ($caso)',
    async ({ documento, operacion, variables, costo }) => {
      const calcularCosto = await cargarCalculo();
      if (!calcularCosto) return;
      expect(calcularCosto(entrada(documento, operacion, variables))).toBe(costo);
    },
  );

  test.each([
    ['cola de la barra', colaDeLaBarra, COSTO_COLA_DE_LA_BARRA],
    ['pedidos con detalle de F10', pedidosConDetalleF10ConLimit, COSTO_PEDIDOS_F10],
  ])('S28-CA-03 mantiene la cola de la barra y la consulta de F10 dentro del presupuesto (%s)',
    async (_caso, documento, costoDocumentado) => {
      const calcularCosto = await cargarCalculo();
      if (!calcularCosto) return;
      const costo = calcularCosto(entrada(documento));
      expect(costo).toBe(costoDocumentado);
      expect(costo).toBeLessThanOrEqual(5000);
    });
});
