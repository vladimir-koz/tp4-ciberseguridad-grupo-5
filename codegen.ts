import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'src/graphql/schema.graphql',
  generates: {
    'src/graphql/generated/resolvers-types.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        contextType: '../contexto#ContextoGraphQL',
        useTypeImports: true,
                mappers: { Producto: '../../tipos#ProductoConPrecio' },
      },
    },
  },
};

export default config;
