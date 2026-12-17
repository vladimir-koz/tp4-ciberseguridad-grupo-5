import { readFile } from 'node:fs/promises';
import { ApolloServer, type ApolloServerOptions } from '@apollo/server';
import { CATALOGO } from '../../src/catalogo';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { formatError, pluginLimiteDeCosto } from '../../src/graphql/seguridad';

export const FILAS = CATALOGO.map((p, i) => ({ ...p, id: i + 1, activo: true }));

export async function ejecutar(
  resolvers: ApolloServerOptions<ContextoGraphQL>['resolvers'],
  query: string,
) {
  const typeDefs = await readFile('src/graphql/schema.graphql', 'utf8');
  const servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs, resolvers, formatError, plugins: [pluginLimiteDeCosto<ContextoGraphQL>()],
  });
  const { body } = await servidor.executeOperation({ query });
  await servidor.stop();
  if (body.kind !== 'single') throw new Error('Respuesta inesperada');
  // Copia plana para comparar objetos sin prototipo nulo.
  return JSON.parse(JSON.stringify(body.singleResult));
}