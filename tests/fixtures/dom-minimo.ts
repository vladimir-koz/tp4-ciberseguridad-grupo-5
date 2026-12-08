/**
 * DOM mínimo para probar módulos de navegador sin jsdom. Cubre lo que usan las
 * pantallas del TP: creación de elementos, texto, hijos, atributos, `hidden`,
 * `dataset`, valores de formularios y eventos que suben por los ancestros.
 * `innerHTML` lanza un error: ninguna pantalla debe usarlo.
 */
export type Nodo = ElementoFalso | string;
type Oyente = (evento: EventoFalso) => unknown;

export interface EventoFalso {
  type: string;
  target: ElementoFalso;
  currentTarget: ElementoFalso | null;
  defaultPrevented: boolean;
  preventDefault(): void;
}

export class ElementoFalso {
  readonly tagName: string;
  parent: ElementoFalso | null = null;
  hidden = false;
  disabled = false;
  value = '';
  type = '';
  className = '';
  readonly dataset: Record<string, string> = {};
  private nodos: Nodo[] = [];
  private readonly atributos = new Map<string, string>();
  private readonly oyentes = new Map<string, Oyente[]>();

  constructor(tag: string, readonly id = '') {
    this.tagName = tag.toUpperCase();
  }

  get children(): ElementoFalso[] {
    return this.nodos.filter((nodo): nodo is ElementoFalso => nodo instanceof ElementoFalso);
  }

  get textContent(): string {
    return this.nodos.map((nodo) => (typeof nodo === 'string' ? nodo : nodo.textContent)).join('');
  }

  set textContent(valor: string) {
    this.vaciar();
    this.nodos = [String(valor)];
  }

  get innerHTML(): string {
    throw new Error('innerHTML no está permitido');
  }

  set innerHTML(_valor: string) {
    throw new Error('innerHTML no está permitido');
  }

  append(...nodos: Nodo[]): void {
    for (const nodo of nodos) {
      if (nodo instanceof ElementoFalso) nodo.parent = this;
      this.nodos.push(nodo);
    }
  }

  replaceChildren(...nodos: Nodo[]): void {
    this.vaciar();
    this.append(...nodos);
  }

  setAttribute(nombre: string, valor: string): void {
    this.atributos.set(nombre, String(valor));
    if (nombre.startsWith('data-')) {
      this.dataset[nombre.slice(5).replace(/-([a-z])/g, (_m, letra: string) => letra.toUpperCase())] = String(valor);
    }
  }

  getAttribute(nombre: string): string | null {
    return this.atributos.get(nombre) ?? null;
  }

  addEventListener(tipo: string, oyente: Oyente): void {
    this.oyentes.set(tipo, [...(this.oyentes.get(tipo) ?? []), oyente]);
  }

  /** Dispara el evento en este elemento y lo hace subir por sus ancestros. */
  async disparar(tipo: string): Promise<EventoFalso> {
    const evento: EventoFalso = {
      type: tipo,
      target: this,
      currentTarget: null,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
    };
    const pendientes: unknown[] = [];
    for (let actual: ElementoFalso | null = this; actual; actual = actual.parent) {
      evento.currentTarget = actual;
      for (const oyente of actual.oyentes.get(tipo) ?? []) pendientes.push(oyente(evento));
    }
    await Promise.all(pendientes);
    return evento;
  }

  /** Busca descendientes que cumplan la condición, en orden de documento. */
  buscar(condicion: (elemento: ElementoFalso) => boolean): ElementoFalso[] {
    return this.children.flatMap((hijo) => [...(condicion(hijo) ? [hijo] : []), ...hijo.buscar(condicion)]);
  }

  private vaciar(): void {
    for (const hijo of this.children) hijo.parent = null;
    this.nodos = [];
  }
}

export class DocumentoFalso {
  readonly creados: ElementoFalso[] = [];

  createElement(tag: string): ElementoFalso {
    const elemento = new ElementoFalso(tag);
    this.creados.push(elemento);
    return elemento;
  }
}
