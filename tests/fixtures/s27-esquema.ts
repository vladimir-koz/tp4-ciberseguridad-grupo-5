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
  type Mesa { id: ID! numero: Int! pedidos: [Pedido!] }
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
    pedidos(estado: EstadoPedido): [Pedido!]!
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
