import { afterEach, expect, test, vi } from 'vitest';
import { DocumentoFalso, ElementoFalso, type Nodo } from '../fixtures/dom-minimo';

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

function tieneClase(elemento: ElementoFalso, clase: string) {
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
  querySelectorAll(selector: string) { return this.body.buscar((elemento) => coincide(elemento, selector)); }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] ?? null; }
  getElementById(id: string) { return this.querySelector('#' + id); }
}

function prepararDOM() {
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
  montar(pedido, 'input', 'pedido-mesa');
  montar(pedido, 'input', 'pedido-cliente');
  montar(pedido, 'p', 'pedido-feedback');

  const resena = montar(documento.body, 'form', 'form-resena');
  montar(resena, 'input', 'resena-autor');
  montar(resena, 'textarea', 'resena-texto');
  montar(resena, 'select', 'resena-calificacion');
  montar(resena, 'p', 'resena-feedback');
  const resenas = montar(documento.body, 'div', 'lista-resenas');

  return { documento, cafe, chips, origen, busqueda, resumen, grilla, carrito, total, pedido, resena, resenas };
}

type Producto = {
  id: string;
  tipo: 'EXPRESO' | 'FILTRADO' | 'PASTELERIA';
  nombre: string;
  tamanio: string | null;
  descripcion: string | null;
  precio: number;
  variedad: { nombre: string } | null;
};

const espresso: Producto = {
  id: '24', tipo: 'EXPRESO', nombre: 'Espresso Mediano Colombia', tamanio: 'Mediano',
  descripcion: 'Café de origen', precio: 7360, variedad: { nombre: 'Colombia' },
};
const muffin: Producto = {
  id: '31', tipo: 'PASTELERIA', nombre: 'Muffin de chocolate', tamanio: null,
  descripcion: 'Muffin recién horneado', precio: 2500, variedad: null,
};
const lineaAnterior = { id: 24, nombre: 'Nombre guardado', precio: 7200.5, cantidad: 2 };
const CLAVE = 'origen.carrito';

type CuerpoGraphQL = {
  operationName: string;
  query: string;
  variables: {
    filtro?: { tipo?: string; origen?: string; texto?: string };
    limit?: number;
    offset?: number;
  };
};
type PeticionCatalogo = { gql?: CuerpoGraphQL; texto: string; offset: number };
type ResponderCatalogo = (peticion: PeticionCatalogo) => Response | Promise<Response>;
type Opciones = {
  guardado?: string;
  storageInaccesible?: boolean;
  catalogo?: ResponderCatalogo;
  variedades?: () => Response | Promise<Response>;
};

const json = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status });
const variedades = (...nombres: string[]) => json({ data: { variedades: nombres.map((nombre) => ({ nombre })) } });

function productos(peticion: PeticionCatalogo, filas: Producto[]) {
  if (peticion.gql) return json({ data: { productos: filas } });
  const tiposREST = { EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' };
  return json({ total: filas.length, filtros: { q: peticion.texto }, productos: filas.map((fila) => ({
    ...fila, id: Number(fila.id), tipo: tiposREST[fila.tipo], tamano: fila.tamanio, variedad: fila.variedad?.nombre ?? null,
  })) });
}

function errorCatalogo(peticion: PeticionCatalogo, mensaje: string) {
  return peticion.gql
    ? json({ errors: [{ message: mensaje, extensions: { code: 'BAD_USER_INPUT' } }] })
    : json({ error: mensaje }, 400);
}

function promesaControlada<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>((resolve) => { resolver = resolve; });
  return { promesa, resolver };
}

async function prepararMenu(opciones: Opciones = {}) {
  vi.useFakeTimers();
  vi.resetModules();

  const dom = prepararDOM();
  let almacenado = opciones.guardado ?? null;
  const storage = {
    getItem: vi.fn((clave: string) => {
      if (opciones.storageInaccesible) throw new Error('Almacenamiento bloqueado');
      return clave === CLAVE ? almacenado : null;
    }),
    setItem: vi.fn((clave: string, valor: string) => { if (clave === CLAVE) almacenado = valor; }),
  };
  vi.stubGlobal('document', dom.documento);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('localStorage', storage);

  const solicitudes: CuerpoGraphQL[] = [];
  const lecturas: PeticionCatalogo[] = [];
  const leer: ResponderCatalogo = (peticion) => {
    lecturas.push(peticion);
    return opciones.catalogo?.(peticion) ?? productos(peticion, [espresso]);
  };
  const red = vi.fn(async (ruta: string, init?: RequestInit) => {
    const url = new URL(ruta, 'http://origen.test');
    if (url.pathname === '/graphql') {
      const gql = JSON.parse(String(init?.body)) as CuerpoGraphQL;
      solicitudes.push(gql);
      if (gql.operationName === 'VariedadesMenu') return opciones.variedades?.() ?? variedades('Colombia');
      if (gql.operationName === 'Catalogo') {
        return leer({ gql, texto: gql.variables.filtro?.texto ?? '', offset: gql.variables.offset ?? 0 });
      }
    }
    // Responder también a los endpoints vigentes para medir las regresiones en RED.
    if (url.pathname === '/api/productos') return leer({ texto: url.searchParams.get('q') ?? '', offset: 0 });
    if (url.pathname === '/api/csrf-token') return json({ token: 'csrf-de-prueba' });
    if (url.pathname === '/api/pedidos' && init?.method === 'POST') return json({ id: 7, total: 7360, mesa: '1' }, 201);
    if (url.pathname === '/api/comentarios') {
      if (init?.method === 'POST') return json({ id: 1 }, 201);
      return json({ comentarios: [{ autor: 'Una persona', texto: 'Excelente café', calificacion: 5 }] });
    }
    throw new Error('Solicitud inesperada de la página: ' + url.pathname);
  });
  vi.stubGlobal('fetch', red);
  await vi.importActual('../../src/public/js/app.js');
  await esperar();

  return {
    ...dom, red, storage, solicitudes, lecturas,
    guardado: () => almacenado,
    lineas: () => JSON.parse(almacenado ?? '[]') as typeof lineaAnterior[],
  };
}

type Menu = Awaited<ReturnType<typeof prepararMenu>>;
const esperar = () => vi.advanceTimersByTimeAsync(0);
const importe = (pesos: number) => pesos.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
const tarjetas = (menu: Menu) => menu.grilla.buscar((nodo) => tieneClase(nodo, 'product-card'));
const deClase = (elemento: ElementoFalso, clase: string) => elemento.buscar((nodo) => tieneClase(nodo, clase));
const nombres = (menu: Menu) => deClase(menu.grilla, 'product-name').map((nodo) => nodo.textContent);

function boton(contenedor: ElementoFalso, atributo: string, valor: string): ElementoFalso {
  const resultado = contenedor.buscar((nodo) => nodo.tagName === 'BUTTON' && nodo.getAttribute(atributo) === valor)[0];
  if (!resultado) throw new Error('No se encontró un botón con ' + atributo + '=' + valor);
  return resultado;
}

async function escribir(menu: Menu, texto: string, milisegundos = 250) {
  menu.busqueda.value = texto;
  await menu.busqueda.disparar('input');
  await vi.advanceTimersByTimeAsync(milisegundos);
}

async function filtrar(menu: Menu, texto: string) {
  await menu.chips[0].disparar('click');
  menu.origen.value = 'Colombia';
  await menu.origen.disparar('change');
  await escribir(menu, texto);
}

function pagina(desde: number, cantidad: number): Producto[] {
  return Array.from({ length: cantidad }, (_, indice) => {
    const id = desde + indice;
    return { ...espresso, id: String(id), nombre: 'Producto ' + id };
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, '__productos');
});

test('C02-CA-01 el precio GraphQL filtrado llega a la tarjeta, el unitario, el subtotal y el total', async () => {
  const menu = await prepararMenu({
    catalogo: (peticion) => productos(peticion, [{ ...espresso, precio: peticion.gql ? 7360 : 6500 }]),
  });
  await filtrar(menu, 'Mediano');
  const agregar = boton(menu.grilla, 'data-id', espresso.id);
  await agregar.disparar('click');
  await agregar.disparar('click');

  expect(deClase(menu.grilla, 'product-price')[0]?.textContent).toBe(importe(7360));
  expect(deClase(menu.carrito, 'cart-item-meta')[0]?.textContent).toContain(importe(7360));
  expect(deClase(menu.carrito, 'cart-item-price')[0]?.textContent).toBe(importe(14720));
  expect(menu.total.textContent).toBe(importe(14720));
  expect(menu.lineas()).toEqual([{ id: expect.anything(), nombre: espresso.nombre, precio: 7360, cantidad: 2 }]);
});

test('C02-CA-02 muestra la descripción propia y omite el párrafo con descripción nula', async () => {
  const sinDescripcion = { ...muffin, id: '33', nombre: 'Producto histórico', descripcion: null };
  const cafe = { ...espresso, descripcion: 'Café <em>lote 5</em>' };
  const menu = await prepararMenu({ catalogo: (p) => productos(p, [cafe, muffin, sinDescripcion]) });

  const [tarjetaCafe, tarjetaMuffin, tarjetaHistorica] = tarjetas(menu);
  expect(deClase(tarjetaCafe, 'product-desc')[0]?.textContent).toBe(cafe.descripcion);
  expect(deClase(tarjetaMuffin, 'product-desc')[0]?.textContent).toBe(muffin.descripcion);
  expect(deClase(tarjetaHistorica, 'product-desc')).toHaveLength(0);
});

test('C02-CA-03 consulta catálogo y variedades por C01 con operaciones nombradas y variables separadas', async () => {
  const texto = 'A_% "especial"';
  const menu = await prepararMenu({ variedades: () => variedades('Brasil', 'Colombia') });
  await filtrar(menu, texto);

  expect(menu.origen.children.map((opcion) => opcion.textContent)).toEqual(['Todos los orígenes', 'Brasil', 'Colombia']);
  expect(menu.solicitudes.find((solicitud) => solicitud.operationName === 'VariedadesMenu')).toMatchObject({
    query: expect.stringMatching(/query\s+VariedadesMenu\s*\{\s*variedades\s*\{\s*nombre/), variables: {},
  });
  expect(menu.solicitudes.at(-1)).toMatchObject({
    operationName: 'Catalogo',
    query: expect.stringMatching(/query\s+Catalogo\b/),
    variables: { filtro: { tipo: 'EXPRESO', origen: 'Colombia', texto }, limit: 50, offset: 0 },
  });
  expect(menu.solicitudes.at(-1)?.query).not.toContain(texto);
  expect(menu.red.mock.calls.filter(([ruta]) => ruta.startsWith('/api/productos'))).toEqual([]);
  expect(menu.red).toHaveBeenCalledWith('/graphql', expect.objectContaining({ method: 'POST', credentials: 'same-origin' }));
});

test('C02-CA-04 concatena páginas, deduplica y reinicia en cero para un filtro vacío de resultados', async () => {
  const menu = await prepararMenu({
    catalogo: (p) => productos(p, p.texto ? [] : p.offset === 0 ? pagina(1, 50) : pagina(50, 3)),
  });

  expect(menu.lecturas.map((p) => [p.offset, p.gql?.variables.limit])).toEqual([[0, 50], [50, 50]]);
  expect(nombres(menu)).toEqual(pagina(1, 52).map((producto) => producto.nombre));
  expect(menu.resumen.textContent).toMatch(/\b52\b/);

  await escribir(menu, 'sin coincidencias');
  expect(menu.lecturas.map((p) => p.offset)).toEqual([0, 50, 0]);
  expect(tarjetas(menu)).toHaveLength(0);
  expect(menu.grilla.textContent).toMatch(/no (encontramos|hay) productos/i);
  expect(menu.resumen.textContent).toMatch(/\b0\b/);
  expect(menu.resumen.textContent).not.toMatch(/acotar|parcial/i);
});

test('C02-CA-04 una página llena en offset 10000 informa el conteo parcial y no pide otra', async () => {
  const menu = await prepararMenu({
    catalogo: (p) => productos(p, p.offset <= 10000 ? pagina(p.offset + 1, 50) : []),
  });

  expect(menu.lecturas).toHaveLength(201);
  expect(menu.lecturas.map((p) => p.offset)).toEqual(Array.from({ length: 201 }, (_, indice) => indice * 50));
  expect(menu.lecturas.every((p) => p.gql?.variables.limit === 50)).toBe(true);
  expect(menu.grilla.children).toHaveLength(10050);
  expect(menu.resumen.textContent).toMatch(/10[.\s]?050/);
  expect(menu.resumen.textContent).toMatch(/acot|limit|refin/i);
});

test('C02-CA-05 el debounce invalida una página pendiente desde el evento de búsqueda', async () => {
  const pendiente = promesaControlada<Response>();
  const menu = await prepararMenu({
    catalogo: (p) => p.texto === 'anterior' ? pendiente.promesa : productos(p, [p.texto ? muffin : espresso]),
  });
  await escribir(menu, 'anterior');
  const anterior = menu.lecturas.at(-1)!;

  await escribir(menu, 'intermedio', 100);
  await escribir(menu, 'vigente', 149);
  pendiente.resolver(productos(anterior, pagina(1, 50)));
  await esperar();

  expect.soft(menu.lecturas.map((p) => [p.texto, p.offset])).toEqual([['', 0], ['anterior', 0]]);
  expect.soft(nombres(menu)).toEqual([espresso.nombre]);
  await vi.advanceTimersByTimeAsync(100);
  expect.soft(menu.lecturas.map((p) => p.texto)).toEqual(['', 'anterior']);
  await vi.advanceTimersByTimeAsync(1);
  expect(menu.lecturas.map((p) => p.texto)).toEqual(['', 'anterior', 'vigente']);
  expect(nombres(menu)).toEqual([muffin.nombre]);
});

test('C02-CA-05 descarta éxitos y errores antiguos que llegan después del resultado vigente', async () => {
  const exitoAtrasado = promesaControlada<Response>();
  const errorAtrasado = promesaControlada<Response>();
  const menu = await prepararMenu({
    catalogo: (p) => {
      if (p.texto === 'éxito anterior') return exitoAtrasado.promesa;
      if (p.texto === 'error anterior') return errorAtrasado.promesa;
      return productos(p, [espresso]);
    },
  });
  await escribir(menu, 'éxito anterior');
  const peticionExito = menu.lecturas.at(-1)!;
  await escribir(menu, 'error anterior');
  const peticionError = menu.lecturas.at(-1)!;
  await escribir(menu, 'último');
  const resumenVigente = menu.resumen.textContent;
  const agregarVigente = boton(menu.grilla, 'data-id', espresso.id);

  errorAtrasado.resolver(errorCatalogo(peticionError, 'Error obsoleto'));
  await esperar();
  expect.soft(menu.cafe.textContent).not.toContain('Error obsoleto');

  exitoAtrasado.resolver(productos(peticionExito, [{ ...espresso, nombre: 'Obsoleto', precio: 1 }]));
  await esperar();
  expect.soft(nombres(menu)).toEqual([espresso.nombre]);
  expect.soft(menu.resumen.textContent).toBe(resumenVigente);
  await agregarVigente.disparar('click');
  expect(menu.lineas()).toMatchObject([{ nombre: espresso.nombre, precio: 7360, cantidad: 1 }]);
});

test.each(['red', 'GraphQL con HTTP 200 y datos parciales', 'estructura inválida', 'página posterior'] as const)(
  'C02-CA-05 conserva grilla, resumen y carrito y recupera la vista ante fallo de %s',
  async (fallo) => {
    const guardado = JSON.stringify([lineaAnterior]);
    const menu = await prepararMenu({
      guardado,
      catalogo: (p) => {
        if (p.texto !== 'falla') return productos(p, p.texto ? [muffin] : [espresso]);
        if (!p.gql) return json({ error: 'No se pudo cargar el menú.' }, 503);
        if (fallo === 'red') return Promise.reject(new Error('red simulada'));
        if (fallo === 'estructura inválida') return json({ data: { productos: null } });
        if (fallo === 'página posterior' && p.offset === 0) return productos(p, pagina(100, 50));
        return json({
          data: { productos: [muffin] },
          errors: [{ message: 'No se pudo consultar el catálogo.', extensions: { code: 'BAD_USER_INPUT' } }],
        });
      },
    });

    const resumenVigente = menu.resumen.textContent;
    const grillaVigente = menu.grilla.textContent;
    const carritoVigente = menu.carrito.textContent;
    await escribir(menu, 'falla');

    expect.soft(menu.grilla.textContent).toBe(grillaVigente);
    expect.soft(menu.resumen.textContent).toBe(resumenVigente);
    expect.soft(menu.cafe.textContent).toMatch(/no se pudo|error|problema|no es válid/i);
    expect.soft(menu.carrito.textContent).toBe(carritoVigente);
    expect.soft(menu.guardado()).toBe(guardado);
    expect.soft(menu.storage.setItem).not.toHaveBeenCalled();
    if (fallo === 'página posterior') {
      expect.soft(menu.lecturas.filter((p) => p.texto === 'falla').map((p) => p.offset)).toEqual([0, 50]);
    }

    await escribir(menu, 'recuperación');
    expect(nombres(menu)).toEqual([muffin.nombre]);
    expect(menu.resumen.textContent).toContain('recuperación');
    expect(menu.cafe.textContent).not.toMatch(/no se pudo|error|problema|no es válid/i);
    expect(menu.guardado()).toBe(guardado);
  },
);

test('C02-CA-05 informa el primer error de catálogo y lo distingue del resultado vacío', async () => {
  const menu = await prepararMenu({
    catalogo: (p) => p.texto ? productos(p, []) : errorCatalogo(p, 'No se pudo consultar el catálogo.'),
  });
  expect.soft(menu.cafe.textContent).toMatch(/no se pudo/i);
  expect.soft(menu.grilla.textContent).not.toMatch(/no (encontramos|hay) productos/i);

  await escribir(menu, 'ninguno');
  expect(menu.grilla.textContent).toMatch(/no (encontramos|hay) productos/i);
  expect(menu.cafe.textContent).not.toMatch(/no se pudo/i);
});

test('C02-CA-05 el fallo de variedades es independiente del menú y conserva la opción neutra', async () => {
  const menu = await prepararMenu({
    variedades: () => json({ data: { variedades: { nombre: 'Forma inesperada' } } }),
    guardado: JSON.stringify([lineaAnterior]),
  });
  expect.soft(menu.origen.children.map((opcion) => opcion.textContent)).toEqual(['Todos los orígenes']);
  expect.soft(menu.cafe.textContent).toMatch(/no se pudo|error|problema|no es válid/i);
  expect(nombres(menu)).toEqual([espresso.nombre]);
  expect(menu.lineas()).toEqual([lineaAnterior]);
  expect(menu.storage.setItem).not.toHaveBeenCalled();
});

test.each([
  { caso: 'localStorage inaccesible', storageInaccesible: true },
  { caso: 'JSON inválido', guardado: '{' },
  { caso: 'JSON que no es un arreglo', guardado: '{"id":24}' },
])('C02-CA-06 restaura un carrito vacío ante $caso', async ({ caso: _caso, ...opciones }) => {
  const menu = await prepararMenu(opciones);
  expect(deClase(menu.carrito, 'cart-item')).toHaveLength(0);
  expect(menu.total.textContent).toBe(importe(0));
  expect(menu.storage.setItem).not.toHaveBeenCalled();
});

test('C02-CA-06 descarta cada línea inválida y conserva el orden, valores, precio fraccionario e ID anterior', async () => {
  const fueraDelFiltro = { id: '31', nombre: '  Guardado fuera de la página  ', precio: 0, cantidad: 3 };
  const guardado = JSON.stringify([
    { ...lineaAnterior, id: '024' }, lineaAnterior,
    { ...lineaAnterior, id: 2147483648 }, { ...lineaAnterior, nombre: ' \t ' },
    { ...lineaAnterior, precio: '7200.5' }, { ...lineaAnterior, cantidad: 0 },
    { ...lineaAnterior, cantidad: Number.MAX_SAFE_INTEGER + 1 }, 42, fueraDelFiltro,
  ]);
  const menu = await prepararMenu({ guardado });
  expect.soft(deClase(menu.carrito, 'cart-item-name').map((nodo) => nodo.textContent)).toEqual([
    lineaAnterior.nombre, fueraDelFiltro.nombre,
  ]);
  expect.soft(deClase(menu.carrito, 'cart-item-meta')[0]?.textContent).toContain(importe(7200.5));
  expect.soft(menu.total.textContent).toBe(importe(14401));
  expect(menu.guardado()).toBe(guardado);
  expect(menu.storage.setItem).not.toHaveBeenCalled();
});

test('C02-CA-06 conserva el carrito al filtrar y actualiza nombre y unitario al agregar el mismo ID', async () => {
  const guardado = JSON.stringify([lineaAnterior]);
  const menu = await prepararMenu({
    guardado, catalogo: (p) => productos(p, p.texto === 'pastelería' ? [muffin] : [espresso]),
  });
  await escribir(menu, 'pastelería');
  expect(menu.guardado()).toBe(guardado);
  expect(menu.carrito.textContent).toContain(lineaAnterior.nombre);

  await escribir(menu, 'Colombia');
  await boton(menu.grilla, 'data-id', espresso.id).disparar('click');
  const [linea] = menu.lineas();
  expect(String(linea.id)).toBe(espresso.id);
  expect.soft(menu.lineas()).toHaveLength(1);
  expect.soft(linea).toMatchObject({ nombre: espresso.nombre, precio: 7360, cantidad: 3 });
  expect(menu.total.textContent).toBe(importe(22080));
});

test('C02-CA-06 permite cambiar cantidades, restar a cero y quitar líneas', async () => {
  const menu = await prepararMenu({ guardado: JSON.stringify([{ ...lineaAnterior, cantidad: 1 }]) });

  await boton(menu.carrito, 'data-acc', 'mas').disparar('click');
  expect(menu.lineas()).toEqual([{ ...lineaAnterior, cantidad: 2 }]);
  await boton(menu.carrito, 'data-acc', 'menos').disparar('click');
  await boton(menu.carrito, 'data-acc', 'menos').disparar('click');
  expect(menu.lineas()).toEqual([]);

  await boton(menu.grilla, 'data-id', espresso.id).disparar('click');
  await boton(menu.carrito, 'data-acc', 'quitar').disparar('click');
  expect(menu.lineas()).toEqual([]);
  expect(menu.total.textContent).toBe(importe(0));
});

test('C02-CA-06 rechaza una adición cuando su ID ya no está en el catálogo vigente', async () => {
  const menu = await prepararMenu({ catalogo: (p) => productos(p, p.texto ? [muffin] : [espresso]) });
  const botonAnterior = boton(menu.grilla, 'data-id', espresso.id);
  await escribir(menu, 'pastelería');
  // Un click delegado con el ID de una tarjeta obsoleta no debe usar su precio anterior.
  menu.grilla.append(botonAnterior);
  await botonAnterior.disparar('click');
  expect(menu.lineas()).toEqual([]);
  expect(menu.storage.setItem).not.toHaveBeenCalled();
});

test('C02-CA-07 conserva texto literal en tarjetas, opciones, búsqueda, carrito y avisos', async () => {
  const marcado = '<em>Origen de muestra</em>';
  const aviso = '<strong>No se pudo consultar el catálogo.</strong>';
  const guardado = JSON.stringify([{ ...lineaAnterior, nombre: marcado }]);
  const menu = await prepararMenu({
    guardado,
    variedades: () => variedades(marcado),
    catalogo: (p) => p.texto === 'falla'
      ? errorCatalogo(p, aviso)
      : productos(p, [{ ...espresso, nombre: marcado, descripcion: marcado, variedad: { nombre: marcado } }]),
  });
  await escribir(menu, marcado);
  expect.soft(menu.origen.children.map((opcion) => opcion.textContent)).toContain(marcado);
  expect.soft(menu.grilla.textContent).toContain(marcado);
  expect.soft(menu.resumen.textContent).toContain(marcado);
  expect.soft(menu.carrito.textContent).toContain(marcado);
  await escribir(menu, 'falla');
  expect.soft(menu.cafe.textContent).toContain(aviso);
  expect(menu.documento.creados.some((nodo) => nodo.tagName === 'EM')).toBe(false);
  expect(menu.documento.creados.some((nodo) => nodo.tagName === 'STRONG' && nodo.textContent === 'No se pudo consultar el catálogo.')).toBe(false);
});

test('C02-CA-06 regresión REST del pedido conserva IDs y cantidades enteros y la cabecera CSRF', async () => {
  const menu = await prepararMenu({ guardado: JSON.stringify([{ ...lineaAnterior, id: '24' }]) });
  menu.documento.getElementById('pedido-mesa')!.value = '1';
  menu.documento.getElementById('pedido-cliente')!.value = 'Ana';

  expect((await menu.pedido.disparar('submit')).defaultPrevented).toBe(true);
  await esperar();

  const init = menu.red.mock.calls.find(([ruta]) => ruta === '/api/pedidos')?.[1];
  expect(init).toMatchObject({ method: 'POST', headers: { 'X-CSRF-Token': 'csrf-de-prueba' } });
  expect(JSON.parse(String(init?.body))).toEqual({ mesa: '1', cliente: 'Ana', items: [{ productoId: 24, cantidad: 2 }] });
  expect(menu.lineas()).toEqual([]);
});

test('C02-CA-07 regresión REST de reseñas conserva lectura, envío de calificación y cabecera CSRF', async () => {
  const menu = await prepararMenu();
  expect(menu.resenas.textContent).toContain('Excelente café');
  menu.documento.getElementById('resena-autor')!.value = 'Ana';
  menu.documento.getElementById('resena-texto')!.value = 'Muy bueno';
  menu.documento.getElementById('resena-calificacion')!.value = '4';

  expect((await menu.resena.disparar('submit')).defaultPrevented).toBe(true);
  await esperar();

  const init = menu.red.mock.calls.find(([ruta, opciones]) => ruta === '/api/comentarios' && opciones?.method === 'POST')?.[1];
  expect(init).toMatchObject({ method: 'POST', headers: { 'X-CSRF-Token': 'csrf-de-prueba' } });
  expect(JSON.parse(String(init?.body))).toEqual({ autor: 'Ana', texto: 'Muy bueno', calificacion: 4 });
  expect(menu.red.mock.calls.filter(([ruta, opciones]) => ruta === '/api/comentarios' && !opciones?.method)).toHaveLength(2);
});
