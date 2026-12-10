import { readFileSync } from 'node:fs';
import { buildSchema, parse, validate } from 'graphql';
import { describe, expect, test, vi } from 'vitest';
import { DocumentoFalso, ElementoFalso } from '../fixtures/dom-minimo';

// C06 — Seguimiento del pedido en el sitio. El módulo se prueba con DOM y
// cliente GraphQL simulados; la página real y el navegador quedan para
// C06-CA-07 (HTTP) y C06-CA-08 (Playwright).

interface Operacion { operationName: string; query: string }
interface Resultado {
  ok: boolean;
  data: Record<string, unknown> | null;
  errores: { codigo: string; mensaje: string }[];
}
type Consultar = (operacion: Operacion, variables: Record<string, unknown>) => Promise<Resultado>;

interface ModuloSeguimiento {
  OPERACION_SEGUIMIENTO: Operacion;
  leerNumeroDePedido(texto: string): string | null;
  iniciarSeguimiento(opciones: { documento: unknown; consultar: Consultar }): { seguir(texto: string): Promise<void> } | null;
}

const cargar = () => vi.importActual<ModuloSeguimiento>('../../src/public/js/seguimiento.js');

const pesos = (valor: number) => valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });

const pedidoMesa4 = {
  id: '42',
  estado: 'PENDIENTE',
  creadoEn: '2026-12-09T15:30:00.000Z',
  total: 17220,
  mesa: { numero: 4 },
  items: [
    { cantidad: 2, subtotal: 14720, producto: { nombre: 'Espresso Mediano Colombia' } },
    { cantidad: 1, subtotal: 2500, producto: { nombre: 'Muffin de chocolate' } },
  ],
};

const exito = (pedido: unknown): Resultado => ({ ok: true, data: { pedido }, errores: [] });
const fallo = (codigo: string, mensaje: string): Resultado => ({ ok: false, data: null, errores: [{ codigo, mensaje }] });

class DocumentoPagina extends DocumentoFalso {
  readonly cuerpo = new ElementoFalso('body');
  getElementById(id: string): ElementoFalso | null {
    return this.cuerpo.buscar((elemento) => elemento.id === id)[0] ?? null;
  }
}

/** Monta los nodos que C06 agrega a index.html y el comprobante de C03. */
function montarPagina() {
  const documento = new DocumentoPagina();
  const montar = (padre: ElementoFalso, tag: string, id = '') => {
    const elemento = new ElementoFalso(tag, id);
    padre.append(elemento);
    return elemento;
  };
  const comprobante = montar(documento.cuerpo, 'div', 'pedido-confirmado');
  const idComprobante = montar(comprobante, 'output', 'pedido-confirmado-id');
  const seguirComprobante = montar(comprobante, 'button', 'pedido-seguir');
  const seccion = montar(documento.cuerpo, 'section', 'seguimiento');
  const formulario = montar(seccion, 'form', 'form-seguimiento');
  const numero = montar(formulario, 'input', 'seguimiento-id');
  const aviso = montar(seccion, 'p', 'seguimiento-aviso');
  const resultado = montar(seccion, 'div', 'seguimiento-resultado');
  resultado.hidden = true;
  return { documento, comprobante, idComprobante, seguirComprobante, formulario, numero, aviso, resultado };
}

async function preparar(consultar: Consultar) {
  const modulo = await cargar();
  const pagina = montarPagina();
  const llamadas = vi.fn(consultar);
  const controlador = modulo.iniciarSeguimiento({ documento: pagina.documento, consultar: llamadas });
  expect(controlador).not.toBeNull();
  const consultarNumero = async (texto: string) => {
    pagina.numero.value = texto;
    const evento = await pagina.formulario.disparar('submit');
    expect(evento.defaultPrevented, 'El formulario no navega').toBe(true);
  };
  return { ...pagina, modulo, llamadas, consultarNumero };
}

function pendiente<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>((resolve) => { resolver = resolve; });
  return { promesa, resolver };
}

describe('C06 — seguimiento del pedido en el sitio', () => {
  test('C06-CA-01 muestra el detalle público con una operación SeguirPedido', async () => {
    const { modulo, llamadas, consultarNumero, resultado, aviso } = await preparar(async () => exito(pedidoMesa4));

    await consultarNumero('42');

    expect(llamadas).toHaveBeenCalledTimes(1);
    const [operacion, variables] = llamadas.mock.calls[0]!;
    expect(operacion).toBe(modulo.OPERACION_SEGUIMIENTO);
    expect(operacion.operationName).toBe('SeguirPedido');
    expect(variables).toEqual({ id: '42' });
    expect(operacion.query).not.toContain('${');
    expect(operacion.query).not.toMatch(/\bcliente\b/);
    expect(Object.isFrozen(operacion)).toBe(true);

    const esquema = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
    expect(validate(esquema, parse(operacion.query))).toEqual([]);

    expect(resultado.hidden).toBe(false);
    expect(aviso.textContent).toBe('');
    const texto = resultado.textContent;
    for (const esperado of [
      'Pedido #42', 'Pendiente', 'Mesa 4',
      '2 × Espresso Mediano Colombia', pesos(14720),
      '1 × Muffin de chocolate', pesos(2500),
      pesos(17220),
    ]) expect(texto).toContain(esperado);
    const [fecha] = resultado.buscar((elemento) => elemento.tagName === 'TIME');
    expect(fecha?.getAttribute('datetime')).toBe(pedidoMesa4.creadoEn);
    expect(fecha?.textContent).not.toBe('');
  });

  test('C06-CA-02 muestra retiro y estados con texto inerte', async () => {
    const etiquetas = {
      PENDIENTE: 'Pendiente', EN_PREPARACION: 'En preparación', LISTO: 'Listo',
      ENTREGADO: 'Entregado', CANCELADO: 'Cancelado',
    };
    const malicioso = '<img src=x onerror=alert(1)>';
    let estado = 'PENDIENTE';
    const { consultarNumero, resultado, documento } = await preparar(async () => exito({
      ...pedidoMesa4, id: '9', estado, mesa: null,
      items: [{ cantidad: 1, subtotal: 2500, producto: { nombre: malicioso } }],
    }));

    for (const [valor, etiqueta] of Object.entries(etiquetas)) {
      estado = valor;
      await consultarNumero('9');
      expect(resultado.textContent).toContain('Para retirar en la barra');
      expect(resultado.textContent).not.toContain('Mesa');
      expect(resultado.textContent).toContain(etiqueta);
      expect(resultado.textContent).toContain('1 × ' + malicioso);
    }
    expect(documento.creados.some((elemento) => elemento.tagName === 'IMG')).toBe(false);
  });

  test('C06-CA-03 rechaza números inválidos sin consultar', async () => {
    const { modulo, llamadas, consultarNumero, resultado, aviso } = await preparar(async (_operacion, variables) =>
      exito({ ...pedidoMesa4, id: variables.id }));

    await consultarNumero('42');
    expect(resultado.hidden).toBe(false);
    llamadas.mockClear();

    for (const invalido of ['', '   ', 'abc', '0', '-1', '1.5', '007', '2147483648', '+5', '1e3']) {
      expect(modulo.leerNumeroDePedido(invalido), invalido).toBeNull();
      await consultarNumero(invalido);
      expect(aviso.textContent, invalido).toBe('Ingresá un número de pedido válido.');
      expect(resultado.hidden, invalido).toBe(true);
    }
    expect(llamadas).not.toHaveBeenCalled();

    expect(modulo.leerNumeroDePedido('2147483647')).toBe('2147483647');
    await consultarNumero(' 12 ');
    expect(llamadas).toHaveBeenCalledTimes(1);
    expect(llamadas.mock.calls[0]![1]).toEqual({ id: '12' });
    expect(resultado.textContent).toContain('Pedido #12');
  });

  test('C06-CA-04 muestra errores públicos y oculta el resultado anterior', async () => {
    const respuestas: Resultado[] = [
      exito(pedidoMesa4),
      fallo('NOT_FOUND', 'No se encontró el pedido.'),
      exito(pedidoMesa4),
      fallo('ERROR_RED', 'No se pudo conectar con el servidor.'),
      exito(pedidoMesa4),
      exito({ ...pedidoMesa4, id: '43' }),
      exito({ ...pedidoMesa4, estado: 'PERDIDO' }),
      exito({ ...pedidoMesa4, items: [{ cantidad: '2', subtotal: 1, producto: { nombre: 'x' } }] }),
      exito(pedidoMesa4),
    ];
    const { consultarNumero, resultado, aviso, numero } = await preparar(async () => respuestas.shift()!);

    async function verDetalle() {
      await consultarNumero('42');
      expect(resultado.hidden).toBe(false);
      expect(resultado.textContent).toContain('Pedido #42');
      expect(aviso.textContent).toBe('');
    }
    async function verError(mensaje: string) {
      await consultarNumero('42');
      expect(aviso.textContent, mensaje).toBe(mensaje);
      expect(resultado.hidden, mensaje).toBe(true);
    }

    await verDetalle();
    await verError('No se encontró el pedido.');
    await verDetalle();
    await verError('No se pudo conectar con el servidor.');
    await verDetalle();
    await verError('La respuesta del servidor no es válida.'); // otro ID
    await verError('La respuesta del servidor no es válida.'); // estado desconocido
    await verError('La respuesta del servidor no es válida.'); // ítem con tipos inválidos
    await verDetalle();
    expect(numero.value, 'El formulario conserva el número').toBe('42');
    expect(respuestas).toEqual([]);
  });

  test('C06-CA-05 descarta la respuesta de una consulta reemplazada', async () => {
    const lenta = pendiente<Resultado>();
    const { consultarNumero, resultado, aviso, llamadas } = await preparar(async (_operacion, variables) =>
      variables.id === '7' ? lenta.promesa : exito({ ...pedidoMesa4, id: '8' }));

    const primera = consultarNumero('7');
    await consultarNumero('8');
    expect(resultado.textContent).toContain('Pedido #8');

    lenta.resolver(exito({ ...pedidoMesa4, id: '7', estado: 'LISTO' }));
    await primera;
    expect(llamadas).toHaveBeenCalledTimes(2);
    expect(resultado.textContent).toContain('Pedido #8');
    expect(resultado.textContent).not.toContain('Pedido #7');
    expect(aviso.textContent).toBe('');
  });

  test('C06-CA-06 sigue el pedido del comprobante', async () => {
    const { llamadas, idComprobante, seguirComprobante, numero, resultado } = await preparar(async (_operacion, variables) =>
      exito({ ...pedidoMesa4, id: variables.id }));

    idComprobante.textContent = '15';
    await seguirComprobante.disparar('click');

    expect(numero.value).toBe('15');
    expect(llamadas).toHaveBeenCalledTimes(1);
    expect(llamadas.mock.calls[0]![0].operationName).toBe('SeguirPedido');
    expect(llamadas.mock.calls[0]![1]).toEqual({ id: '15' });
    expect(resultado.hidden).toBe(false);
    expect(resultado.textContent).toContain('Pedido #15');
  });
});
