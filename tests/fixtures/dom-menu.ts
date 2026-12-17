import { vi } from 'vitest';
import { DocumentoFalso, ElementoFalso, type Nodo } from './dom-minimo';

// Adapta el DOM de C07 a las APIs que usa la página pública.
class ElementoMenu extends ElementoFalso {
  private contenido: Nodo[] = [];
  readonly reset = vi.fn();

  override get textContent(): string { return super.textContent; }
  override set textContent(valor: string) {
    super.textContent = valor;
    this.contenido = [String(valor)];
  }

  override append(...nodos: Nodo[]): void {
    super.append(...nodos);
    this.contenido.push(...nodos);
  }

  override replaceChildren(...nodos: Nodo[]): void {
    this.contenido = [];
    super.replaceChildren(...nodos);
  }

  get firstChild(): Nodo | undefined { return this.contenido[0]; }

  appendChild(nodo: Nodo): Nodo {
    this.append(nodo);
    return nodo;
  }

  removeChild(nodo: Nodo): Nodo {
    const restantes = [...this.contenido];
    const indice = restantes.indexOf(nodo);
    if (indice < 0) throw new Error('El nodo no pertenece al elemento');
    restantes.splice(indice, 1);
    this.replaceChildren(...restantes);
    return nodo;
  }

  get classList() {
    return {
      add: (clase: string) => {
        this.className = [...new Set([...this.className.split(/\s+/), clase])].join(' ').trim();
      },
      remove: (clase: string) => {
        this.className = this.className.split(/\s+/).filter((nombre) => nombre !== clase).join(' ');
      },
      contains: (clase: string) => tieneClase(this, clase),
    };
  }

  closest(selector: string): ElementoFalso | null {
    for (let actual: ElementoFalso | null = this; actual; actual = actual.parent) {
      if (coincide(actual, selector)) return actual;
    }
    return null;
  }
}

export function tieneClase(elemento: ElementoFalso, clase: string) {
  return elemento.className.split(/\s+/).includes(clase);
}

function coincide(elemento: ElementoFalso, selector: string): boolean {
  if (selector.startsWith('#')) return elemento.id === selector.slice(1);
  if (selector.startsWith('.')) return tieneClase(elemento, selector.slice(1));
  return elemento.tagName === selector.toUpperCase();
}

class DocumentoMenu extends DocumentoFalso {
  readonly readyState = 'complete';
  readonly body = new ElementoMenu('body');

  override createElement(tag: string): ElementoMenu {
    const elemento = new ElementoMenu(tag);
    this.creados.push(elemento);
    return elemento;
  }

  createTextNode(texto: string) { return texto; }
  querySelectorAll(selector: string) {
    return this.body.buscar((elemento) => selector.split(',').some((alternativa) => {
      const partes = alternativa.trim().split(/\s+/);
      const ultimo = partes.pop()!;
      if (!coincide(elemento, ultimo)) return false;
      let padre = elemento.parent;
      for (const parte of partes.reverse()) {
        while (padre && !coincide(padre, parte)) padre = padre.parent;
        if (!padre) return false;
        padre = padre.parent;
      }
      return true;
    }));
  }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] ?? null; }
  getElementById(id: string) { return this.querySelector('#' + id); }
}

export function prepararDOM() {
  const documento = new DocumentoMenu();
  function montar(padre: ElementoMenu, tag: string, id = '') {
    const elemento = new ElementoMenu(tag, id);
    padre.append(elemento);
    return elemento;
  }

  const cafe = montar(documento.body, 'section', 'cafe');
  const chips = ['espresso', 'filtrado', 'pasteleria', ''].map((tipo) => {
    const chip = montar(cafe, 'button');
    chip.className = tipo ? 'chip' : 'chip is-active';
    chip.setAttribute('data-tipo', tipo);
    return chip;
  });
  const origen = montar(cafe, 'select', 'filtro-variedad');
  for (const opcion of ['Todos los orígenes', 'Colombia', 'Etiopía', 'Brasil']) {
    const nodo = montar(origen, 'option');
    nodo.textContent = opcion;
    nodo.value = opcion === 'Todos los orígenes' ? '' : opcion;
  }
  const busqueda = montar(cafe, 'input', 'filtro-busqueda');
  const resumen = montar(cafe, 'p', 'resultado-busqueda');
  const grilla = montar(cafe, 'div', 'productos-grid');

  const carrito = montar(documento.body, 'div', 'carrito');
  montar(documento.body, 'ul', 'resumen-carrito');
  const total = montar(documento.body, 'strong', 'resumen-total');
  const pedido = montar(documento.body, 'form', 'form-pedido');
  const mesa = montar(pedido, 'select', 'pedido-mesa');
  const cliente = montar(pedido, 'input', 'pedido-cliente');
  const enviar = montar(pedido, 'button', 'pedido-enviar');
  const reintentarMesas = montar(pedido, 'button', 'pedido-reintentar-mesas');
  const estadoMesas = montar(pedido, 'p', 'pedido-estado-mesas');
  const feedback = montar(pedido, 'p', 'pedido-feedback');
  const comprobante = montar(pedido, 'div', 'pedido-confirmado');
  const confirmadoId = montar(comprobante, 'output', 'pedido-confirmado-id');
  montar(comprobante, 'p', 'pedido-confirmado-detalle');

  const seccionResenas = montar(documento.body, 'section', 'resenas');
  const acceso = montar(seccionResenas, 'form', 'form-acceso-sitio');
  const usuario = montar(acceso, 'input', 'acceso-usuario');
  const contrasena = montar(acceso, 'input', 'acceso-contrasena');
  const entrar = montar(acceso, 'button', 'acceso-enviar');
  const sesion = montar(seccionResenas, 'div', 'sesion-sitio');
  const identidad = montar(sesion, 'span', 'sesion-identidad');
  const salir = montar(sesion, 'button', 'sesion-salir');
  const reintentarSesion = montar(seccionResenas, 'button', 'sesion-reintentar');
  const estadoSesion = montar(seccionResenas, 'p', 'sesion-feedback');
  const resena = montar(seccionResenas, 'form', 'form-resena');
  // El campo anterior permite ejecutar el formulario REST sobre la base RED.
  montar(resena, 'input', 'resena-autor');
  const textoResena = montar(resena, 'textarea', 'resena-texto');
  const puntajeResena = montar(resena, 'select', 'resena-calificacion');
  puntajeResena.value = '5';
  const publicar = montar(resena, 'button', 'resena-publicar');
  const estadoResena = montar(seccionResenas, 'p', 'resena-feedback');
  const resenas = montar(seccionResenas, 'div', 'lista-resenas');
  const siguienteResena = montar(seccionResenas, 'button', 'resenas-continuar');
  const estadoResenas = montar(seccionResenas, 'p', 'resenas-feedback');

  return {
    documento, cafe, chips, origen, busqueda, resumen, grilla, carrito, total,
    pedido, mesa, cliente, enviar, reintentarMesas, estadoMesas, feedback, comprobante, confirmadoId,
    acceso, usuario, contrasena, entrar, sesion, identidad, salir, reintentarSesion, estadoSesion,
    resena, textoResena, puntajeResena, publicar, estadoResena, resenas, siguienteResena, estadoResenas,
  };
}
