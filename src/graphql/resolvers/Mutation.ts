import { GraphQLError } from 'graphql';
import { crearSesion, destruirSesion, limpiarCookieSesion } from '../../middleware/sesion';
import * as comentarios from '../../services/comentarios.service';
import { ErrorTransicionPedido } from '../../services/estados-pedido';
import { cambiarEstadoAtomico, crearPedido, ErrorValidacionPedido } from '../../services/pedidos.service';
import { autenticar, emitirSesionAutenticada } from '../../services/usuarios.service';
import type { UsuarioSesion } from '../../tipos';
import { exigirRol } from '../autorizacion';
import { estadoAPersistido } from '../estado-pedido';
import type { MutationResolvers } from '../generated/resolvers-types';
import { ejecutarIntentoLoginGraphQL } from '../seguridad';
import { aUsuario } from '../usuario';
import { leerIdPositivo } from '../validaciones/id';
import { esquemaLogin } from '../validaciones/login';
import { esquemaNuevoPedido, leerIdPedido } from '../validaciones/pedidos';
import { esquemaResena } from '../validaciones/resenas';
import { mutacionesAdmin } from './AdministracionMutaciones';

export const Mutation: MutationResolvers = {
  ...mutacionesAdmin,
  async cambiarEstadoPedido(_raiz, { id, estado }, contexto) {
    exigirRol(contexto, 'admin', 'barista');
    const idPedido = leerIdPedido(id);
    let pedido;
    try {
      pedido = await cambiarEstadoAtomico(idPedido, estadoAPersistido(estado));
    } catch (error) {
      if (error instanceof ErrorTransicionPedido) {
        throw new GraphQLError('La transición de estado no es válida.', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      throw error;
    }
    if (!pedido) throw new GraphQLError('No se encontró el pedido.', { extensions: { code: 'NOT_FOUND' } });
    return pedido;
  },
  async login(_raiz, argumentos, contexto) {
    const identidad = await ejecutarIntentoLoginGraphQL<UsuarioSesion | GraphQLError>(contexto, async () => {
      const credenciales = esquemaLogin.safeParse(argumentos);
      if (!credenciales.success) {
        return {
          resultado: 'fallo',
          valor: new GraphQLError('El usuario y la contraseña son obligatorios.', {
            extensions: { code: 'BAD_USER_INPUT' },
          }),
        };
      }

      const autenticado = await autenticar(credenciales.data.usuario, credenciales.data.contrasena);
      const datosSesion = autenticado && await emitirSesionAutenticada(autenticado, identidad => {
        crearSesion(contexto.req, contexto.res, identidad);
      });
      if (!datosSesion) {
        return {
          resultado: 'fallo',
          valor: new GraphQLError('Usuario o contraseña incorrectos.', {
            extensions: { code: 'UNAUTHENTICATED' },
          }),
        };
      }

      return { resultado: 'exito', valor: datosSesion };
    });

    if (identidad instanceof GraphQLError) throw identidad;
    return aUsuario(identidad);
  },
  logout(_raiz, _argumentos, { req, res }) {
    destruirSesion(req);
    limpiarCookieSesion(res);
    return true;
  },
  crearResena(_raiz, argumentos, contexto) {
    const { username } = exigirRol(contexto, 'admin', 'barista', 'mozo', 'cliente');
    const resultado = esquemaResena.safeParse(argumentos);
    if (!resultado.success) {
      throw new GraphQLError('La reseña debe tener un texto de 1 a 500 caracteres válido y un puntaje entero de 1 a 5.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }

    const { texto, puntaje } = resultado.data;
    return comentarios.crear({ autor: username, texto, calificacion: puntaje });
  },
  async eliminarResena(_raiz, { id }, contexto) {
    exigirRol(contexto, 'admin');
    const identificador = leerIdPositivo(id, 'El identificador de reseña no es válido.');
    if (!await comentarios.eliminar(identificador)) {
      throw new GraphQLError('Reseña no encontrada.', { extensions: { code: 'NOT_FOUND' } });
    }
    return true;
  },
  async crearPedido(_raiz, { input }) {
    const resultado = esquemaNuevoPedido.safeParse(input);
    if (!resultado.success) {
      const campo = resultado.error.issues[0]?.path.at(-1);
      const mensaje = campo === 'cantidad' ? 'La cantidad debe ser un entero entre 1 y 20.'
        : campo === 'items' ? 'El pedido debe contener entre 1 y 20 ítems válidos.'
        : campo === 'mesaId' ? 'La mesa indicada no es válida.'
        : campo === 'productoId' ? 'El identificador del producto no es válido.'
        : 'La entrada del pedido no es válida.';
      throw new GraphQLError(mensaje, { extensions: { code: 'BAD_USER_INPUT' } });
    }

    try {
      return await crearPedido(resultado.data);
    } catch (error) {
      if (!(error instanceof ErrorValidacionPedido)) throw error;
      throw new GraphQLError(error.message, { extensions: { code: 'BAD_USER_INPUT' } });
    }
  },
};
