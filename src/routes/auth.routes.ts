import express, { type Response } from 'express';
import { MENSAJE_LIMITE_LOGIN, rateLimitLogin, type CuotaLogin } from '../services/limite-intentos-login';
import * as usuarios from '../services/usuarios.service';
import {
  crearSesion,
  destruirSesion,
  limpiarCookieSesion,
  obtenerSesion,
} from '../middleware/sesion';

const router = express.Router();

function escribirCuota(res: Response, cuota: CuotaLogin): void {
  const politica = [cuota.limite, `w=${cuota.segundosVentana}`].join(';');
  res.set({
    'RateLimit-Policy': politica,
    'RateLimit-Limit': String(cuota.limite),
    'RateLimit-Remaining': String(cuota.restantes),
    'RateLimit-Reset': String(cuota.segundosReinicio),
  });
}

/**
 * Inicio de sesión.
 */
router.post('/login', async (req, res, next) => {
  try {
    const decision = await rateLimitLogin(req.ip, async (cuota) => {
      escribirCuota(res, cuota);
      const { username, password } = req.body || {};

      if (!username || !password) {
        res.status(400).json({ error: 'Falta usuario o contraseña.' });
        return { resultado: 'fallo', valor: undefined };
      }

      const usuario = await usuarios.autenticar(username, password);

      if (!usuario) {
        res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        return { resultado: 'fallo', valor: undefined };
      }

      const sesion = {
        id: usuario.id,
        username: usuario.username,
        rol: usuario.rol,
        nombre: usuario.nombre,
      };
      crearSesion(req, res, sesion);
      res.json({ mensaje: `¡Bienvenido, ${usuario.nombre}!`, usuario: sesion });
      return { resultado: 'exito', valor: undefined };
    });

    if (decision.estado === 'bloqueado') {
      escribirCuota(res, decision.cuota);
      res.set('Retry-After', String(decision.cuota.segundosReinicio));
      res.status(429).json({ error: MENSAJE_LIMITE_LOGIN });
    }
  } catch (err) {
    next(err);
  }
});

/**
 * Cierre de sesión.
 *
 * Invalida la sesión EN EL SERVIDOR (la borra del almacén) y además limpia la
 * cookie del navegador: con un `sid` robado ya no se puede seguir operando.
 * Es idempotente: si no había sesión, responde igual.
 */
router.post('/logout', (req, res) => {
  destruirSesion(req);
  limpiarCookieSesion(res);
  res.json({ mensaje: 'Sesión cerrada.' });
});

/** Devuelve el usuario de la sesión actual. */
router.get('/yo', (req, res) => {
  const sesion = obtenerSesion(req);
  if (!sesion) {
    return res.status(401).json({ error: 'Necesitás iniciar sesión.' });
  }
  res.json({ usuario: sesion.usuario });
});

export default router;
