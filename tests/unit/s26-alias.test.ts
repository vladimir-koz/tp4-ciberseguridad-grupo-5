import { getOperationAST, parse, type DocumentNode, type OperationDefinitionNode } from 'graphql';
import { expect, test } from 'vitest';
import * as seguridad from '../../src/graphql/seguridad';

type ContarAlias = (entrada: { documento: DocumentNode; operacion: OperationDefinitionNode }) => number;

const conFragments = `
  query Elegida($incluir: Boolean = false) {
    primero: yo { ...Identidad }
    segundo: yo { ...Identidad }
    ... on Query @include(if: $incluir) { tipo: __typename }
  }
  query Otra {
    ...SoloOtra
  }
  fragment Identidad on Usuario { etiqueta: usuario ... on Usuario { id } }
  fragment SoloOtra on Query {
    a: __typename b: __typename c: __typename
    d: __typename e: __typename f: __typename
  }
`;

test.each([
  { caso: 'ninguno en campos sin alias', query: 'query Elegida { yo { usuario } __typename }', esperado: 0 },
  { caso: 'cinco con fragment reutilizado, inline y directiva', query: conFragments, esperado: 5 },
  {
    caso: 'seis al incorporar otra selección anidada',
    query: conFragments.replace('etiqueta: usuario', 'etiqueta: usuario extra: nombre')
      .replace('segundo: yo { ...Identidad }', 'segundo: yo { etiqueta: usuario }'),
    esperado: 6,
  },
  { caso: 'seis al seleccionar la otra operación', query: conFragments, nombre: 'Otra', esperado: 6 },
])('S26-CA-01 cuenta $caso', ({ query, nombre = 'Elegida', esperado }) => {
  const documento = parse(query);
  const operacion = getOperationAST(documento, nombre);
  if (!operacion) throw new Error('La operación de fixture debe existir.');
  const contarAlias = (seguridad as { contarAlias?: ContarAlias }).contarAlias;
  expect(contarAlias, 'S26 requiere el contador de alias de la operación seleccionada.').toBeTypeOf('function');
  expect(contarAlias?.({ documento, operacion })).toBe(esperado);
});
