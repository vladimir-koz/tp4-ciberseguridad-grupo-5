import { GraphQLError } from 'graphql';
import { z } from 'zod';
import { tokenCsrfParaSesion } from '../../middleware/csrf';
import * as catalogo from '../../services/catalogo.service';
import { MENSAJE_DESTINO_INVALIDO, normalizarDestino, probarConexion } from '../../services/conexion.service';
import * as usuarios from '../../services/usuarios.service';
import type { Producto } from '../../tipos';
import { exigirRol } from '../autorizacion';
import type { MutationResolvers, ProductoAdministrado } from '../generated/resolvers-types';
import { aProductoAdministrado } from '../producto-administrado';
import { aUsuario, rolAPersistido } from '../usuario';
import { leerAltaProducto, leerEdicionProducto, leerPerfil, validar } from '../validaciones/administracion';
import { leerIdPositivo } from '../validaciones/id';

const MENSAJE_ID_USUARIO = 'El identificador de usuario no es válido.';
const MENSAJE_ID_PRODUCTO = 'El identificador de producto no es válido.';

const contrasena = z.string().refine(usuarios.esContrasenaNuevaValida);
function leerContrasenaNueva(valor: string): string {
  return validar(contrasena, valor, 'La contraseña nueva debe tener entre 1 y 72 bytes válidos.');
}

const destinoConexion = z.string().transform((host, contexto) => {
  const destino = normalizarDestino(host);
  if (destino) return destino;
  contexto.addIssue({ code: 'custom', message: MENSAJE_DESTINO_INVALIDO });
  return z.NEVER;
});

function leerDestinoConexion(host: string) {
  return validar(destinoConexion, host, MENSAJE_DESTINO_INVALIDO);
}

function esDuplicado(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === '23505';
}

function usuarioNoEncontrado() {
  return new GraphQLError('Usuario no encontrado.', { extensions: { code: 'NOT_FOUND' } });
}

async function guardarProducto(operar: () => Promise<Producto | null>): Promise<ProductoAdministrado> {
  try {
    const producto = await operar();
    if (!producto) throw new GraphQLError('Producto no encontrado.', { extensions: { code: 'NOT_FOUND' } });
    return aProductoAdministrado(producto, catalogo.precioAdministrado(producto));
  } catch (error) {
    if (error instanceof catalogo.PrecioProductoNoRepresentable) {
      throw new GraphQLError('El precio del producto debe ser un importe entero válido en pesos.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    if (esDuplicado(error)) {
      throw new GraphQLError('Ya existe un producto con ese nombre.', { extensions: { code: 'BAD_USER_INPUT' } });
    }
    throw error;
  }
}

export const mutacionesAdmin = {
  async cambiarRol(_raiz, { usuarioId, rol }, contexto) {
    const actor = exigirRol(contexto, 'admin');
    const id = leerIdPositivo(usuarioId, MENSAJE_ID_USUARIO);
    if (id === actor.id) {
      throw new GraphQLError('No podés cambiar tu propio rol.', { extensions: { code: 'FORBIDDEN' } });
    }
    const usuario = await usuarios.actualizar(id, { rol: rolAPersistido(rol) });
    if (!usuario) throw usuarioNoEncontrado();
    return aUsuario(usuario);
  },
  async actualizarUsuario(_raiz, { usuarioId, input }, contexto) {
    exigirRol(contexto, 'admin');
    const id = leerIdPositivo(usuarioId, MENSAJE_ID_USUARIO);
    const perfil = leerPerfil(input);
    try {
      const usuario = await usuarios.actualizar(id, perfil);
      if (!usuario) throw usuarioNoEncontrado();
      return aUsuario(usuario);
    } catch (error) {
      if (esDuplicado(error)) {
        throw new GraphQLError('Ya existe un usuario con ese nombre.', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      throw error;
    }
  },
  crearProducto(_raiz, { input }, contexto) {
    exigirRol(contexto, 'admin');
    const datos = leerAltaProducto(input);
    return guardarProducto(() => catalogo.crearAdministrado(datos));
  },
  actualizarProducto(_raiz, { productoId, input, activo }, contexto) {
    exigirRol(contexto, 'admin');
    const id = leerIdPositivo(productoId, MENSAJE_ID_PRODUCTO);
    const cambios = leerEdicionProducto(input, activo);
    return guardarProducto(() => catalogo.actualizarAdministrado(id, cambios));
  },
  desactivarProducto(_raiz, { productoId }, contexto) {
    exigirRol(contexto, 'admin');
    const id = leerIdPositivo(productoId, MENSAJE_ID_PRODUCTO);
    return guardarProducto(() => catalogo.eliminar(id));
  },
  async cambiarContrasenaPropia(_raiz, { nueva }, contexto) {
    const usuario = exigirRol(contexto, 'admin');
    if (!await usuarios.cambiarPassword(usuario.id, leerContrasenaNueva(nueva))) throw usuarioNoEncontrado();
    return true;
  },
  probarConexion(_raiz, { host }, contexto) {
    exigirRol(contexto, 'admin');
    return probarConexion(leerDestinoConexion(host));
  },
  csrfTokenImagenes(_raiz, _argumentos, contexto) {
    exigirRol(contexto, 'admin');
    return tokenCsrfParaSesion(contexto.req, contexto.res);
  },
} satisfies MutationResolvers;
