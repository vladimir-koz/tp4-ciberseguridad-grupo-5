import type { CodegenConfig } from '@graphql-codegen/cli';

const esquemaComun = 'src/graphql/schema.graphql';
const configResolvers = {
  contextType: '../contexto#ContextoGraphQL',
  useTypeImports: true,
  mappers: {
    Producto: '../../tipos#ProductoConPrecio',
    Pedido: '../../tipos#PedidoProyectable',
    ItemPedido: '../../tipos#PedidoItemPersistido',
    Mesa: '../../tipos#MesaPersistida',
    Resena: '../../tipos#Comentario',
  },
};

const config: CodegenConfig = {
  generates: {
    'src/graphql/generated/resolvers-types.ts': {
      schema: esquemaComun,
      plugins: ['typescript', 'typescript-resolvers'],
      config: configResolvers,
    },
    'src/graphql/generated/resolvers-test-types.ts': {
      schema: [esquemaComun, 'src/graphql/schema.test.graphql'],
      hooks: {
        beforeOneFileWrite: (_ruta: string, contenido: string) => contenido.trimEnd() + '\n',
      },
      plugins: ['typescript', 'typescript-resolvers'],
      config: configResolvers,
    },
  },
};

export default config;
