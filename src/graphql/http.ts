import { MIMEType } from 'node:util';
import type { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import express, { type NextFunction, type Request, type Response } from 'express';
import { crearContexto, type ContextoGraphQL } from './contexto';

const JSON_INVALIDO = { error: 'Solicitud JSON inválida.' };

function esMismoOrigen(req: Request): boolean {
  const origenes = req.headersDistinct.origin;
  if (!origenes) return true;
  const host = req.get('host');
  if (origenes.length !== 1 || !host) return false;

  try {
    return origenes[0] === new URL(`${req.protocol}://${host}`).origin;
  } catch {
    return false;
  }
}

function esContenidoJson(req: Request): boolean {
  const tipos = req.headersDistinct['content-type'];
  if (tipos?.length !== 1) return false;

  try {
    return new MIMEType(tipos[0]).essence === 'application/json';
  } catch {
    return false;
  }
}

function verificarTransporte(req: Request, res: Response, next: NextFunction): void {
  if (req.method !== 'POST') {
    res.set('Allow', 'POST').status(405).json({ error: 'Método no permitido.' });
    return;
  }
  if (!esMismoOrigen(req)) {
    res.status(403).json({ error: 'Origen no permitido.' });
    return;
  }
  if (!esContenidoJson(req)) {
    res.status(415).json({ error: 'Se requiere application/json.' });
    return;
  }
  next();
}

function verificarDocumento(req: Request, res: Response, next: NextFunction): void {
  const cuerpo = req.body as { query?: unknown } | undefined;
  if (typeof cuerpo?.query !== 'string' || cuerpo.query.trim() === '') {
    res.status(400).json(JSON_INVALIDO);
    return;
  }
  next();
}

function manejarErrorJson(
  error: { status?: number }, _req: Request, res: Response, next: NextFunction,
): void {
  if (error.status === 413) {
    res.status(413).json({ error: 'La solicitud supera el límite de tamaño.' });
    return;
  }
  if (error.status === 400 || error.status === 415) {
    res.status(400).json(JSON_INVALIDO);
    return;
  }
  next(error);
}

export function crearRouterGraphQL(apollo: ApolloServer<ContextoGraphQL>): express.Router {
  const router = express.Router();
  router.route('/graphql').all(
    verificarTransporte,
    express.json({ limit: 102400 }),
    manejarErrorJson,
    verificarDocumento,
    expressMiddleware(apollo, { context: crearContexto }),
  );
  return router;
}
