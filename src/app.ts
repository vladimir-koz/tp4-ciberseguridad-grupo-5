import { readFile } from 'node:fs/promises';
import { ApolloServer } from '@apollo/server';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import path from 'path';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';

import config from './config';
import type { ContextoGraphQL } from './graphql/contexto';
import { crearRouterGraphQL } from './graphql/http';
import { ItemPedido } from './graphql/resolvers/ItemPedido';
import { Mesa } from './graphql/resolvers/Mesa';
import { Mutation } from './graphql/resolvers/Mutation';
import { Pedido } from './graphql/resolvers/Pedido';
import { Producto } from './graphql/resolvers/Producto';
import { Query } from './graphql/resolvers/Query';
import { Resena } from './graphql/resolvers/Resena';
import { formatError, opcionesDeValidacion, pluginLimiteDeCosto } from './graphql/seguridad';
import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
import { emitirTokenCsrf, verificarCsrf } from './middleware/csrf';
import authRoutes from './routes/auth.routes';
import productosRoutes from './routes/productos.routes';
import pedidosRoutes from './routes/pedidos.routes';
import reportesRoutes from './routes/reportes.routes';
import comentariosRoutes from './routes/comentarios.routes';
import adminRoutes from './routes/admin.routes';
import debugRoutes from './routes/debug.routes';

function crearExpress(graphql?: Router) {
  const app = express();

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'none'"],
        scriptSrc: ["'self'"],
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'"],
        styleSrcAttr: ["'none'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameSrc: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: config.nodeEnv === 'production' ? [] : null,
      },
    },
    hsts: config.nodeEnv === 'production' ? { maxAge: 31536000, includeSubDomains: false } : false,
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
  }));

  if (graphql) app.use(graphql);

  /**
   * FALLA — Ajustes de configuración (OWASP A05:2021)
   *
   * Faltan:
   *  - límite de tamaño del cuerpo más estricto por ruta
   *  - rate limiting global
   *  - política de CORS restringida al propio origen
   */
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Archivos subidos por el panel de administración.
  // Sólo se sirven imágenes (aunque en la carpeta haya quedado otra cosa) y con
  // una CSP "sandbox": si algún contenido activo llegara a colarse, el navegador
  // no lo ejecuta en el origen del sitio.
  const IMAGENES_SERVIBLES = /^\/[A-Za-z0-9-]+\.(png|jpe?g|webp)$/i;
  app.use(
    '/uploads',
    (req, res, next) => {
      if (!IMAGENES_SERVIBLES.test(req.path)) {
        res.status(404).json({ error: 'Archivo no encontrado.' });
        return;
      }
      res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
      next();
    },
    express.static(config.uploadsDir, { index: false, dotfiles: 'deny', redirect: false })
  );

  // Sitio web estático
  app.use(express.static(path.join(__dirname, 'public')));

  // --- API --------------------------------------------------------------------
  app.get('/api/salud', (req, res) => {
    res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
  });

  // Anti-CSRF: el token se pide con GET y se exige en todo POST/PUT/PATCH/DELETE
  // de la API (ver middleware/csrf.ts). Va después de los parsers del cuerpo
  // (el token puede venir en `_csrf`) y antes de todas las rutas.
  app.get('/api/csrf-token', emitirTokenCsrf);
  app.use('/api', verificarCsrf);

  app.use('/api/auth', authRoutes);
  app.use('/api/productos', productosRoutes);
  app.use('/api/pedidos', pedidosRoutes);
  app.use('/api/reportes', reportesRoutes);
  app.use('/api/comentarios', comentariosRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/_diagnostico', debugRoutes);

  app.use('/api', rutaNoEncontrada);

  app.use(manejadorErrores);
  return app;
}

interface Aplicacion {
  app: Express;
  // El cierre se controla desde la fábrica. La instancia queda disponible para inspección.
  apollo: object;
  cerrar: () => Promise<void>;
}

export async function crearAplicacion(): Promise<Aplicacion> {
  const typeDefs = [await readFile(path.join(__dirname, 'graphql', 'schema.graphql'), 'utf8')];
  let mutaciones = Mutation;
  if (config.nodeEnv === 'test') {
    const { PreparacionE2E } = await import('./graphql/resolvers/PreparacionE2E');
    typeDefs.push(await readFile(path.join(__dirname, 'graphql', 'schema.test.graphql'), 'utf8'));
    mutaciones = { ...Mutation, ...PreparacionE2E };
  }
  const esProduccion = config.nodeEnv === 'production';
  const apollo = new ApolloServer<ContextoGraphQL>({
    typeDefs,
    resolvers: { Query, Mutation: mutaciones, Producto, Pedido, ItemPedido, Mesa, Resena },
    csrfPrevention: true,
    allowBatchedHttpRequests: false,
    introspection: !esProduccion,
    hideSchemaDetailsFromClientErrors: esProduccion,
    includeStacktraceInErrorResponses: false,
    stopOnTerminationSignals: false,
    status400ForVariableCoercionErrors: true,
    formatError,
    ...opcionesDeValidacion,
    plugins: [
      pluginLimiteDeCosto<ContextoGraphQL>(),
      ...(esProduccion ? [ApolloServerPluginLandingPageDisabled()] : []),
    ],
  });

  await apollo.start();
  let cierre: Promise<void> | undefined;
  const cerrar = () => cierre ??= apollo.stop();

  try {
    const app = crearExpress(crearRouterGraphQL(apollo));
    return { app, apollo, cerrar };
  } catch (error) {
    await cerrar();
    throw error;
  }
}

export default crearExpress();
