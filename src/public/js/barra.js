import { consultar as consultarGraphQL } from './graphql.js';

// C07 — Pantalla de la barra. Operaciones constantes: los valores del usuario
// viajan siempre en variables, nunca dentro del texto de la consulta.
export const OPERACIONES = Object.freeze({
  identidad: Object.freeze({
    operationName: 'IdentidadActual',
    query: 'query IdentidadActual { yo { usuario rol nombre } }',
  }),
  acceso: Object.freeze({
    operationName: 'Acceso',
    query: `mutation Acceso($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { usuario rol nombre }
}`,
  }),
  salida: Object.freeze({
    operationName: 'Salida',
    query: 'mutation Salida { logout }',
  }),
  cola: Object.freeze({
    operationName: 'ColaBarra',
    query: `query ColaBarra {
  pendientes: pedidos(estado: PENDIENTE) { ...PedidoDeBarra }
  enPreparacion: pedidos(estado: EN_PREPARACION) { ...PedidoDeBarra }
}
fragment PedidoDeBarra on Pedido { id estado creadoEn mesa { numero } items { cantidad producto { nombre } } }`,
  }),
  cambiarEstado: Object.freeze({
    operationName: 'CambiarEstadoPedido',
    query: `mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}`,
  }),
});

const ROLES_DE_BARRA = new Set(['ADMIN', 'BARISTA']);
const INTERVALO = 10_000;

// Refleja las transiciones de F06; el servidor vuelve a validarlas en cada cambio.
const ACCIONES = new Map([
  ['PENDIENTE', [{ estado: 'EN_PREPARACION', etiqueta: 'Empezar' }, { estado: 'CANCELADO', etiqueta: 'Cancelar' }]],
  ['EN_PREPARACION', [{ estado: 'LISTO', etiqueta: 'Listo' }]],
]);

export function accionesPara(estado) {
  return (ACCIONES.get(estado) ?? []).map((accion) => ({ ...accion }));
}

function elementoConTexto(documento, etiqueta, texto) {
  const elemento = documento.createElement(etiqueta);
  elemento.textContent = texto;
  return elemento;
}

function crearPedido(documento, pedido) {
  const item = documento.createElement('li');
  item.className = 'pedido';
  item.setAttribute('data-id', String(pedido.id));

  const lugar = pedido.mesa ? `Mesa ${pedido.mesa.numero}` : 'Para retirar';
  const titulo = elementoConTexto(documento, 'h3', `Pedido #${pedido.id} · ${lugar}`);

  const detalle = documento.createElement('ul');
  for (const { cantidad, producto } of pedido.items ?? []) {
    detalle.append(elementoConTexto(documento, 'li', `${cantidad} × ${producto?.nombre ?? ''}`));
  }

  const acciones = documento.createElement('div');
  acciones.className = 'acciones';
  for (const { estado, etiqueta } of accionesPara(pedido.estado)) {
    const boton = elementoConTexto(documento, 'button', etiqueta);
    boton.type = 'button';
    boton.setAttribute('data-id', String(pedido.id));
    boton.setAttribute('data-estado', estado);
    acciones.append(boton);
  }

  item.append(titulo, detalle, acciones);
  return item;
}

/** Reemplaza el contenido de las dos listas; todo dato entra como texto. */
export function renderizarCola(documento, listas, datos) {
  listas.pendientes.replaceChildren(...(datos?.pendientes ?? []).map((pedido) => crearPedido(documento, pedido)));
  listas.enPreparacion.replaceChildren(...(datos?.enPreparacion ?? []).map((pedido) => crearPedido(documento, pedido)));
}

/**
 * Controlador de la barra. Las dependencias se inyectan para poder probarlo
 * sin navegador: documento, elementos, cliente GraphQL y temporizador.
 */
export function crearBarra({
  documento,
  elementos,
  consultar = consultarGraphQL,
  programar = (fn, ms) => setTimeout(fn, ms),
  cancelar = (id) => clearTimeout(id),
  intervalo = INTERVALO,
}) {
  let activo = false;
  let enCurso = false;
  let pendiente = false;
  let temporizador = null;

  function avisar(texto) {
    elementos.aviso.textContent = texto;
  }

  function mostrarAcceso() {
    elementos.acceso.hidden = false;
    elementos.sesion.hidden = true;
    elementos.cola.hidden = true;
  }

  function mostrarSesion(usuario) {
    elementos.acceso.hidden = true;
    elementos.sesion.hidden = false;
    elementos.nombreUsuario.textContent = usuario.nombre ?? usuario.usuario;
  }

  function detener() {
    activo = false;
    pendiente = false;
    if (temporizador !== null) cancelar(temporizador);
    temporizador = null;
  }

  function vaciarCola() {
    elementos.pendientes.replaceChildren();
    elementos.enPreparacion.replaceChildren();
  }

  /** Atiende un error; devuelve true si la sesión venció. */
  function manejarError(resultado) {
    const [error] = resultado.errores;
    avisar(error?.mensaje ?? 'No se pudo completar la operación.');
    if (error?.codigo === 'UNAUTHENTICATED') {
      detener();
      mostrarAcceso();
      return true;
    }
    return false;
  }

  function programarSiguiente() {
    if (!activo) return;
    temporizador = programar(() => {
      temporizador = null;
      return refrescar();
    }, intervalo);
  }

  async function refrescar() {
    if (!activo) return;
    if (enCurso) {
      pendiente = true;
      return;
    }
    enCurso = true;
    if (temporizador !== null) {
      cancelar(temporizador);
      temporizador = null;
    }
    try {
      const resultado = await consultar(OPERACIONES.cola);
      if (!activo) return;
      if (resultado.ok) {
        renderizarCola(documento, elementos, resultado.data);
      } else if (manejarError(resultado)) {
        return;
      }
    } finally {
      enCurso = false;
    }
    if (pendiente) {
      pendiente = false;
      await refrescar();
      return;
    }
    programarSiguiente();
  }

  async function habilitar(usuario) {
    mostrarSesion(usuario);
    if (!ROLES_DE_BARRA.has(usuario.rol)) {
      elementos.cola.hidden = true;
      avisar('Esta pantalla es para el personal de barra.');
      return;
    }
    avisar('');
    elementos.cola.hidden = false;
    activo = true;
    await refrescar();
  }

  async function iniciar() {
    const resultado = await consultar(OPERACIONES.identidad);
    if (!resultado.ok) {
      manejarError(resultado);
      mostrarAcceso();
      return;
    }
    if (!resultado.data.yo) {
      mostrarAcceso();
      return;
    }
    await habilitar(resultado.data.yo);
  }

  async function ingresar(usuario, contrasena) {
    const resultado = await consultar(OPERACIONES.acceso, { usuario, contrasena });
    elementos.contrasena.value = '';
    if (!resultado.ok) {
      manejarError(resultado);
      return;
    }
    await habilitar(resultado.data.login);
  }

  async function salir() {
    detener();
    await consultar(OPERACIONES.salida);
    vaciarCola();
    avisar('');
    mostrarAcceso();
  }

  async function cambiarEstado(id, estado) {
    const resultado = await consultar(OPERACIONES.cambiarEstado, { id, estado });
    if (!resultado.ok && manejarError(resultado)) return;
    await refrescar();
  }

  // Delegación: un oyente por lista atiende los botones que se vuelven a crear en cada ciclo.
  function alAccionar(evento) {
    const { id, estado } = evento.target?.dataset ?? {};
    if (id && estado) return cambiarEstado(id, estado);
    return undefined;
  }
  elementos.pendientes.addEventListener('click', alAccionar);
  elementos.enPreparacion.addEventListener('click', alAccionar);
  elementos.formAcceso.addEventListener('submit', (evento) => {
    evento.preventDefault();
    return ingresar(elementos.usuario.value, elementos.contrasena.value);
  });
  elementos.salir.addEventListener('click', () => salir());

  return { iniciar, refrescar, cambiarEstado, ingresar, salir, detener };
}

// En el navegador, se conecta a la página si encuentra su raíz. Importado en
// Node (pruebas) no tiene efectos.
const raiz = globalThis.document?.getElementById('barra-app');
if (raiz) {
  const porId = (id) => globalThis.document.getElementById(id);
  const barra = crearBarra({
    documento: globalThis.document,
    elementos: {
      acceso: porId('acceso'),
      formAcceso: porId('form-acceso'),
      usuario: porId('usuario'),
      contrasena: porId('contrasena'),
      sesion: porId('sesion'),
      nombreUsuario: porId('nombre-usuario'),
      salir: porId('salir'),
      aviso: porId('aviso'),
      cola: porId('cola'),
      pendientes: porId('lista-pendientes'),
      enPreparacion: porId('lista-en-preparacion'),
    },
  });
  void barra.iniciar();
}
