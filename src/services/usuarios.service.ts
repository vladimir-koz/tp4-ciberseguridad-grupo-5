import bcrypt from 'bcryptjs';
import * as db from '../db';
import { enTransaccion } from '../db/transaccion';
import { actualizarPerfilDeSesiones, revocarSesionesDeUsuario } from '../middleware/sesion';
import type { Usuario, UsuarioSesion } from '../tipos';

type UsuarioPublico = Omit<Usuario, 'password'>;
export type CambiosCuenta = Partial<Pick<Usuario, 'username' | 'nombre' | 'rol'>>;

const turnos = new Map<number, Promise<void>>();

async function conTurnoDeCuenta<T>(id: number, operar: () => Promise<T>): Promise<T> {
  const previo = turnos.get(id);
  let liberar!: () => void;
  const turno = new Promise<void>(resolver => { liberar = resolver; });
  turnos.set(id, turno);

  try {
    await previo;
    return await operar();
  } finally {
    liberar();
    if (turnos.get(id) === turno) turnos.delete(id);
  }
}

/** La fuente de credenciales conserva cómo comprobar sus propias identidades. */
type UsuarioAutenticado = Usuario & {
  obtenerIdentidadVigente?: () => Promise<UsuarioSesion | null>;
};

/** Busca las credenciales completas solo para verificar el inicio de sesión. */
export async function buscarPorUsername(username: string): Promise<Usuario | null> {
  const { rows } = await db.query<Usuario>(
    'SELECT id, username, password, rol, nombre, creado_en FROM usuarios WHERE username = $1',
    [username],
  );
  return rows[0] ?? null;
}

export async function autenticar(username: string, password: string): Promise<UsuarioAutenticado | null> {
  const usuario = await buscarPorUsername(username);
  if (!usuario || !await bcrypt.compare(password, usuario.password)) return null;

  return {
    ...usuario,
    async obtenerIdentidadVigente() {
      const { rows } = await db.query<UsuarioSesion>(
        'SELECT id, username, rol, nombre FROM usuarios WHERE id = $1 AND username = $2 AND password = $3',
        [usuario.id, usuario.username, usuario.password],
      );
      return rows[0] ?? null;
    },
  };
}

/** La relectura de la fuente y la emisión comparten el turno de los cambios de cuenta. */
export function emitirSesionAutenticada(
  usuario: UsuarioAutenticado,
  emitir: (identidad: UsuarioSesion) => void,
): Promise<UsuarioSesion | null> {
  return conTurnoDeCuenta(usuario.id, async () => {
    // Una identidad de un autenticador sin estado persistido ya es su versión vigente.
    const vigente = usuario.obtenerIdentidadVigente ? await usuario.obtenerIdentidadVigente() : usuario;
    if (!vigente) return null;
    const { id, username, rol, nombre } = vigente;
    const identidad = { id, username, rol, nombre };
    emitir(identidad);
    return identidad;
  });
}

export async function listar(): Promise<UsuarioPublico[]> {
  const { rows } = await db.query<UsuarioPublico>(
    'SELECT id, username, rol, nombre, creado_en FROM usuarios ORDER BY id',
  );
  return rows;
}

export async function listarPagina(pagina: db.PaginaConsulta): Promise<UsuarioSesion[]> {
  const { rows } = await db.query<UsuarioSesion>(
    'SELECT id, username, rol, nombre FROM usuarios ORDER BY id',
    [],
    pagina,
  );
  return rows;
}

export function actualizar(id: number, cambios: CambiosCuenta): Promise<UsuarioPublico | null> {
  return conTurnoDeCuenta(id, async () => {
    const resultado = await enTransaccion(async (cliente) => {
      const { rows: [previo] } = await cliente.query<UsuarioPublico>(
        'SELECT id, username, rol, nombre, creado_en FROM usuarios WHERE id = $1 FOR UPDATE',
        [id],
      );
      if (!previo) return null;

      const actualizado = {
        username: cambios.username ?? previo.username,
        nombre: cambios.nombre === undefined ? previo.nombre : cambios.nombre,
        rol: cambios.rol ?? previo.rol,
      };
      const cambioRol = actualizado.rol !== previo.rol;
      const cambioPerfil = actualizado.nombre !== previo.nombre || actualizado.username !== previo.username;
      if (!cambioRol && !cambioPerfil) return { usuario: previo, cambioRol, cambioPerfil };

      const { rows: [usuario] } = await cliente.query<UsuarioPublico>(
        `UPDATE usuarios SET username = $2, nombre = $3, rol = $4 WHERE id = $1
         RETURNING id, username, rol, nombre, creado_en`,
        [id, actualizado.username, actualizado.nombre, actualizado.rol],
      );
      return { usuario, cambioRol, cambioPerfil };
    });

    if (resultado?.cambioRol) revocarSesionesDeUsuario(id);
    else if (resultado?.cambioPerfil) actualizarPerfilDeSesiones(resultado.usuario);
    return resultado?.usuario ?? null;
  });
}

export function esContrasenaNuevaValida(nueva: string): boolean {
  return nueva.trim().length > 0 && Buffer.byteLength(nueva, 'utf8') <= 72
    && !/[\u0000\uD800-\uDFFF]/u.test(nueva);
}

/** El hash se calcula fuera del turno. La escritura se serializa con la emisión. */
export async function cambiarPassword(id: number, nuevaPassword: string): Promise<boolean> {
  const hash = await bcrypt.hash(nuevaPassword, 10);
  return conTurnoDeCuenta(id, async () => {
    const { rowCount } = await db.query('UPDATE usuarios SET password = $1 WHERE id = $2', [hash, id]);
    return rowCount === 1;
  });
}
