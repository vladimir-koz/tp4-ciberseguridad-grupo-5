import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import express, { type Request, type Response } from 'express';
import type { ApolloServer } from '@apollo/server';
import request from 'supertest';
import { expect, test } from 'vitest';

type Contexto = { req: Request; res: Response };
type Fabrica = () => Promise<{ apollo: ApolloServer<Contexto>; cerrar: () => Promise<void> }>;

test.each(['cookie ausente', 'sesión vencida'])('F01-CA-07 devuelve yo nulo sin una sesión válida (%s)', async (caso) => {
  if (!process.env.TEST_DATABASE_URL && existsSync('.env.test')) loadEnvFile('.env.test');
  const aplicacion = await import('../../src/app');
  const { sesiones } = await import('../../src/middleware/sesion');
  const crearAplicacion = Reflect.get(aplicacion, 'crearAplicacion') as Fabrica | undefined;
  expect(crearAplicacion, 'F01 debe exponer la fábrica que prepara Apollo').toBeTypeOf('function');
  if (!crearAplicacion) return;

  const rutaContexto = '../../src/graphql/contexto';
  const { crearContexto } = await import(rutaContexto) as {
    crearContexto: (entrada: Contexto) => Contexto | Promise<Contexto>;
  };
  const instancia = await crearAplicacion();
  const sid = randomUUID();
  if (caso === 'sesión vencida') {
    sesiones.set(sid, {
      usuario: { id: 27, username: 'fixture', rol: 'cliente', nombre: null },
      creadaEn: 0, expiraEn: 0,
    });
  }

  try {
    const entrada = express().get('/', async (req, res, next) => {
      try {
        const contexto = await crearContexto({ req, res });
        const resultado = await instancia.apollo.executeOperation(
          { query: 'query IdentidadActual { yo { usuario } }' },
          { contextValue: contexto },
        );
        res.json(resultado.body);
      } catch (error) {
        next(error);
      }
    });
    const peticion = request(entrada).get('/');
    if (caso === 'sesión vencida') peticion.set('Cookie', `sid=${sid}`);
    const respuesta = await peticion;
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ kind: 'single', singleResult: { data: { yo: null } } });
    expect(respuesta.body.singleResult).not.toHaveProperty('errors');
  } finally {
    sesiones.delete(sid);
    await instancia.cerrar();
  }
});
