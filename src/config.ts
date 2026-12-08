import crypto from 'crypto';
import path from 'path';

/**
 * Configuración de la aplicación.
 *
 * Gestión de secretos (Ajustes de configuración): los secretos se leen de
 * variables de entorno (ver .env.example) y no se versiona ninguno. Antes el
 * secreto de sesión estaba escrito a mano en este archivo y cualquiera que
 * clonara el repositorio lo conocía.
 */
const nodeEnv = process.env.NODE_ENV || 'development';

function configurarDbDePruebas() {
  const error = 'TEST_DATABASE_URL debe apuntar a origen_test con origen_test_app, contraseña y puerto en 127.0.0.1.';
  let url: URL;
  try {
    url = new URL(process.env.TEST_DATABASE_URL || '');
  } catch {
    throw new Error(error);
  }

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.hostname !== '127.0.0.1' ||
    url.pathname !== '/origen_test' ||
    url.username !== 'origen_test_app' ||
    !url.port || !url.password || url.search || url.hash
  ) {
    throw new Error(error);
  }

  return {
    host: url.hostname,
    port: Number(url.port),
    database: 'origen_test',
    user: 'origen_test_app',
    password: decodeURIComponent(url.password),
  };
}

function configurarDbAplicacion() {
  const dbPassword = process.env.DB_PASSWORD;
  if (!dbPassword) {
    throw new Error('Falta configurar DB_PASSWORD.');
  }

  return {
    host: process.env.DB_HOST || 'db',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'origen',
    user: process.env.DB_USER || 'origen_app',
    password: dbPassword,
  };
}

const db = nodeEnv === 'test' ? configurarDbDePruebas() : configurarDbAplicacion();

/**
 * Secreto con el que se firman los tokens anti-CSRF.
 *
 * Se lee de SESSION_SECRET (nunca está escrito en el código). Si no se
 * configura, se genera uno aleatorio en cada arranque: alcanza para esta app,
 * porque las sesiones viven en memoria y también se pierden al reiniciar.
 * Con varias instancias detrás de un balanceador hay que definirlo en el
 * entorno, igual en todas.
 */
const SECRETO_LONGITUD_MINIMA = 32;
const secretoSesion = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (secretoSesion.length < SECRETO_LONGITUD_MINIMA) {
  throw new Error('SESSION_SECRET debe tener al menos 32 caracteres.');
}

export default {
  port: Number(process.env.PORT || 3000),
  nodeEnv,
  tokenFixturesE2E: nodeEnv === 'test' ? process.env.E2E_FIXTURES_TOKEN : undefined,
  db,

  // Firma del token anti-CSRF: viene del entorno o es aleatorio por arranque.
  sessionSecret: secretoSesion,

  // FALLA: credenciales por defecto que nunca se cambian.
  credencialesPorDefecto: {
    username: 'admin',
    password: 'admin',
  },

  uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads'),
};
