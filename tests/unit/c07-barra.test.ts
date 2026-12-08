import { describe, expect, test, vi } from 'vitest';
import { DocumentoFalso, ElementoFalso } from '../fixtures/dom-minimo';

type Operacion = Readonly<{ operationName: string; query: string }>;
type Error = { tipo: string; codigo: string; mensaje: string; ruta: null };
type Resultado = { ok: true; status: number; data: Record<string, unknown>; errores: [] }
  | { ok: false; status: number | null; data: null; errores: Error[] };
type Consultar = (operacion: Operacion, variables?: Record<string, unknown>) => Promise<Resultado>;
type Accion = { estado: string; etiqueta: string };
type Elementos = Record<
  'acceso' | 'formAcceso' | 'usuario' | 'contrasena' | 'sesion' | 'nombreUsuario' | 'salir' | 'aviso' | 'cola' | 'pendientes' | 'enPreparacion',
  ElementoFalso
>;
type Barra = {
  iniciar(): Promise<void>;
  refrescar(): Promise<void>;
  salir(): Promise<void>;
  detener(): void;
};
type ModuloBarra = {
  OPERACIONES: Record<string, Operacion>;
  accionesPara(estado: string): Accion[];
  renderizarCola(documento: DocumentoFalso, listas: Pick<Elementos, 'pendientes' | 'enPreparacion'>, datos: unknown): void;
  crearBarra(dependencias: {
    documento: DocumentoFalso;
    elementos: Elementos;
    consultar: Consultar;
    programar: (fn: () => unknown, ms: number) => number;
    cancelar: (id: number) => void;
    intervalo?: number;
  }): Barra;
};

function importarBarra() {
  return vi.importActual<ModuloBarra>('../../src/public/js/barra.js');
}

const ok = (data: Record<string, unknown>): Resultado => ({ ok: true, status: 200, data, errores: [] });
const fallo = (codigo: string, mensaje: string): Resultado =>
  ({ ok: false, status: 200, data: null, errores: [{ tipo: 'graphql', codigo, mensaje, ruta: null }] });
const identidad = (rol: string | null) =>
  ok({ yo: rol ? { usuario: `fixture_${rol.toLowerCase()}`, rol, nombre: 'Fixture' } : null });

const pedido7 = {
  id: '7', estado: 'PENDIENTE', creadoEn: '2026-12-08T12:00:00.000Z', mesa: { numero: 4 },
  items: [
    { cantidad: 2, producto: { nombre: 'Espresso Mediano Colombia' } },
    { cantidad: 1, producto: { nombre: '<img src=x onerror=alert(1)>' } },
  ],
};
const pedido8 = {
  id: '8', estado: 'EN_PREPARACION', creadoEn: '2026-12-08T12:05:00.000Z', mesa: null,
  items: [{ cantidad: 1, producto: { nombre: 'Muffin de chocolate' } }],
};
const colaConPedidos = ok({ pendientes: [pedido7], enPreparacion: [pedido8] });

function crearElementos(): Elementos {
  const ids = ['acceso', 'formAcceso', 'usuario', 'contrasena', 'sesion', 'nombreUsuario', 'salir', 'aviso', 'cola', 'pendientes', 'enPreparacion'] as const;
  return Object.fromEntries(ids.map((id) => [id, new ElementoFalso(id === 'formAcceso' ? 'form' : 'div', id)])) as Elementos;
}

/** Arma la barra con cliente, temporizador y DOM simulados. */
async function prepararBarra(responder: (operacion: string, variables: Record<string, unknown>) => Resultado | Promise<Resultado>) {
  const modulo = await importarBarra();
  const documento = new DocumentoFalso();
  const elementos = crearElementos();
  const llamadas: { operacion: string; query: string; variables: Record<string, unknown> }[] = [];
  const consultar = vi.fn<Consultar>(async (operacion, variables = {}) => {
    llamadas.push({ operacion: operacion.operationName, query: operacion.query, variables });
    return responder(operacion.operationName, variables);
  });
  const temporizadores: { id: number; fn: () => unknown; ms: number; cancelado: boolean }[] = [];
  const programar = vi.fn((fn: () => unknown, ms: number) => {
    const id = temporizadores.length + 1;
    temporizadores.push({ id, fn, ms, cancelado: false });
    return id;
  });
  const cancelar = vi.fn((id: number) => {
    const temporizador = temporizadores.find((t) => t.id === id);
    if (temporizador) temporizador.cancelado = true;
  });
  const barra = modulo.crearBarra({ documento, elementos, consultar, programar, cancelar, intervalo: 10_000 });
  const colas = () => llamadas.filter((l) => l.operacion === 'ColaBarra').length;
  return { modulo, documento, elementos, barra, llamadas, programar, cancelar, temporizadores, colas };
}

const esperar = () => new Promise((resolver) => setTimeout(resolver, 0));
const boton = (lista: ElementoFalso, etiqueta: string) =>
  lista.buscar((e) => e.tagName === 'BUTTON' && e.textContent === etiqueta)[0];

test('C07-CA-01 pide la cola en una operación por ciclo de 10 s sin superponer consultas', async () => {
  let liberarLenta: (r: Resultado) => void = () => undefined;
  let numeroDeCola = 0;
  const { barra, llamadas, programar, temporizadores, colas } = await prepararBarra((operacion) => {
    if (operacion === 'IdentidadActual') return identidad('BARISTA');
    if (operacion === 'ColaBarra') {
      numeroDeCola += 1;
      if (numeroDeCola === 2) return new Promise<Resultado>((resolver) => { liberarLenta = resolver; });
      return colaConPedidos;
    }
    return ok({ logout: true });
  });

  await barra.iniciar();
  expect(llamadas.map((l) => l.operacion)).toEqual(['IdentidadActual', 'ColaBarra']);
  const cola = llamadas[1].query;
  expect(cola).toMatch(/pedidos\(\s*estado:\s*PENDIENTE\s*\)/);
  expect(cola).toMatch(/pedidos\(\s*estado:\s*EN_PREPARACION\s*\)/);
  expect(programar).toHaveBeenCalledTimes(1);
  expect(programar).toHaveBeenLastCalledWith(expect.any(Function), 10_000);

  // Se cumple el plazo: arranca la segunda consulta, que tarda más de 10 s.
  void temporizadores[0].fn();
  await esperar();
  expect(colas()).toBe(2);
  expect(programar, 'Sin temporizador nuevo mientras la consulta está en curso').toHaveBeenCalledTimes(1);

  liberarLenta(colaConPedidos);
  await esperar();
  expect(programar).toHaveBeenCalledTimes(2);
  expect(colas(), 'Nunca dos consultas de cola en curso').toBe(2);

  await barra.salir();
  const programadas = programar.mock.calls.length;
  void temporizadores.at(-1)?.fn();
  await esperar();
  expect(colas(), 'Después de cerrar sesión no se consulta la cola').toBe(2);
  expect(programar).toHaveBeenCalledTimes(programadas);
});

test.each([
  ['PENDIENTE', [{ estado: 'EN_PREPARACION', etiqueta: 'Empezar' }, { estado: 'CANCELADO', etiqueta: 'Cancelar' }]],
  ['EN_PREPARACION', [{ estado: 'LISTO', etiqueta: 'Listo' }]],
  ['LISTO', []],
  ['ENTREGADO', []],
  ['CANCELADO', []],
])('C07-CA-02 ofrece solo las acciones de las transiciones válidas (%s)', async (estado, acciones) => {
  const { accionesPara } = await importarBarra();
  expect(accionesPara(estado)).toEqual(acciones);
});

test('C07-CA-03 muestra mesa, retiro e ítems como texto inerte', async () => {
  const { renderizarCola } = await importarBarra();
  const documento = new DocumentoFalso();
  const listas = { pendientes: new ElementoFalso('ul', 'pendientes'), enPreparacion: new ElementoFalso('ul', 'enPreparacion') };
  renderizarCola(documento, listas, colaConPedidos.ok ? colaConPedidos.data : {});

  const [pendiente] = listas.pendientes.children;
  const [enPreparacion] = listas.enPreparacion.children;
  expect(listas.pendientes.children).toHaveLength(1);
  expect(listas.enPreparacion.children).toHaveLength(1);
  expect(pendiente.dataset.id).toBe('7');
  expect(pendiente.textContent).toContain('Pedido #7 · Mesa 4');
  expect(pendiente.textContent).toContain('2 × Espresso Mediano Colombia');
  expect(pendiente.textContent).toContain('1 × <img src=x onerror=alert(1)>');
  expect(enPreparacion.textContent).toContain('Pedido #8 · Para retirar');
  expect(enPreparacion.textContent).toContain('1 × Muffin de chocolate');
  expect(documento.creados.some((e) => e.tagName === 'IMG'), 'El texto peligroso no crea elementos').toBe(false);
  expect(boton(listas.pendientes, 'Empezar')?.dataset).toMatchObject({ id: '7', estado: 'EN_PREPARACION' });
  expect(boton(listas.pendientes, 'Cancelar')?.dataset).toMatchObject({ id: '7', estado: 'CANCELADO' });
  expect(boton(listas.enPreparacion, 'Listo')?.dataset).toMatchObject({ id: '8', estado: 'LISTO' });
});

test('C07-CA-04 envía el cambio en variables, refresca y conserva la cola ante un rechazo', async () => {
  let rechazar = false;
  const { elementos, llamadas, colas } = await prepararBarra((operacion) => {
    if (operacion === 'IdentidadActual') return identidad('BARISTA');
    if (operacion === 'ColaBarra') return colaConPedidos;
    if (operacion === 'CambiarEstadoPedido') {
      return rechazar ? fallo('BAD_USER_INPUT', 'La transición de estado no es válida.') : ok({ cambiarEstadoPedido: { id: '7', estado: 'EN_PREPARACION' } });
    }
    return ok({});
  }).then(async (preparado) => { await preparado.barra.iniciar(); return preparado; });

  const colasAntes = colas();
  await boton(elementos.pendientes, 'Empezar')?.disparar('click');
  await esperar();
  const cambio = llamadas.find((l) => l.operacion === 'CambiarEstadoPedido');
  expect(cambio?.variables).toEqual({ id: '7', estado: 'EN_PREPARACION' });
  expect(cambio?.query).not.toContain('"7"');
  expect(colas(), 'Refresca la cola apenas responde el cambio').toBe(colasAntes + 1);

  rechazar = true;
  await boton(elementos.pendientes, 'Cancelar')?.disparar('click');
  await esperar();
  expect(elementos.aviso.textContent).toBe('La transición de estado no es válida.');
  expect(elementos.pendientes.children, 'La cola anterior queda en pantalla').toHaveLength(1);
  expect(elementos.pendientes.textContent).toContain('Pedido #7');
});

describe('C07-CA-05 maneja acceso, rol sin permiso, cierre y sesión vencida', () => {
  test('C07-CA-05 maneja acceso, rol sin permiso, cierre y sesión vencida (acceso, cierre y mozo)', async () => {
    let rolDeLogin = 'BARISTA';
    const { barra, elementos, llamadas, cancelar, colas } = await prepararBarra((operacion, variables) => {
      if (operacion === 'IdentidadActual') return identidad(null);
      if (operacion === 'Acceso') return ok({ login: { usuario: String(variables.usuario), rol: rolDeLogin, nombre: 'Fixture' } });
      if (operacion === 'ColaBarra') return colaConPedidos;
      if (operacion === 'Salida') return ok({ logout: true });
      return ok({});
    });

    await barra.iniciar();
    expect(elementos.acceso.hidden).toBe(false);
    expect(elementos.sesion.hidden).toBe(true);
    expect(colas(), 'Sin sesión no se consulta la cola').toBe(0);

    elementos.usuario.value = 'ana';
    elementos.contrasena.value = 'clave-secreta';
    const envio = await elementos.formAcceso.disparar('submit');
    await esperar();
    expect(envio.defaultPrevented).toBe(true);
    const acceso = llamadas.find((l) => l.operacion === 'Acceso');
    expect(acceso?.variables).toEqual({ usuario: 'ana', contrasena: 'clave-secreta' });
    expect(acceso?.query).not.toContain('clave-secreta');
    expect(elementos.contrasena.value).toBe('');
    expect(elementos.acceso.hidden).toBe(true);
    expect(elementos.sesion.hidden).toBe(false);
    expect(colas()).toBe(1);

    await elementos.salir.disparar('click');
    await esperar();
    expect(llamadas.some((l) => l.operacion === 'Salida')).toBe(true);
    expect(cancelar).toHaveBeenCalled();
    expect(elementos.acceso.hidden).toBe(false);
    expect(elementos.pendientes.children).toHaveLength(0);

    rolDeLogin = 'MOZO';
    elementos.usuario.value = 'mozo';
    elementos.contrasena.value = 'otra-clave';
    await elementos.formAcceso.disparar('submit');
    await esperar();
    expect(elementos.aviso.textContent).toBe('Esta pantalla es para el personal de barra.');
    expect(colas(), 'El mozo no consulta la cola').toBe(1);
  });

  test('C07-CA-05 maneja acceso, rol sin permiso, cierre y sesión vencida (sesión vencida)', async () => {
    const { barra, elementos, programar } = await prepararBarra((operacion) => {
      if (operacion === 'IdentidadActual') return identidad('BARISTA');
      if (operacion === 'ColaBarra') return fallo('UNAUTHENTICATED', 'Necesitás iniciar sesión.');
      return ok({});
    });
    await barra.iniciar();
    expect(elementos.acceso.hidden).toBe(false);
    expect(elementos.aviso.textContent).toBe('Necesitás iniciar sesión.');
    expect(programar, 'La sesión vencida detiene el ciclo').not.toHaveBeenCalled();
  });
});
