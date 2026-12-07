import { buildSchema, parse, specifiedRules, validate, type GraphQLError, type ValidationRule } from 'graphql';
import { describe, expect, test } from 'vitest';
import {
  colaDeLaBarra,
  dosOperacionesUnaExcedida,
  fragmentCiclico,
  fragmentsReutilizados,
  pedidosConDetalleF10,
  ramaConAliasExcedida,
  ramasDentroDelLimite,
  sdlControlado,
  seisNiveles,
  seisNivelesConFragments,
  seisNivelesConInline,
  sieteNiveles,
  sieteNivelesConFragments,
  sieteNivelesConInline,
  typenameEnNivelSiete,
} from '../fixtures/s27-esquema';

type ModuloS27 = {
  PROFUNDIDAD_MAXIMA: number;
  limiteDeProfundidad: (maximo: number) => ValidationRule;
};

const MENSAJE = 'La consulta supera la profundidad máxima permitida.';
const esquema = buildSchema(sdlControlado);

async function reglaDeProfundidad(): Promise<ValidationRule | undefined> {
  const rutaSeguridad = '../../src/graphql/seguridad';
  const modulo = await import(rutaSeguridad) as Partial<ModuloS27>;
  expect(modulo.PROFUNDIDAD_MAXIMA, 'S27 debe exportar PROFUNDIDAD_MAXIMA').toBe(6);
  expect(modulo.limiteDeProfundidad, 'S27 debe exportar limiteDeProfundidad').toBeTypeOf('function');
  if (!modulo.limiteDeProfundidad || modulo.PROFUNDIDAD_MAXIMA === undefined) return undefined;
  return modulo.limiteDeProfundidad(modulo.PROFUNDIDAD_MAXIMA);
}

function validarCon(regla: ValidationRule, documento: string): readonly GraphQLError[] {
  return validate(esquema, parse(documento), [...specifiedRules, regla]);
}

function erroresDeProfundidad(errores: readonly GraphQLError[]): GraphQLError[] {
  return errores.filter((error) => error.message === MENSAJE);
}

/**
 * El rechazo usa exactamente el mensaje fijo del diseño: al ser constante,
 * no puede repetir nombres de campos, alias ni el texto de la consulta.
 */
function afirmarRechazoSinEco(errores: readonly GraphQLError[], documento: string): void {
  expect(erroresDeProfundidad(errores), 'Debe haber un único error de profundidad').toHaveLength(1);
  for (const error of errores) {
    expect(documento.includes(error.message), 'El mensaje no repite el documento').toBe(false);
  }
}

describe('S27 — regla de profundidad', () => {
  test('S27-CA-01 acepta 6 niveles y rechaza 7 con selecciones directas', async () => {
    const regla = await reglaDeProfundidad();
    if (!regla) return;
    expect(validarCon(regla, seisNiveles)).toEqual([]);
    afirmarRechazoSinEco(validarCon(regla, sieteNiveles), sieteNiveles);
  });

  test.each([
    ['fragments nombrados', seisNivelesConFragments, sieteNivelesConFragments],
    ['fragments inline', seisNivelesConInline, sieteNivelesConInline],
  ])('S27-CA-02 aplica el borde 6/7 sobre los campos efectivos de fragments nombrados e inline (%s)',
    async (_caso, seis, siete) => {
      const regla = await reglaDeProfundidad();
      if (!regla) return;
      expect(validarCon(regla, seis)).toEqual([]);
      afirmarRechazoSinEco(validarCon(regla, siete), siete);
    });

  test('S27-CA-03 cuenta la rama más profunda sin que alias ni __typename alteren el límite y rechaza el documento con una operación excedida', async () => {
    const regla = await reglaDeProfundidad();
    if (!regla) return;
    expect(validarCon(regla, ramasDentroDelLimite), 'Ramas de hasta 6 niveles').toEqual([]);
    afirmarRechazoSinEco(validarCon(regla, ramaConAliasExcedida), ramaConAliasExcedida);
    expect(validarCon(regla, typenameEnNivelSiete), '__typename no suma niveles').toEqual([]);
    afirmarRechazoSinEco(validarCon(regla, dosOperacionesUnaExcedida), dosOperacionesUnaExcedida);
  });

  test('S27-CA-04 termina en tiempo acotado ante fragments cíclicos o reutilizados', async () => {
    const regla = await reglaDeProfundidad();
    if (!regla) return;

    let ciclicos: readonly GraphQLError[] = [];
    expect(() => { ciclicos = validarCon(regla, fragmentCiclico); }).not.toThrow();
    expect(ciclicos.length, 'El fragment cíclico se rechaza').toBeGreaterThan(0);

    // 24 eslabones: las reglas estándar validan en milisegundos; sin memoización
    // la regla recorrería 2^24 fragments.
    const reutilizados = fragmentsReutilizados(24);
    const inicio = performance.now();
    const errores = validarCon(regla, reutilizados);
    const duracion = performance.now() - inicio;
    expect(errores).toEqual([]);
    expect(duracion, 'La validación debe terminar en menos de 1 s').toBeLessThan(1000);
  });

  test.each([
    ['cola de la barra', colaDeLaBarra],
    ['pedidos con detalle de F10', pedidosConDetalleF10],
  ])('S27-CA-07 acepta las selecciones de la cola de la barra y de F10 (%s)', async (_caso, documento) => {
    const regla = await reglaDeProfundidad();
    if (!regla) return;
    expect(validarCon(regla, documento)).toEqual([]);
  });
});
