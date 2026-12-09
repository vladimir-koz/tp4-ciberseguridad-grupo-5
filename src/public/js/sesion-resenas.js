import { consultar } from './graphql.js';

const IDENTIDAD = {
  operationName: 'IdentidadSitio',
  query: 'query IdentidadSitio { yo { usuario nombre } }',
};
const INICIO = {
  operationName: 'IniciarSesionSitio',
  query: `mutation IniciarSesionSitio($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { usuario nombre }
  }`,
};
const CIERRE = {
  operationName: 'CerrarSesionSitio',
  query: 'mutation CerrarSesionSitio { logout }',
};
const RESENAS = {
  operationName: 'ResenasSitio',
  query: `query ResenasSitio($limit: Int!, $offset: Int!) {
    resenas(limit: $limit, offset: $offset) { id autor texto puntaje creadaEn }
  }`,
};
const PUBLICACION = {
  operationName: 'PublicarResenaSitio',
  query: `mutation PublicarResenaSitio($texto: String!, $puntaje: Int!) {
    crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
  }`,
};

const TAMANIO_PAGINA = 20;
const MAXIMO_OFFSET = 10000;
const RECHAZOS_DE_LOGIN = new Set(['BAD_USER_INPUT', 'UNAUTHENTICATED', 'TOO_MANY_REQUESTS']);
const formatoFecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'UTC' });

function esTexto(valor) {
  return typeof valor === 'string';
}

function tieneTexto(valor) {
  return esTexto(valor) && valor.trim().length > 0;
}

function esUsuario(usuario) {
  return esTexto(usuario?.usuario) && usuario.usuario.length > 0
    && (usuario.nombre === null || esTexto(usuario.nombre));
}

function esPuntajeNuevo(puntaje) {
  return Number.isInteger(puntaje) && puntaje >= 1 && puntaje <= 5;
}

function esFechaUTC(fecha) {
  return esTexto(fecha) && fecha.endsWith('Z') && Number.isFinite(Date.parse(fecha));
}

function esResena(resena) {
  return tieneTexto(resena?.id)
    && (resena.autor === null || esTexto(resena.autor))
    && (resena.texto === null || esTexto(resena.texto))
    && (resena.puntaje === null || Number.isInteger(resena.puntaje))
    && (resena.creadaEn === null || esFechaUTC(resena.creadaEn));
}

function esResenaCreada(resena) {
  return esResena(resena) && esTexto(resena.autor) && resena.autor.length > 0 && tieneTexto(resena.texto)
    && esPuntajeNuevo(resena.puntaje) && esFechaUTC(resena.creadaEn);
}

function mensajeDeError(resultado) {
  return resultado.errores[0]?.mensaje ?? 'La respuesta del servidor no es válida.';
}

function nodoTexto(etiqueta, clase, texto = '') {
  const nodo = document.createElement(etiqueta);
  nodo.className = clase;
  nodo.textContent = texto;
  return nodo;
}

function mostrarAviso(nodo, texto, clase = '') {
  nodo.textContent = texto;
  nodo.className = clase ? 'form-feedback ' + clase : 'form-feedback';
  nodo.hidden = !texto;
}

function tarjetaDeResena(resena) {
  const tarjeta = nodoTexto('article', 'review');
  const encabezado = nodoTexto('div', 'review-head');
  if (resena.autor !== null) encabezado.append(nodoTexto('span', 'review-author', resena.autor));
  if (resena.puntaje !== null) {
    const puntaje = resena.puntaje;
    if (esPuntajeNuevo(puntaje)) {
      const estrellas = nodoTexto('span', 'review-stars', '★'.repeat(puntaje));
      estrellas.setAttribute('aria-label', puntaje + ' de 5');
      encabezado.append(estrellas);
    } else {
      encabezado.append(nodoTexto('span', 'muted', 'Puntaje registrado: ' + puntaje));
    }
  }
  if (encabezado.children.length) tarjeta.append(encabezado);
  if (resena.texto !== null) tarjeta.append(nodoTexto('p', 'review-text', resena.texto));
  if (resena.creadaEn !== null) {
    const fecha = nodoTexto('time', 'muted small', formatoFecha.format(new Date(resena.creadaEn)));
    fecha.dateTime = resena.creadaEn;
    tarjeta.append(fecha);
  }
  if (!tarjeta.children.length) {
    tarjeta.append(nodoTexto('p', 'muted small', 'Reseña histórica sin datos disponibles.'));
  }
  return tarjeta;
}

export function iniciarSesionResenas() {
  const porId = id => document.getElementById(id);
  const ui = {
    acceso: porId('form-acceso-sitio'),
    usuario: porId('acceso-usuario'),
    contrasena: porId('acceso-contrasena'),
    entrar: porId('acceso-enviar'),
    sesion: porId('sesion-sitio'),
    identidad: porId('sesion-identidad'),
    salir: porId('sesion-salir'),
    reintentarSesion: porId('sesion-reintentar'),
    estadoSesion: porId('sesion-feedback'),
    resena: porId('form-resena'),
    texto: porId('resena-texto'),
    puntaje: porId('resena-calificacion'),
    publicar: porId('resena-publicar'),
    estadoPublicacion: porId('resena-feedback'),
    lista: porId('lista-resenas'),
    continuar: porId('resenas-continuar'),
    estadoLista: porId('resenas-feedback'),
  };

  // undefined representa identidad sin verificar. null es anonimato confirmado.
  let identidad;
  let leyendoIdentidad = false;
  let mutando = false;
  let generacion = 0;
  let proximoOffset = 0;
  let leyendoPagina = false;
  let reintentarPagina = false;
  let listaConfirmada = false;
  const idsMostrados = new Set();
  const puntajeInicial = ui.puntaje.value;

  function renderizarSesion() {
    const anonimo = identidad === null;
    const autenticado = Boolean(identidad);
    const ocupada = leyendoIdentidad || mutando;

    ui.acceso.hidden = !anonimo;
    ui.sesion.hidden = !autenticado;
    ui.resena.hidden = !autenticado;
    ui.reintentarSesion.hidden = identidad !== undefined || leyendoIdentidad;
    ui.reintentarSesion.disabled = ocupada;
    ui.identidad.textContent = autenticado ? (identidad.nombre?.trim() ? identidad.nombre : identidad.usuario) : '';

    for (const control of [ui.usuario, ui.contrasena, ui.entrar]) control.disabled = ocupada || !anonimo;
    for (const control of [ui.salir, ui.publicar, ui.texto, ui.puntaje]) control.disabled = ocupada || !autenticado;
  }

  async function consultarIdentidad(aviso = '') {
    if (leyendoIdentidad) return;
    leyendoIdentidad = true;
    renderizarSesion();
    mostrarAviso(ui.estadoSesion, aviso || 'Consultando la sesión…', aviso ? 'is-error' : '');
    try {
      const resultado = await consultar(IDENTIDAD);
      const usuario = resultado.data?.yo;
      if (resultado.ok && (usuario === null || esUsuario(usuario))) {
        identidad = usuario;
        mostrarAviso(ui.estadoSesion, aviso, aviso ? 'is-error' : '');
      } else {
        identidad = undefined;
        const prefijo = aviso ? aviso + ' ' : '';
        mostrarAviso(ui.estadoSesion, prefijo + 'No se pudo verificar la identidad. ' + mensajeDeError(resultado), 'is-error');
      }
    } finally {
      leyendoIdentidad = false;
      renderizarSesion();
    }
  }

  async function ejecutarMutacion(accion) {
    if (mutando || leyendoIdentidad) return;
    mutando = true;
    renderizarSesion();
    try {
      await accion();
    } finally {
      mutando = false;
      renderizarSesion();
    }
  }

  async function iniciar(evento) {
    evento.preventDefault();
    if (identidad !== null || mutando || leyendoIdentidad) return;
    const usuario = ui.usuario.value;
    const contrasena = ui.contrasena.value;
    if (!usuario || !contrasena) {
      ui.contrasena.value = '';
      mostrarAviso(ui.estadoSesion, 'El usuario y la contraseña son obligatorios.', 'is-error');
      return;
    }

    await ejecutarMutacion(async () => {
      mostrarAviso(ui.estadoSesion, 'Iniciando sesión…');
      let resultado;
      try {
        resultado = await consultar(INICIO, { usuario, contrasena });
      } finally {
        ui.contrasena.value = '';
      }

      if (resultado.ok && esUsuario(resultado.data?.login)) {
        identidad = resultado.data.login;
        mostrarAviso(ui.estadoSesion, '');
      } else if (!resultado.ok && RECHAZOS_DE_LOGIN.has(resultado.errores[0]?.codigo)) {
        mostrarAviso(ui.estadoSesion, mensajeDeError(resultado), 'is-error');
      } else {
        identidad = undefined;
        await consultarIdentidad('No se pudo confirmar el inicio de sesión. ' + mensajeDeError(resultado));
      }
    });
  }

  async function cerrar() {
    if (!identidad) return;
    await ejecutarMutacion(async () => {
      mostrarAviso(ui.estadoSesion, 'Cerrando sesión…');
      const resultado = await consultar(CIERRE);
      if (resultado.ok && resultado.data?.logout === true) {
        identidad = null;
        mostrarAviso(ui.estadoSesion, 'Sesión cerrada.', 'is-ok');
        return;
      }
      identidad = undefined;
      await consultarIdentidad('No se pudo confirmar el cierre de sesión. ' + mensajeDeError(resultado));
    });
  }

  function renderizarContinuacion() {
    ui.continuar.hidden = proximoOffset === null;
    ui.continuar.disabled = leyendoPagina;
    ui.continuar.textContent = reintentarPagina ? 'Reintentar carga de reseñas' : 'Cargar más reseñas';
  }

  async function cargarPagina() {
    if (leyendoPagina || proximoOffset === null) return;
    const offset = proximoOffset;
    const lectura = generacion;
    leyendoPagina = true;
    renderizarContinuacion();
    try {
      const resultado = await consultar(RESENAS, { limit: TAMANIO_PAGINA, offset });
      if (lectura !== generacion) return;
      const pagina = resultado.data?.resenas;
      if (!resultado.ok || !Array.isArray(pagina) || pagina.length > TAMANIO_PAGINA || !pagina.every(esResena)) {
        if (!listaConfirmada) ui.lista.replaceChildren();
        reintentarPagina = true;
        mostrarAviso(ui.estadoLista, 'No se pudieron cargar las reseñas. ' + mensajeDeError(resultado), 'is-error');
        return;
      }

      if (offset === 0) {
        idsMostrados.clear();
        ui.lista.replaceChildren();
        if (!pagina.length) ui.lista.append(nodoTexto('p', 'empty', 'Todavía no hay reseñas.'));
      }
      for (const resena of pagina) {
        if (idsMostrados.has(resena.id)) continue;
        idsMostrados.add(resena.id);
        ui.lista.append(tarjetaDeResena(resena));
      }

      const llena = pagina.length === TAMANIO_PAGINA;
      proximoOffset = llena && offset < MAXIMO_OFFSET ? offset + TAMANIO_PAGINA : null;
      listaConfirmada = true;
      reintentarPagina = false;
      mostrarAviso(ui.estadoLista, llena && offset === MAXIMO_OFFSET ? 'Se muestra una lista parcial de reseñas.' : '');
    } finally {
      if (lectura === generacion) {
        leyendoPagina = false;
        renderizarContinuacion();
      }
    }
  }

  function renovarLista() {
    generacion += 1;
    proximoOffset = 0;
    leyendoPagina = false;
    reintentarPagina = false;
    return cargarPagina();
  }

  function informarPublicacionIncierta(detalle) {
    mostrarAviso(ui.estadoPublicacion, 'No se pudo confirmar la publicación. Verificá si aparece antes de volver a enviarla. ' + detalle, 'is-error');
  }

  async function publicar(evento) {
    evento.preventDefault();
    if (!identidad || mutando || leyendoIdentidad) return;
    const texto = ui.texto.value;
    const puntaje = Number(ui.puntaje.value);
    if (!tieneTexto(texto) || [...texto].length > 500 || !esPuntajeNuevo(puntaje)) {
      mostrarAviso(ui.estadoPublicacion, 'Ingresá un texto de 1 a 500 caracteres con contenido y un puntaje entero de 1 a 5.', 'is-error');
      return;
    }

    await ejecutarMutacion(async () => {
      mostrarAviso(ui.estadoPublicacion, 'Publicando…');
      const resultado = await consultar(PUBLICACION, { texto, puntaje });
      if (!resultado.ok) {
        const mensaje = mensajeDeError(resultado);
        if (resultado.errores.some(({ codigo }) => codigo === 'UNAUTHENTICATED')) {
          identidad = null;
          mostrarAviso(ui.estadoSesion, 'Iniciá sesión para continuar.', 'is-error');
          mostrarAviso(ui.estadoPublicacion, mensaje, 'is-error');
        } else if (resultado.errores[0]?.codigo === 'BAD_USER_INPUT') {
          mostrarAviso(ui.estadoPublicacion, mensaje, 'is-error');
        } else {
          informarPublicacionIncierta(mensaje);
        }
        return;
      }

      const nueva = resultado.data?.crearResena;
      if (!esResenaCreada(nueva)) {
        informarPublicacionIncierta('La respuesta del servidor no es válida.');
        return;
      }
      mostrarAviso(ui.estadoPublicacion, 'Reseña publicada por ' + nueva.autor + '.', 'is-ok');
      ui.texto.value = '';
      ui.puntaje.value = puntajeInicial;
      void renovarLista();
      if (nueva.autor !== identidad.usuario) {
        identidad = undefined;
        await consultarIdentidad();
      }
    });
  }

  ui.acceso.addEventListener('submit', iniciar);
  ui.salir.addEventListener('click', cerrar);
  ui.reintentarSesion.addEventListener('click', () => { if (!mutando) return consultarIdentidad(); });
  ui.resena.addEventListener('submit', publicar);
  ui.continuar.addEventListener('click', cargarPagina);
  void consultarIdentidad();
  void cargarPagina();
}
