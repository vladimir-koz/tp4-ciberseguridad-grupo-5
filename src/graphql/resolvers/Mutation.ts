import { GraphQLError } from 'graphql';
import { crearSesion, destruirSesion, limpiarCookieSesion } from '../../middleware/sesion';
import { crearPedido, ErrorValidacionPedido } from '../../services/pedidos.service';
import { autenticar } from '../../services/usuarios.service';
import type { UsuarioSesion } from '../../tipos';
import type { MutationResolvers } from '../generated/resolvers-types';
import { ejecutarIntentoLoginGraphQL } from '../seguridad';
import { aUsuario } from '../usuario';
import { esquemaLogin } from '../validaciones/login';
import { esquemaNuevoPedido } from '../validaciones/pedidos';

export const Mutation: MutationResolvers = {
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

      const usuario = await autenticar(credenciales.data.usuario, credenciales.data.contrasena);
      if (!usuario) {
        return {
          resultado: 'fallo',
          valor: new GraphQLError('Usuario o contraseña incorrectos.', {
            extensions: { code: 'UNAUTHENTICATED' },
          }),
        };
      }

      const { id, username, rol, nombre } = usuario;
      const datosSesion = { id, username, rol, nombre };
      crearSesion(contexto.req, contexto.res, datosSesion);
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
