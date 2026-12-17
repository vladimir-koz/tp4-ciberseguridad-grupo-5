/**
 * Esquema controlado de S27. Replica los tipos del contrato compartido (P05)
 * con la relación recursiva Pedido.mesa → Mesa.pedidos, que el SDL real
 * todavía no tiene. Las operaciones documentan su profundidad: el campo raíz
 * es el nivel 1 y cada subselección suma un nivel.
 */
export const sdlControlado = /* GraphQL */ `
  enum EstadoPedido { PENDIENTE EN_PREPARACION LISTO ENTREGADO CANCELADO }
  type Variedad { nombre: String! descripcion: String! }
  type Producto { id: ID! nombre: String! precio: Int! variedad: Variedad }
  type ItemPedido { producto: Producto! cantidad: Int! subtotal: Int! }
  type Mesa { id: ID! numero: Int! pedidos(estado: EstadoPedido, limit: Int, offset: Int): [Pedido!] }
  type Pedido {
    id: ID!
    mesa: Mesa
    estado: EstadoPedido!
    items: [ItemPedido!]!
    total: Int!
    creadoEn: String!
  }
  type Query {
    pedido(id: ID!): Pedido
    pedidos(estado: EstadoPedido, limit: Int, offset: Int): [Pedido!]!
  }
`;

/** S27-CA-01: pedido(1) mesa(2) pedidos(3) mesa(4) pedidos(5) id(6). */
export const seisNiveles = /* GraphQL */ `
  query SeisNiveles { pedido(id: "1") { mesa { pedidos { mesa { pedidos { id } } } } } }
`;

/** S27-CA-01: … pedidos(5) mesa(6) id(7). */
export const sieteNiveles = /* GraphQL */ `
  query SieteNiveles { pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }
`;

/** S27-CA-02: la selección de 6 niveles repartida en fragments nombrados anidados. */
export const seisNivelesConFragments = /* GraphQL */ `
  query SeisNivelesConFragments { pedido(id: "1") { ...NivelMesa } }
  fragment NivelMesa on Pedido { mesa { ...NivelPedidos } }
  fragment NivelPedidos on Mesa { pedidos { mesa { ...NivelFinal } } }
  fragment NivelFinal on Mesa { pedidos { id } }
`;

/** S27-CA-02: la selección de 7 niveles repartida en fragments nombrados anidados. */
export const sieteNivelesConFragments = /* GraphQL */ `
  query SieteNivelesConFragments { pedido(id: "1") { ...NivelMesa } }
  fragment NivelMesa on Pedido { mesa { ...NivelPedidos } }
  fragment NivelPedidos on Mesa { pedidos { mesa { ...NivelFinal } } }
  fragment NivelFinal on Mesa { pedidos { mesa { id } } }
`;

/** S27-CA-02: la selección de 6 niveles con fragments inline, con y sin condición de tipo. */
export const seisNivelesConInline = /* GraphQL */ `
  query SeisNivelesConInline {
    pedido(id: "1") { ... on Pedido { mesa { ... { pedidos { mesa { ... on Mesa { pedidos { id } } } } } } } }
  }
`;

/** S27-CA-02: la selección de 7 niveles con fragments inline. */
export const sieteNivelesConInline = /* GraphQL */ `
  query SieteNivelesConInline {
    pedido(id: "1") { ... on Pedido { mesa { ... { pedidos { mesa { ... on Mesa { pedidos { mesa { id } } } } } } } } }
  }
`;

/** S27-CA-03: varias ramas; la más profunda tiene 6 niveles. */
export const ramasDentroDelLimite = /* GraphQL */ `
  query RamasDentroDelLimite {
    pedido(id: "1") { id estado mesa { numero } items { producto { variedad { nombre } } } }
    otro: pedido(id: "2") { mesa { pedidos { mesa { pedidos { id } } } } }
  }
`;

/** S27-CA-03: la rama más profunda tiene 7 niveles y usa alias en cada campo. */
export const ramaConAliasExcedida = /* GraphQL */ `
  query RamaConAliasExcedida {
    pedido(id: "1") { id }
    a: pedido(id: "2") { b: mesa { c: pedidos { d: mesa { e: pedidos { f: mesa { g: id } } } } } }
  }
`;

/** S27-CA-03: el único campo del nivel 7 es __typename, que no suma. */
export const typenameEnNivelSiete = /* GraphQL */ `
  query TypenameEnNivelSiete {
    pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { __typename } } } } } }
  }
`;

/** S27-CA-03: dos operaciones; solo la segunda supera el límite. */
export const dosOperacionesUnaExcedida = /* GraphQL */ `
  query Corta { pedido(id: "1") { id } }
  query Larga { pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }
`;

/** S27-CA-04: un fragment que se incluye a sí mismo a través de la relación recursiva. */
export const fragmentCiclico = /* GraphQL */ `
  query FragmentCiclico { pedido(id: "1") { ...Ciclico } }
  fragment Ciclico on Pedido { mesa { pedidos { ...Ciclico } } }
`;

/**
 * S27-CA-04: cadena de fragments donde cada uno incluye dos veces al
 * siguiente en el mismo nivel. La profundidad efectiva es 3, pero un
 * recorrido sin memoización expande 2^eslabones fragments.
 */
export function fragmentsReutilizados(eslabones: number): string {
  const definiciones: string[] = [];
  for (let i = 0; i < eslabones; i += 1) {
    definiciones.push(`fragment F${i} on Pedido { id ...F${i + 1} ...F${i + 1} }`);
  }
  definiciones.push(`fragment F${eslabones} on Pedido { id mesa { numero } }`);
  return `query FragmentsReutilizados { pedido(id: "1") { ...F0 } }\n${definiciones.join('\n')}`;
}

/** S27-CA-07: cola de la barra (C07), dos estados en una operación. Profundidad 4. */
export const colaDeLaBarra = /* GraphQL */ `
  query ColaBarra {
    pendientes: pedidos(estado: PENDIENTE) {
      id estado creadoEn mesa { numero } items { cantidad producto { nombre } }
    }
    enPreparacion: pedidos(estado: EN_PREPARACION) {
      id estado creadoEn mesa { numero } items { cantidad producto { nombre } }
    }
  }
`;

/** S27-CA-07: lectura de pedidos con detalle de F10. Profundidad 5. */
export const pedidosConDetalleF10 = /* GraphQL */ `
  query PedidosConDetalle {
    pedidos {
      id estado total creadoEn
      mesa { numero }
      items { cantidad subtotal producto { nombre precio variedad { nombre } } }
    }
  }
`;

/** Datos estáticos para ejecutar la operación de 6 niveles en el servidor controlado. */
export function pedidoDeFixture(): Record<string, unknown> {
  const mesaHoja = { id: '1', numero: 4, pedidos: [{ id: '3' }] };
  const mesa = { id: '1', numero: 4, pedidos: [{ id: '2', mesa: mesaHoja }] };
  return { id: '1', estado: 'PENDIENTE', items: [], total: 0, creadoEn: '2026-12-06T00:00:00.000Z', mesa };
}

/*
 * S28 — Operaciones de costo y paginación sobre el mismo esquema controlado.
 * Fórmula: costo(campo) = 1 + m × Σ costo(hijos); m = limit efectivo en listas
 * paginadas, 20 en listas sin limit y 1 en campos que no son listas.
 */

/** S28-CA-01: casos de costo con su valor calculado a mano. */
export const casosDeCosto: ReadonlyArray<{
  caso: string;
  documento: string;
  operacion?: string;
  variables?: Record<string, unknown>;
  costo: number;
}> = [
  { caso: 'lista sin limit', documento: 'query SinLimit { pedidos { id } }', costo: 21 },
  { caso: 'limit literal', documento: 'query ConLimit { pedidos(limit: 5) { id total } }', costo: 11 },
  {
    caso: 'limit por variable con valor por defecto en la definición',
    documento: 'query PorVariable($n: Int = 7) { pedidos(limit: $n) { id } }',
    costo: 8,
  },
  {
    caso: 'limit por variable que reemplaza el valor por defecto',
    documento: 'query PorVariable($n: Int = 7) { pedidos(limit: $n) { id } }',
    variables: { n: 3 },
    costo: 4,
  },
  {
    caso: 'limit por variable sin valor por defecto ni valor enviado',
    documento: 'query SinDefault($n: Int) { pedidos(limit: $n) { id } }',
    costo: 21,
  },
  {
    caso: 'limit por variable sin valor por defecto con valor enviado',
    documento: 'query SinDefault($n: Int) { pedidos(limit: $n) { id } }',
    variables: { n: 10 },
    costo: 11,
  },
  {
    caso: 'dos alias de la misma lista',
    documento: 'query DosAlias { a: pedidos(limit: 5) { id } b: pedidos(limit: 5) { id } }',
    costo: 12,
  },
  {
    caso: 'la misma selección dentro de un fragment',
    documento: 'query ConFragment { pedidos(limit: 5) { ...Campos } } fragment Campos on Pedido { id total }',
    costo: 11,
  },
  {
    caso: 'lista anidada paginada dentro de campos que no son listas',
    documento: 'query Anidada { pedido(id: "1") { mesa { pedidos(limit: 10) { items { cantidad } } } } }',
    costo: 213,
  },
  { caso: '__typename no suma', documento: 'query ConTypename { pedidos(limit: 5) { __typename id } }', costo: 6 },
  {
    caso: 'solo cuenta la operación seleccionada (barata)',
    documento: 'query Barata { pedido(id: "1") { id } } query Cara { pedidos(limit: 50) { id total } }',
    operacion: 'Barata',
    costo: 2,
  },
  {
    caso: 'solo cuenta la operación seleccionada (cara)',
    documento: 'query Barata { pedido(id: "1") { id } } query Cara { pedidos(limit: 50) { id total } }',
    operacion: 'Cara',
    costo: 101,
  },
];

/** S28-CA-03: costo documentado de la cola de la barra (2 × 1.321). */
export const COSTO_COLA_DE_LA_BARRA = 2642;

/** S28-CA-03: lectura de 20 pedidos con detalle de F10 con limit explícito. */
export const pedidosConDetalleF10ConLimit = /* GraphQL */ `
  query PedidosConDetalle {
    pedidos(limit: 20) {
      id estado total creadoEn
      mesa { numero }
      items { cantidad subtotal producto { nombre precio variedad { nombre } } }
    }
  }
`;

/** S28-CA-03: costo documentado de la consulta de F10. */
export const COSTO_PEDIDOS_F10 = 2941;

/** S28-CA-02: profundidad 4, dos alias × (1 + 50 × 52) = 5.202 > 5.000. */
export const costoExcedido = /* GraphQL */ `
  query CostoExcedido {
    a: pedidos(limit: 50) { mesa { pedidos(limit: 50) { id } } }
    b: pedidos(limit: 50) { mesa { pedidos(limit: 50) { id } } }
  }
`;

/** S28-CA-02: la misma operación con limit 20 afuera: 2 × (1 + 20 × 52) = 2.082. */
export const costoDentroDelPresupuesto = /* GraphQL */ `
  query CostoDentroDelPresupuesto {
    a: pedidos(limit: 20) { mesa { pedidos(limit: 50) { id } } }
    b: pedidos(limit: 20) { mesa { pedidos(limit: 50) { id } } }
  }
`;

/** S28-CA-05: limit fuera de rango en una lista anidada; costo 54, dentro del presupuesto. */
export const limitAnidadoFueraDeRango = /* GraphQL */ `
  query LimitAnidadoFueraDeRango { pedido(id: "1") { mesa { pedidos(limit: 51) { id } } } }
`;

/** S28-CA-05: offset enviado por variable. */
export const offsetPorVariable = /* GraphQL */ `
  query OffsetPorVariable($desde: Int) { pedidos(offset: $desde) { id } }
`;
