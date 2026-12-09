import { DocumentoFalso, ElementoFalso, type Nodo } from './dom-minimo';

export class ElementoAdmin extends ElementoFalso {
  private contenido: Nodo[] = [];
  files: File[] | null = null;
  selected = false;
  valorInicial = '';

  override get textContent(): string { return super.textContent; }
  override set textContent(texto: string) {
    super.textContent = texto;
    this.contenido = [String(texto)];
  }

  override append(...nodos: Nodo[]): void {
    super.append(...nodos);
    this.contenido.push(...nodos);
  }

  override replaceChildren(...nodos: Nodo[]): void {
    this.contenido = [];
    super.replaceChildren(...nodos);
  }

  override setAttribute(nombre: string, valor: string): void {
    super.setAttribute(nombre, valor);
    if (nombre === 'value') this.value = valor;
    if (nombre === 'class') this.className = valor;
    if (nombre === 'disabled') this.disabled = true;
    if (nombre === 'type') this.type = valor;
  }

  get firstChild(): Nodo | null { return this.contenido[0] ?? null; }
  get parentElement(): ElementoAdmin | null { return this.parent as ElementoAdmin | null; }

  appendChild(nodo: Nodo): Nodo { this.append(nodo); return nodo; }

  removeChild(nodo: Nodo): Nodo {
    const indice = this.contenido.indexOf(nodo);
    if (indice < 0) throw new Error('Nodo ajeno al contenedor.');
    this.replaceChildren(...this.contenido.filter((_nodo, posicion) => posicion !== indice));
    return nodo;
  }

  reset(): void {
    for (const entrada of seleccionar(this, 'input, select, textarea')) entrada.value = entrada.valorInicial;
  }

  get classList() {
    const clases = new Set(this.className.split(/\s+/).filter(Boolean));
    const cambiar = (clase: string, presente: boolean) => {
      if (presente) clases.add(clase);
      else clases.delete(clase);
      this.className = [...clases].join(' ');
      return presente;
    };
    return {
      contains: (clase: string) => clases.has(clase),
      add: (clase: string) => cambiar(clase, true),
      remove: (clase: string) => cambiar(clase, false),
      toggle: (clase: string, presente = !clases.has(clase)) => cambiar(clase, presente),
    };
  }

  matches(selector: string): boolean { return coincide(this, selector); }

  closest(selector: string): ElementoAdmin | null {
    for (let nodo: ElementoAdmin | null = this; nodo; nodo = nodo.parentElement) {
      if (coincide(nodo, selector)) return nodo;
    }
    return null;
  }

  querySelectorAll(selector: string): ElementoAdmin[] { return seleccionar(this, selector); }
  querySelector(selector: string): ElementoAdmin | null { return this.querySelectorAll(selector)[0] ?? null; }
}

function coincide(nodo: ElementoFalso, selector: string): boolean {
  const atributos = [...selector.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]+)["']?)?\]/g)];
  if (atributos.some(([, nombre, valor]) => {
    const real = nodo.getAttribute(nombre);
    return real === null || (valor !== undefined && real !== valor);
  })) return false;
  const simple = selector.replace(/\[[^\]]+\]/g, '');
  const id = simple.match(/#([\w-]+)/)?.[1];
  const clases = [...simple.matchAll(/\.([\w-]+)/g)].map(([, clase]) => clase);
  const etiqueta = simple.match(/^[\w-]+/)?.[0];
  return (!id || nodo.id === id) && (!etiqueta || nodo.tagName === etiqueta.toUpperCase())
    && clases.every(clase => nodo.className.split(/\s+/).includes(clase));
}

function seleccionar(raiz: ElementoAdmin, selector: string): ElementoAdmin[] {
  return raiz.buscar(nodo => selector.split(',').some(alternativa => {
    const partes = alternativa.trim().match(/\[[^\]]+\]|[^\s]+/g) ?? [];
    const ultima = partes.pop();
    if (!ultima || !coincide(nodo, ultima)) return false;
    let padre = nodo.parent;
    for (const parte of partes.reverse()) {
      while (padre && !coincide(padre, parte)) padre = padre.parent;
      if (!padre) return false;
      padre = padre.parent;
    }
    return true;
  })) as ElementoAdmin[];
}

class DocumentoAdmin extends DocumentoFalso {
  readonly readyState = 'complete';
  readonly body = new ElementoAdmin('body');

  override createElement(tag: string): ElementoAdmin {
    const elemento = new ElementoAdmin(tag);
    this.creados.push(elemento);
    return elemento;
  }

  createTextNode(texto: string): string { return texto; }
  querySelectorAll(selector: string): ElementoAdmin[] { return this.body.querySelectorAll(selector); }
  querySelector(selector: string): ElementoAdmin | null { return this.body.querySelector(selector); }
  getElementById(id: string): ElementoAdmin | null { return this.querySelector('#' + id); }
}

// Solo monta las etiquetas y atributos declarados por el HTML del panel.
// La interacción y el rechazo de innerHTML se heredan del DOM mínimo compartido.
export function prepararDOMAdmin(html: string): DocumentoAdmin {
  const documento = new DocumentoAdmin();
  const vacios = new Set(['img', 'input', 'br', 'hr', 'meta', 'link', 'source']);
  const cuerpo = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? '';
  const pila = [documento.body];
  let desde = 0;
  for (const coincidencia of cuerpo.matchAll(/<!--[\s\S]*?-->|<\/?([a-z][\w-]*)([^>]*?)>/gi)) {
    const [etiqueta, nombre, atributos] = coincidencia;
    const padre = pila.at(-1)!;
    const texto = cuerpo.slice(desde, coincidencia.index).trim();
    if (texto) padre.append(texto);
    desde = coincidencia.index + etiqueta.length;
    if (!nombre) continue;
    if (etiqueta.startsWith('</')) {
      if (padre.tagName === nombre.toUpperCase() && pila.length > 1) pila.pop();
      continue;
    }
    const atributosLeidos = [...atributos.matchAll(/([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)]
      .map(([, clave, doble, simple, literal]) => [clave, doble ?? simple ?? literal ?? ''] as const);
    const id = atributosLeidos.find(([clave]) => clave === 'id')?.[1] ?? '';
    const nodo = new ElementoAdmin(nombre, id);
    for (const [clave, valor] of atributosLeidos) {
      nodo.setAttribute(clave, valor);
      if (clave === 'class') nodo.className = valor;
      if (clave === 'value') nodo.valorInicial = nodo.value = valor;
      if (clave === 'type') nodo.type = valor;
      if (clave === 'hidden') nodo.hidden = true;
      if (clave === 'disabled') nodo.disabled = true;
    }
    padre.append(nodo);
    if (!vacios.has(nombre.toLowerCase())) pila.push(nodo);
  }
  for (const select of documento.querySelectorAll('select')) {
    select.valorInicial = select.value = select.querySelector('option')?.value ?? '';
  }
  return documento;
}
