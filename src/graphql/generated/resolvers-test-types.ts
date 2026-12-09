import type { GraphQLResolveInfo } from 'graphql';
import type { ProductoConPrecio, PedidoProyectable, PedidoItemPersistido, MesaPersistida, Comentario } from '../../tipos';
import type { ContextoGraphQL } from '../contexto';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type ActualizarProductoInput = {
  descripcion?: InputMaybe<Scalars['String']['input']>;
  gramosCafe?: InputMaybe<Scalars['Int']['input']>;
  nombre?: InputMaybe<Scalars['String']['input']>;
  precioBase?: InputMaybe<Scalars['String']['input']>;
  precioPorGramo?: InputMaybe<Scalars['String']['input']>;
  tamanio?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<TipoProducto>;
  variedad?: InputMaybe<Scalars['String']['input']>;
};

export type ActualizarUsuarioInput = {
  nombre?: InputMaybe<Scalars['String']['input']>;
  usuario?: InputMaybe<Scalars['String']['input']>;
};

export type CantidadVendidaPorTipo = {
  __typename?: 'CantidadVendidaPorTipo';
  tipo: Scalars['String']['output'];
  unidades: Scalars['String']['output'];
};

export enum EstadoPedido {
  Cancelado = 'CANCELADO',
  Entregado = 'ENTREGADO',
  EnPreparacion = 'EN_PREPARACION',
  Listo = 'LISTO',
  Pendiente = 'PENDIENTE'
}

export type Facturacion = {
  __typename?: 'Facturacion';
  facturado: Scalars['String']['output'];
  pedidos: Scalars['String']['output'];
};

export type FiltroProductos = {
  origen?: InputMaybe<Scalars['String']['input']>;
  precioMax?: InputMaybe<Scalars['Int']['input']>;
  texto?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<TipoProducto>;
};

export type ItemPedido = {
  __typename?: 'ItemPedido';
  cantidad: Scalars['Int']['output'];
  producto: Producto;
  subtotal: Scalars['Int']['output'];
};

export type ItemPedidoInput = {
  cantidad: Scalars['Int']['input'];
  productoId: Scalars['ID']['input'];
};

export type Mesa = {
  __typename?: 'Mesa';
  id: Scalars['ID']['output'];
  numero: Scalars['Int']['output'];
  /** Solo ADMIN, BARISTA o MOZO. */
  pedidos?: Maybe<Array<Pedido>>;
};


export type MesaPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type Mutation = {
  __typename?: 'Mutation';
  actualizarProducto: ProductoAdministrado;
  actualizarUsuario: Usuario;
  cambiarContrasenaPropia: Scalars['Boolean']['output'];
  cambiarEstadoPedido: Pedido;
  cambiarRol: Usuario;
  crearPedido: Pedido;
  crearProducto: ProductoAdministrado;
  crearResena: Resena;
  csrfTokenImagenes: Scalars['String']['output'];
  desactivarProducto: ProductoAdministrado;
  eliminarResena: Scalars['Boolean']['output'];
  login: Usuario;
  logout: Scalars['Boolean']['output'];
  probarConexion: Scalars['Boolean']['output'];
  resetear: Scalars['Boolean']['output'];
  sembrar: Scalars['Boolean']['output'];
};


export type MutationActualizarProductoArgs = {
  activo?: InputMaybe<Scalars['Boolean']['input']>;
  input: ActualizarProductoInput;
  productoId: Scalars['ID']['input'];
};


export type MutationActualizarUsuarioArgs = {
  input: ActualizarUsuarioInput;
  usuarioId: Scalars['ID']['input'];
};


export type MutationCambiarContrasenaPropiaArgs = {
  nueva: Scalars['String']['input'];
};


export type MutationCambiarEstadoPedidoArgs = {
  estado: EstadoPedido;
  id: Scalars['ID']['input'];
};


export type MutationCambiarRolArgs = {
  rol: Rol;
  usuarioId: Scalars['ID']['input'];
};


export type MutationCrearPedidoArgs = {
  input: NuevoPedidoInput;
};


export type MutationCrearProductoArgs = {
  input: ProductoAdministradoInput;
};


export type MutationCrearResenaArgs = {
  puntaje: Scalars['Int']['input'];
  texto: Scalars['String']['input'];
};


export type MutationDesactivarProductoArgs = {
  productoId: Scalars['ID']['input'];
};


export type MutationEliminarResenaArgs = {
  id: Scalars['ID']['input'];
};


export type MutationLoginArgs = {
  contrasena: Scalars['String']['input'];
  usuario: Scalars['String']['input'];
};


export type MutationProbarConexionArgs = {
  host: Scalars['String']['input'];
};

export type NuevoPedidoInput = {
  cliente?: InputMaybe<Scalars['String']['input']>;
  items: Array<ItemPedidoInput>;
  mesaId?: InputMaybe<Scalars['Int']['input']>;
};

export type Pedido = {
  __typename?: 'Pedido';
  /** Contacto del cliente. Solo ADMIN, BARISTA o MOZO. */
  cliente?: Maybe<Scalars['String']['output']>;
  creadoEn: Scalars['String']['output'];
  estado: EstadoPedido;
  id: Scalars['ID']['output'];
  items: Array<ItemPedido>;
  mesa?: Maybe<Mesa>;
  total: Scalars['Int']['output'];
};

export type Producto = {
  __typename?: 'Producto';
  descripcion?: Maybe<Scalars['String']['output']>;
  gramosCafe?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  precio: Scalars['Int']['output'];
  tamanio?: Maybe<Scalars['String']['output']>;
  tipo: TipoProducto;
  variedad?: Maybe<Variedad>;
};

export type ProductoAdministrado = {
  __typename?: 'ProductoAdministrado';
  activo: Scalars['Boolean']['output'];
  descripcion?: Maybe<Scalars['String']['output']>;
  gramosCafe?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  precio?: Maybe<Scalars['Int']['output']>;
  precioBase: Scalars['String']['output'];
  precioPorGramo: Scalars['String']['output'];
  tamanio?: Maybe<Scalars['String']['output']>;
  tipo: Scalars['String']['output'];
  variedad?: Maybe<Scalars['String']['output']>;
};

export type ProductoAdministradoInput = {
  descripcion?: InputMaybe<Scalars['String']['input']>;
  gramosCafe?: InputMaybe<Scalars['Int']['input']>;
  nombre: Scalars['String']['input'];
  precioBase?: Scalars['String']['input'];
  precioPorGramo?: Scalars['String']['input'];
  tamanio?: InputMaybe<Scalars['String']['input']>;
  tipo: TipoProducto;
  variedad?: InputMaybe<Scalars['String']['input']>;
};

export type ProductoMasVendido = {
  __typename?: 'ProductoMasVendido';
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  tipo: Scalars['String']['output'];
  unidades: Scalars['String']['output'];
};

export type Query = {
  __typename?: 'Query';
  cantidadVendidaPorTipo: Array<CantidadVendidaPorTipo>;
  facturacion: Facturacion;
  masVendido?: Maybe<ProductoMasVendido>;
  mesas: Array<Mesa>;
  pedido?: Maybe<Pedido>;
  pedidos: Array<Pedido>;
  producto?: Maybe<Producto>;
  productos: Array<Producto>;
  productosAdmin: Array<ProductoAdministrado>;
  reportePorOrigen: Array<ReporteOrigen>;
  resenas: Array<Resena>;
  ticketPromedio: TicketPromedio;
  usuarios: Array<Usuario>;
  usuariosPaginados: Array<Usuario>;
  variedades: Array<Variedad>;
  variedadesAdmin: Array<Variedad>;
  ventasPorVariedad: Array<VentaPorVariedad>;
  yo?: Maybe<Usuario>;
};


export type QueryCantidadVendidaPorTipoArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryMesasArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryPedidoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  mesaId?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryProductoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryProductosArgs = {
  filtro?: InputMaybe<FiltroProductos>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryProductosAdminArgs = {
  activo?: InputMaybe<Scalars['Boolean']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryReportePorOrigenArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
};


export type QueryResenasArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryUsuariosPaginadosArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryVentasPorVariedadArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  variedad: Scalars['String']['input'];
};

export type ReporteOrigen = {
  __typename?: 'ReporteOrigen';
  facturado: Scalars['Int']['output'];
  origen: Scalars['String']['output'];
  unidades: Scalars['Int']['output'];
};

export type Resena = {
  __typename?: 'Resena';
  autor?: Maybe<Scalars['String']['output']>;
  creadaEn?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  puntaje?: Maybe<Scalars['Int']['output']>;
  texto?: Maybe<Scalars['String']['output']>;
};

export enum Rol {
  Admin = 'ADMIN',
  Barista = 'BARISTA',
  Cliente = 'CLIENTE',
  Mozo = 'MOZO'
}

export type TicketPromedio = {
  __typename?: 'TicketPromedio';
  promedio: Scalars['String']['output'];
};

export enum TipoProducto {
  Expreso = 'EXPRESO',
  Filtrado = 'FILTRADO',
  Pasteleria = 'PASTELERIA'
}

export type Usuario = {
  __typename?: 'Usuario';
  id: Scalars['ID']['output'];
  nombre?: Maybe<Scalars['String']['output']>;
  rol: Rol;
  usuario: Scalars['String']['output'];
};

export type Variedad = {
  __typename?: 'Variedad';
  descripcion: Scalars['String']['output'];
  nombre: Scalars['String']['output'];
};

export type VentaPorVariedad = {
  __typename?: 'VentaPorVariedad';
  nombre: Scalars['String']['output'];
  total: Scalars['String']['output'];
  unidades: Scalars['String']['output'];
  variedad: Scalars['String']['output'];
};



export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = {}, TContext = {}, TArgs = {}> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = {}, TContext = {}, TArgs = {}> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = {}, TContext = {}> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = {}, TContext = {}> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = {}, TParent = {}, TContext = {}, TArgs = {}> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;



/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  ActualizarProductoInput: ActualizarProductoInput;
  ActualizarUsuarioInput: ActualizarUsuarioInput;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  CantidadVendidaPorTipo: ResolverTypeWrapper<CantidadVendidaPorTipo>;
  EstadoPedido: EstadoPedido;
  Facturacion: ResolverTypeWrapper<Facturacion>;
  FiltroProductos: FiltroProductos;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  ItemPedido: ResolverTypeWrapper<PedidoItemPersistido>;
  ItemPedidoInput: ItemPedidoInput;
  Mesa: ResolverTypeWrapper<MesaPersistida>;
  Mutation: ResolverTypeWrapper<{}>;
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: ResolverTypeWrapper<PedidoProyectable>;
  Producto: ResolverTypeWrapper<ProductoConPrecio>;
  ProductoAdministrado: ResolverTypeWrapper<ProductoAdministrado>;
  ProductoAdministradoInput: ProductoAdministradoInput;
  ProductoMasVendido: ResolverTypeWrapper<ProductoMasVendido>;
  Query: ResolverTypeWrapper<{}>;
  ReporteOrigen: ResolverTypeWrapper<ReporteOrigen>;
  Resena: ResolverTypeWrapper<Comentario>;
  Rol: Rol;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TicketPromedio: ResolverTypeWrapper<TicketPromedio>;
  TipoProducto: TipoProducto;
  Usuario: ResolverTypeWrapper<Usuario>;
  Variedad: ResolverTypeWrapper<Variedad>;
  VentaPorVariedad: ResolverTypeWrapper<VentaPorVariedad>;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  ActualizarProductoInput: ActualizarProductoInput;
  ActualizarUsuarioInput: ActualizarUsuarioInput;
  Boolean: Scalars['Boolean']['output'];
  CantidadVendidaPorTipo: CantidadVendidaPorTipo;
  Facturacion: Facturacion;
  FiltroProductos: FiltroProductos;
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  ItemPedido: PedidoItemPersistido;
  ItemPedidoInput: ItemPedidoInput;
  Mesa: MesaPersistida;
  Mutation: {};
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: PedidoProyectable;
  Producto: ProductoConPrecio;
  ProductoAdministrado: ProductoAdministrado;
  ProductoAdministradoInput: ProductoAdministradoInput;
  ProductoMasVendido: ProductoMasVendido;
  Query: {};
  ReporteOrigen: ReporteOrigen;
  Resena: Comentario;
  String: Scalars['String']['output'];
  TicketPromedio: TicketPromedio;
  Usuario: Usuario;
  Variedad: Variedad;
  VentaPorVariedad: VentaPorVariedad;
};

export type CantidadVendidaPorTipoResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['CantidadVendidaPorTipo'] = ResolversParentTypes['CantidadVendidaPorTipo']> = {
  tipo?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type FacturacionResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Facturacion'] = ResolversParentTypes['Facturacion']> = {
  facturado?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  pedidos?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type ItemPedidoResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['ItemPedido'] = ResolversParentTypes['ItemPedido']> = {
  cantidad?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  producto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType>;
  subtotal?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type MesaResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Mesa'] = ResolversParentTypes['Mesa']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  numero?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pedidos?: Resolver<Maybe<Array<ResolversTypes['Pedido']>>, ParentType, ContextType, Partial<MesaPedidosArgs>>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type MutationResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  actualizarProducto?: Resolver<ResolversTypes['ProductoAdministrado'], ParentType, ContextType, RequireFields<MutationActualizarProductoArgs, 'input' | 'productoId'>>;
  actualizarUsuario?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationActualizarUsuarioArgs, 'input' | 'usuarioId'>>;
  cambiarContrasenaPropia?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationCambiarContrasenaPropiaArgs, 'nueva'>>;
  cambiarEstadoPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCambiarEstadoPedidoArgs, 'estado' | 'id'>>;
  cambiarRol?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationCambiarRolArgs, 'rol' | 'usuarioId'>>;
  crearPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCrearPedidoArgs, 'input'>>;
  crearProducto?: Resolver<ResolversTypes['ProductoAdministrado'], ParentType, ContextType, RequireFields<MutationCrearProductoArgs, 'input'>>;
  crearResena?: Resolver<ResolversTypes['Resena'], ParentType, ContextType, RequireFields<MutationCrearResenaArgs, 'puntaje' | 'texto'>>;
  csrfTokenImagenes?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  desactivarProducto?: Resolver<ResolversTypes['ProductoAdministrado'], ParentType, ContextType, RequireFields<MutationDesactivarProductoArgs, 'productoId'>>;
  eliminarResena?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationEliminarResenaArgs, 'id'>>;
  login?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationLoginArgs, 'contrasena' | 'usuario'>>;
  logout?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  probarConexion?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationProbarConexionArgs, 'host'>>;
  resetear?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  sembrar?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type PedidoResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Pedido'] = ResolversParentTypes['Pedido']> = {
  cliente?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['EstadoPedido'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['ItemPedido']>, ParentType, ContextType>;
  mesa?: Resolver<Maybe<ResolversTypes['Mesa']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type ProductoResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Producto'] = ResolversParentTypes['Producto']> = {
  descripcion?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  gramosCafe?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  precio?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  tamanio?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  variedad?: Resolver<Maybe<ResolversTypes['Variedad']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type ProductoAdministradoResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['ProductoAdministrado'] = ResolversParentTypes['ProductoAdministrado']> = {
  activo?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  descripcion?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  gramosCafe?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  precio?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  precioBase?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  precioPorGramo?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tamanio?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  variedad?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type ProductoMasVendidoResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['ProductoMasVendido'] = ResolversParentTypes['ProductoMasVendido']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type QueryResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  cantidadVendidaPorTipo?: Resolver<Array<ResolversTypes['CantidadVendidaPorTipo']>, ParentType, ContextType, Partial<QueryCantidadVendidaPorTipoArgs>>;
  facturacion?: Resolver<ResolversTypes['Facturacion'], ParentType, ContextType>;
  masVendido?: Resolver<Maybe<ResolversTypes['ProductoMasVendido']>, ParentType, ContextType>;
  mesas?: Resolver<Array<ResolversTypes['Mesa']>, ParentType, ContextType, Partial<QueryMesasArgs>>;
  pedido?: Resolver<Maybe<ResolversTypes['Pedido']>, ParentType, ContextType, RequireFields<QueryPedidoArgs, 'id'>>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, Partial<QueryPedidosArgs>>;
  producto?: Resolver<Maybe<ResolversTypes['Producto']>, ParentType, ContextType, RequireFields<QueryProductoArgs, 'id'>>;
  productos?: Resolver<Array<ResolversTypes['Producto']>, ParentType, ContextType, Partial<QueryProductosArgs>>;
  productosAdmin?: Resolver<Array<ResolversTypes['ProductoAdministrado']>, ParentType, ContextType, RequireFields<QueryProductosAdminArgs, 'activo'>>;
  reportePorOrigen?: Resolver<Array<ResolversTypes['ReporteOrigen']>, ParentType, ContextType, Partial<QueryReportePorOrigenArgs>>;
  resenas?: Resolver<Array<ResolversTypes['Resena']>, ParentType, ContextType, Partial<QueryResenasArgs>>;
  ticketPromedio?: Resolver<ResolversTypes['TicketPromedio'], ParentType, ContextType>;
  usuarios?: Resolver<Array<ResolversTypes['Usuario']>, ParentType, ContextType>;
  usuariosPaginados?: Resolver<Array<ResolversTypes['Usuario']>, ParentType, ContextType, Partial<QueryUsuariosPaginadosArgs>>;
  variedades?: Resolver<Array<ResolversTypes['Variedad']>, ParentType, ContextType>;
  variedadesAdmin?: Resolver<Array<ResolversTypes['Variedad']>, ParentType, ContextType>;
  ventasPorVariedad?: Resolver<Array<ResolversTypes['VentaPorVariedad']>, ParentType, ContextType, RequireFields<QueryVentasPorVariedadArgs, 'variedad'>>;
  yo?: Resolver<Maybe<ResolversTypes['Usuario']>, ParentType, ContextType>;
};

export type ReporteOrigenResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['ReporteOrigen'] = ResolversParentTypes['ReporteOrigen']> = {
  facturado?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  origen?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type ResenaResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Resena'] = ResolversParentTypes['Resena']> = {
  autor?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadaEn?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  puntaje?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  texto?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type TicketPromedioResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['TicketPromedio'] = ResolversParentTypes['TicketPromedio']> = {
  promedio?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type UsuarioResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Usuario'] = ResolversParentTypes['Usuario']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  rol?: Resolver<ResolversTypes['Rol'], ParentType, ContextType>;
  usuario?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type VariedadResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['Variedad'] = ResolversParentTypes['Variedad']> = {
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type VentaPorVariedadResolvers<ContextType = ContextoGraphQL, ParentType extends ResolversParentTypes['VentaPorVariedad'] = ResolversParentTypes['VentaPorVariedad']> = {
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  total?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  variedad?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type Resolvers<ContextType = ContextoGraphQL> = {
  CantidadVendidaPorTipo?: CantidadVendidaPorTipoResolvers<ContextType>;
  Facturacion?: FacturacionResolvers<ContextType>;
  ItemPedido?: ItemPedidoResolvers<ContextType>;
  Mesa?: MesaResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Pedido?: PedidoResolvers<ContextType>;
  Producto?: ProductoResolvers<ContextType>;
  ProductoAdministrado?: ProductoAdministradoResolvers<ContextType>;
  ProductoMasVendido?: ProductoMasVendidoResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  ReporteOrigen?: ReporteOrigenResolvers<ContextType>;
  Resena?: ResenaResolvers<ContextType>;
  TicketPromedio?: TicketPromedioResolvers<ContextType>;
  Usuario?: UsuarioResolvers<ContextType>;
  Variedad?: VariedadResolvers<ContextType>;
  VentaPorVariedad?: VentaPorVariedadResolvers<ContextType>;
};
