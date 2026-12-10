import { consultar as consultarGraphQL } from './graphql.js';

// C06 — Seguimiento público del pedido. Una operación constante por consulta:
// el número viaja en variables y la selección no incluye datos de contacto.
export const OPERACION_SEGUIMIENTO = Object.freeze({
  operationName: 'SeguirPedido',
  query: `query SeguirPedido($id: ID!) {
  pedido(id: $id) {
    id estado creadoEn total
    mesa { numero }
    items { cantidad subtotal producto { nombre } }
  }
}`,
});

const ESTADOS = new Map([
  ['PENDIENTE', 'Pendiente'],
  ['EN_PREPARACION', 'En preparación'],
  ['LISTO', 'Listo'],
  ['ENTREGADO', 'Entregado'],
  ['CANCELADO', 'Cancelado'],
]);
const ID_MAXIMO = 2147483647;
const NUMERO_INVALIDO = 'Ingresá un número de pedido válido.';
const RESPUESTA_INVALIDA = 'La respuesta del servidor no es válida.';
const formatoFecha = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires',
});

/** Devuelve el ID como texto si cumple la regla de F05, o null. */
export function leerNumeroDePedido(texto) {
  const numero = String(texto ?? '').trim();
  if (!/^[1-9]\d{0,9}$/.test(numero) || Number(numero) > ID_MAXIMO) return null;
  return numero;
}

function pesos(valor) {
  return valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}

function esObjeto(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function esItem(item) {
  return esObjeto(item) && Number.isInteger(item.cantidad) && Number.isInteger(item.subtotal)
    && esObjeto(item.producto) && typeof item.producto.nombre === 'string';
}

function esPedidoPublico(pedido, id) {
  return esObjeto(pedido) && pedido.id === id && ESTADOS.has(pedido.estado)
    && Number.isInteger(pedido.total)
    && typeof pedido.creadoEn === 'string' && Number.isFinite(Date.parse(pedido.creadoEn))
    && (pedido.mesa === null || (esObjeto(pedido.mesa) && Number.isInteger(pedido.mesa.numero)))
    && Array.isArray(pedido.items) && pedido.items.every(esItem);
}

function nodo(documento, etiqueta, clase, texto) {
  const elemento = documento.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Reemplaza el contenido del contenedor; todo dato entra como texto. */
export function renderizarPedido(documento, contenedor, pedido) {
  const lugar = pedido.mesa ? `Mesa ${pedido.mesa.numero}` : 'Para retirar en la barra';
  const items = nodo(documento, 'ul', 'summary-list');
  for (const { cantidad, subtotal, producto } of pedido.items) {
    const fila = nodo(documento, 'li');
    fila.append(
      nodo(documento, 'span', '', `${cantidad} × ${producto.nombre}`),
      nodo(documento, 'span', '', pesos(subtotal)),
    );
    items.append(fila);
  }
  const total = nodo(documento, 'div', 'summary-total');
  total.append(nodo(documento, 'span', '', 'Total'), nodo(documento, 'strong', '', pesos(pedido.total)));
  const fecha = nodo(documento, 'time', 'muted small', formatoFecha.format(new Date(pedido.creadoEn)));
  fecha.setAttribute('datetime', pedido.creadoEn);

  contenedor.replaceChildren(
    nodo(documento, 'h3', '', `Pedido #${pedido.id}`),
    nodo(documento, 'p', 'seguimiento-estado', ESTADOS.get(pedido.estado)),
    nodo(documento, 'p', 'muted', lugar),
    items,
    total,
    fecha,
  );
}

/**
 * Controlador del seguimiento. Recibe el documento, los elementos y el
 * cliente GraphQL para poder probarlo sin navegador.
 */
export function crearSeguimiento({ documento, elementos, consultar = consultarGraphQL }) {
  let generacion = 0;

  function avisar(texto) {
    elementos.aviso.textContent = texto;
  }

  function ocultarResultado() {
    elementos.resultado.hidden = true;
    elementos.resultado.replaceChildren();
  }

  async function seguir(texto) {
    const solicitud = ++generacion;
    ocultarResultado();
    const id = leerNumeroDePedido(texto);
    if (id === null) {
      avisar(NUMERO_INVALIDO);
      return;
    }

    avisar('Consultando…');
    const respuesta = await consultar(OPERACION_SEGUIMIENTO, { id });
    if (solicitud !== generacion) return;

    if (!respuesta.ok) {
      avisar(respuesta.errores[0]?.mensaje ?? RESPUESTA_INVALIDA);
      return;
    }
    const pedido = respuesta.data?.pedido;
    if (!esPedidoPublico(pedido, id)) {
      avisar(RESPUESTA_INVALIDA);
      return;
    }
    renderizarPedido(documento, elementos.resultado, pedido);
    elementos.resultado.hidden = false;
    avisar('');
  }

  return { seguir };
}

/** Conecta el seguimiento a la página; devuelve null si no hay sección. */
export function iniciarSeguimiento({ documento = globalThis.document, consultar = consultarGraphQL } = {}) {
  const porId = (id) => documento?.getElementById(id) ?? null;
  const seccion = porId('seguimiento');
  const formulario = porId('form-seguimiento');
  const numero = porId('seguimiento-id');
  const aviso = porId('seguimiento-aviso');
  const resultado = porId('seguimiento-resultado');
  if (!seccion || !formulario || !numero || !aviso || !resultado) return null;

  const controlador = crearSeguimiento({ documento, elementos: { aviso, resultado }, consultar });

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    return controlador.seguir(numero.value);
  });

  const desdeComprobante = porId('pedido-seguir');
  const idComprobante = porId('pedido-confirmado-id');
  if (desdeComprobante && idComprobante) {
    desdeComprobante.addEventListener('click', () => {
      numero.value = idComprobante.textContent.trim();
      if (typeof seccion.scrollIntoView === 'function') seccion.scrollIntoView({ block: 'start' });
      return controlador.seguir(numero.value);
    });
  }
  return controlador;
}

if (typeof document !== 'undefined' && document.getElementById('seguimiento')) {
  iniciarSeguimiento();
}
