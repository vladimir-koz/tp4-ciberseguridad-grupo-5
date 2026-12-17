import { afterEach, expect, test, vi } from 'vitest';
import { prepararDOM } from '../fixtures/dom-menu';

type Solicitud = {
  operationName: string;
  query: string;
  variables: Record<string, unknown>;
};
type Responder = (solicitud: Solicitud) => Response | Promise<Response>;
type Resena = { id: string; autor: string | null; texto: string | null; puntaje: number | null; creadaEn: string | null };

const ana = { usuario: 'ana', nombre: 'Ana' };
const fecha = '2026-12-09T15:00:00.000Z';
const existente: Resena = { id: '50', autor: 'Lucía', texto: 'Café <em>excelente</em>', puntaje: 4, creadaEn: fecha };
const nula: Resena = { id: '49', autor: null, texto: null, puntaje: null, creadaEn: null };
const pagina = (primero: number) => Array.from({ length: 20 }, (_, i) => ({
  ...existente, id: String(primero - i), texto: 'Reseña ' + (primero - i),
}));

const json = (valor: unknown, status = 200) => Response.json(valor, { status });
const datos = (data: Record<string, unknown>) => json({ data });
const error = (code: string, message: string, data: unknown = null) =>
  json({ data, errors: [{ message, extensions: { code } }] });
const esperar = () => vi.advanceTimersByTimeAsync(0);

function pendiente<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

async function preparar(respuestas: Record<string, Responder> = {}) {
  vi.resetModules();
  vi.useFakeTimers();
  const dom = prepararDOM();
  const storage = { getItem: vi.fn(() => null), setItem: vi.fn() };
  const solicitudes: Solicitud[] = [];
  const red = vi.fn(async (ruta: string, init?: RequestInit) => {
    if (ruta === '/graphql') {
      const operacion = JSON.parse(String(init?.body)) as Solicitud;
      solicitudes.push(operacion);
      const simular = respuestas[operacion.operationName];
      if (simular) return simular(operacion);
      switch (operacion.operationName) {
        case 'Catalogo': return datos({ productos: [] });
        case 'VariedadesMenu': return datos({ variedades: [] });
        case 'MesasParaPedido': return datos({ mesas: [{ id: '104', numero: 4 }] });
        case 'IdentidadSitio': return datos({ yo: null });
        case 'IniciarSesionSitio': return datos({ login: ana });
        case 'CerrarSesionSitio': return datos({ logout: true });
        case 'ResenasSitio': return datos({ resenas: [existente] });
        case 'PublicarResenaSitio': return datos({ crearResena: {
          ...existente, id: '60', autor: ana.usuario, texto: operacion.variables.texto, puntaje: operacion.variables.puntaje,
        } });
      }
    }
    // Mantiene operativa la aplicación base para observar el RED en su frontera real.
    if (ruta === '/api/csrf-token') return json({ token: 'token-de-fixture' });
    if (ruta === '/api/comentarios') {
      if (init?.method === 'POST') return json({ id: 4 }, 201);
      return json({ comentarios: [{ autor: existente.autor, texto: existente.texto, calificacion: existente.puntaje }] });
    }
    throw new Error('Solicitud inesperada: ' + ruta);
  });

  vi.stubGlobal('document', dom.documento);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('fetch', red);
  await vi.importActual('../../src/public/js/app.js');
  await esperar();
  return {
    ...dom, red, storage, solicitudes,
    operaciones: (nombre: string) => solicitudes.filter(({ operationName }) => operationName === nombre),
  };
}

const yoVigente = () => datos({ yo: ana });
type Menu = Awaited<ReturnType<typeof preparar>>;

async function ingresar(menu: Menu, usuario = 'ana', contrasena = ' clave de fixture ') {
  menu.usuario.value = usuario;
  menu.contrasena.value = contrasena;
  expect((await menu.acceso.disparar('submit')).defaultPrevented).toBe(true);
  await esperar();
}

async function publicar(menu: Menu, texto = '  Café ☕  ', puntaje = '4') {
  menu.textoResena.value = texto;
  menu.puntajeResena.value = puntaje;
  expect((await menu.resena.disparar('submit')).defaultPrevented).toBe(true);
  await esperar();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('C04-CA-01 refleja la sesión y el autor de F07 con texto literal', async () => {
  const persona = { usuario: '<em>Ana</em>', nombre: '<b>Nombre</b>' };
  const texto = '<em>Reseña original</em>';
  const menu = await preparar({
    IniciarSesionSitio: () => datos({ login: persona }),
    PublicarResenaSitio: () => datos({ crearResena: { ...existente, autor: persona.usuario, texto, puntaje: 4 } }),
  });
  expect.soft(menu.acceso.hidden).toBe(false);
  expect.soft(menu.resena.hidden).toBe(true);
  expect.soft(menu.resenas.textContent).toContain(existente.texto);

  await ingresar(menu);
  expect.soft(menu.identidad.textContent).toContain(persona.nombre);
  expect.soft(menu.resena.hidden).toBe(false);
  await publicar(menu, texto);

  expect.soft(menu.operaciones('PublicarResenaSitio')[0]?.variables).toEqual({ texto, puntaje: 4 });
  expect(menu.estadoResena.textContent).toContain(persona.usuario);
  expect(menu.documento.creados.some(nodo => ['EM', 'B'].includes(nodo.tagName))).toBe(false);
});

test('C04-CA-01 un visitante anónimo puede leer pero no cursa una publicación', async () => {
  const menu = await preparar();
  await publicar(menu);
  expect.soft(menu.resenas.textContent).toContain(existente.texto);
  expect.soft(menu.resena.hidden).toBe(true);
  expect.soft(menu.publicar.disabled).toBe(true);
  expect(menu.operaciones('PublicarResenaSitio')).toHaveLength(0);
  expect(menu.red.mock.calls.some(([ruta, init]) => ruta === '/api/comentarios' && init?.method === 'POST')).toBe(false);
});

test.each([
  { caso: 'sesión vigente', identidad: ana, anonimo: false },
  { caso: 'sesión anónima', identidad: null, anonimo: true },
])('C04-CA-02 distingue $caso al consultar la identidad real', async ({ identidad, anonimo }) => {
  const menu = await preparar({ IdentidadSitio: () => datos({ yo: identidad }) });
  expect(menu.operaciones('IdentidadSitio').map(({ variables }) => variables)).toEqual([{}]);
  expect(menu.acceso.hidden).toBe(!anonimo);
  expect(menu.resena.hidden).toBe(anonimo);
  if (!anonimo) expect(menu.identidad.textContent).toContain('Ana');
  expect(menu.resenas.textContent).toContain(existente.texto);
});

test('C04-CA-02 una lectura de identidad fallida permite reintentar sin ocultar la lista', async () => {
  let fallar = true;
  const menu = await preparar({
    IdentidadSitio: () => fallar ? json({ no: 'disponible' }, 503) : datos({ yo: ana }),
  });
  expect.soft(menu.reintentarSesion.hidden).toBe(false);
  expect.soft(menu.resena.hidden).toBe(true);
  expect.soft(menu.estadoSesion.textContent).toMatch(/identidad|sesión|solicitud/i);
  expect(menu.resenas.textContent).toContain(existente.texto);

  fallar = false;
  await menu.reintentarSesion.disparar('click');
  await esperar();
  expect(menu.operaciones('IdentidadSitio')).toHaveLength(2);
  expect(menu.reintentarSesion.hidden).toBe(true);
  expect(menu.identidad.textContent).toContain('Ana');
});

test('C04-CA-02 envía credenciales originales como variables y limpia la contraseña', async () => {
  const menu = await preparar();
  const usuario = ' ana ';
  const contrasena = ' clave "de fixture" ';
  await ingresar(menu, usuario, contrasena);

  const intentos = menu.operaciones('IniciarSesionSitio');
  expect(intentos).toHaveLength(1);
  expect(intentos[0].variables).toEqual({ usuario, contrasena });
  expect(intentos[0].query).not.toContain(contrasena);
  expect(menu.contrasena.value).toBe('');
  expect(menu.sesion.hidden).toBe(false);
  expect(menu.storage.setItem).not.toHaveBeenCalled();
});

test.each([
  { codigo: 'UNAUTHENTICATED', mensaje: 'Usuario o contraseña incorrectos.' },
  { codigo: 'TOO_MANY_REQUESTS', mensaje: 'Demasiados intentos de inicio de sesión.' },
])('C04-CA-02 muestra el mensaje público de $codigo', async ({ codigo, mensaje }) => {
  const menu = await preparar({ IniciarSesionSitio: () => error(codigo, mensaje) });
  await ingresar(menu);
  expect(menu.estadoSesion.textContent).toContain(mensaje);
  expect(menu.resena.hidden).toBe(true);
  expect(menu.contrasena.value).toBe('');
  expect(menu.operaciones('IniciarSesionSitio')).toHaveLength(1);
});

test('C04-CA-02 reconcilia un login incierto sin reenviar las credenciales', async () => {
  let lecturas = 0;
  const menu = await preparar({
    IdentidadSitio: () => datos({ yo: ++lecturas === 1 ? null : ana }),
    IniciarSesionSitio: () => Promise.reject(new Error('Red simulada')),
  });
  await ingresar(menu);
  expect(menu.operaciones('IniciarSesionSitio')).toHaveLength(1);
  expect(menu.operaciones('IdentidadSitio')).toHaveLength(2);
  expect(menu.identidad.textContent).toContain('Ana');
  expect(menu.contrasena.value).toBe('');
  expect(menu.resena.hidden).toBe(false);
});

test('C04-CA-03 cursa un único logout y bloquea la publicación mientras está pendiente', async () => {
  const cierre = pendiente<Response>();
  const menu = await preparar({ IdentidadSitio: yoVigente, CerrarSesionSitio: () => cierre.promesa });
  menu.textoResena.value = 'Borrador sin enviar';
  menu.puntajeResena.value = '3';
  const primero = menu.salir.disparar('click');
  const segundo = menu.salir.disparar('click');
  await esperar();
  expect.soft(menu.salir.disabled).toBe(true);
  expect.soft(menu.publicar.disabled).toBe(true);
  const escritura = menu.resena.disparar('submit');
  await esperar();
  expect.soft(menu.operaciones('CerrarSesionSitio').map(({ variables }) => variables)).toEqual([{}]);
  expect.soft(menu.operaciones('PublicarResenaSitio')).toHaveLength(0);
  cierre.resolver(datos({ logout: true }));
  await Promise.all([primero, segundo, escritura]);
  await esperar();

  expect(menu.acceso.hidden).toBe(false);
  expect(menu.resena.hidden).toBe(true);
  expect(menu.textoResena.value).toBe('Borrador sin enviar');
  expect(menu.puntajeResena.value).toBe('3');
  expect(menu.resenas.textContent).toContain(existente.texto);
});

test.each([
  { caso: 'un false inesperado', responder: () => datos({ logout: false }) },
  { caso: 'una desconexión', responder: () => Promise.reject(new Error('Red simulada')) },
])('C04-CA-03 reconcilia con yo después de $caso', async ({ responder }) => {
  let lecturas = 0;
  const menu = await preparar({
    IdentidadSitio: () => ++lecturas === 1 ? datos({ yo: ana }) : datos({ yo: null }),
    CerrarSesionSitio: responder,
  });
  await menu.salir.disparar('click');
  await esperar();
  expect(menu.operaciones('CerrarSesionSitio')).toHaveLength(1);
  expect(menu.operaciones('IdentidadSitio')).toHaveLength(2);
  expect(menu.estadoSesion.textContent).toMatch(/cierre|cerrar|confirmar/i);
  expect(menu.acceso.hidden).toBe(false);
  expect(menu.resena.hidden).toBe(true);
});

test('C04-CA-03 conserva el estado sin verificar si también falla la reconciliación', async () => {
  let lecturas = 0;
  const menu = await preparar({
    IdentidadSitio: () => ++lecturas === 1 ? datos({ yo: ana }) : json({}, 503),
    CerrarSesionSitio: () => datos({ logout: false }),
  });
  await menu.salir.disparar('click');
  await esperar();

  expect(menu.operaciones('IdentidadSitio')).toHaveLength(2);
  expect(menu.sesion.hidden).toBe(true);
  expect(menu.resena.hidden).toBe(true);
  expect(menu.reintentarSesion.hidden).toBe(false);
  expect(menu.estadoSesion.textContent).toMatch(/sesión|identidad/i);
});

test('C04-CA-04 muestra los históricos y pagina solo al pedir más, en orden y sin duplicados', async () => {
  const primera = [existente, nula, ...pagina(48).slice(0, 18)];
  const ultima = { ...existente, id: '30', texto: 'Última de la página' };
  const menu = await preparar({
    ResenasSitio: ({ variables }) => datos({ resenas: variables.offset === 0 ? primera : [primera[19], ultima] }),
  });
  expect(menu.operaciones('ResenasSitio').map(({ variables }) => variables)).toEqual([{ offset: 0, limit: 20 }]);
  expect(menu.resenas.children).toHaveLength(20);
  expect(menu.resenas.children[0].textContent).toContain(existente.texto);
  expect(menu.resenas.children[1].textContent).not.toMatch(/null|undefined|1970|★/);
  expect(menu.siguienteResena.hidden).toBe(false);

  await menu.siguienteResena.disparar('click');
  await esperar();
  expect(menu.operaciones('ResenasSitio')[1].variables).toEqual({ offset: 20, limit: 20 });
  expect(menu.resenas.children).toHaveLength(21);
  expect(menu.resenas.children.at(-1)?.textContent).toContain(ultima.texto);
  expect(menu.siguienteResena.hidden).toBe(true);
});

test('C04-CA-04 distingue falla inicial, página vacía y recuperación', async () => {
  let fallar = true;
  const menu = await preparar({
    ResenasSitio: () => fallar ? datos({ resenas: null }) : datos({ resenas: [] }),
  });
  expect.soft(menu.estadoResenas.textContent).toMatch(/no se pud|no es válid|error/i);
  expect.soft(menu.resenas.textContent).not.toMatch(/todavía no hay/i);
  fallar = false;
  await menu.siguienteResena.disparar('click');
  await esperar();
  expect(menu.operaciones('ResenasSitio').map(({ variables }) => variables.offset)).toEqual([0, 0]);
  expect(menu.resenas.textContent).toMatch(/no hay reseñas/i);
});

test('C04-CA-04 preserva la página anterior y reintenta la continuación', async () => {
  let fallar = true;
  const menu = await preparar({
    ResenasSitio: ({ variables }) => variables.offset === 0 ? datos({ resenas: pagina(100) }) :
      fallar ? error('INTERNAL_SERVER_ERROR', 'Ocurrió un error interno.') : datos({ resenas: [existente] }),
  });
  const anterior = menu.resenas.textContent;
  await menu.siguienteResena.disparar('click');
  await esperar();
  expect.soft(menu.resenas.textContent).toBe(anterior);
  expect.soft(menu.estadoResenas.textContent).toMatch(/no se pud|error/i);
  fallar = false;
  await menu.siguienteResena.disparar('click');
  await esperar();
  expect(menu.operaciones('ResenasSitio').map(({ variables }) => variables.offset)).toEqual([0, 20, 20]);
  expect(menu.resenas.children).toHaveLength(21);
});

test('C04-CA-04 nunca solicita una página más allá de offset 10000', async () => {
  const menu = await preparar({ ResenasSitio: ({ variables }) => datos({
    resenas: Number(variables.offset) <= 10000 ? pagina(50) : [],
  }) });
  for (let i = 0; i < 500; i++) {
    await menu.siguienteResena.disparar('click');
    if (!menu.operaciones('ResenasSitio').length) break;
  }
  await esperar();

  expect(menu.operaciones('ResenasSitio')).toHaveLength(501);
  expect(menu.operaciones('ResenasSitio').at(-1)?.variables.offset).toBe(10000);
  expect(menu.siguienteResena.hidden).toBe(true);
  expect(menu.estadoResenas.textContent).toMatch(/parcial|límite/i);
});

test.each([
  { texto: 'é', puntaje: '1' },
  { texto: ' ' + '☕️'.repeat(249) + '🚀', puntaje: '5' },
])('C04-CA-05 publica los límites Unicode sin transformar texto ni puntaje', async ({ texto, puntaje }) => {
  const menu = await preparar({ IdentidadSitio: yoVigente });
  await publicar(menu, texto, puntaje);
  expect(menu.operaciones('PublicarResenaSitio').map(({ variables }) => variables)).toEqual([{ texto, puntaje: Number(puntaje) }]);
  expect(menu.operaciones('ResenasSitio').map(({ variables }) => variables.offset)).toEqual([0, 0]);
  expect(menu.textoResena.value).toBe('');
});

test.each([
  { caso: 'blancos', texto: ' \n\t ', puntaje: '4' },
  { caso: '501 puntos de código', texto: '🚀'.repeat(501), puntaje: '5' },
  { caso: 'puntaje fuera de rango', texto: 'Reseña', puntaje: '6' },
  { caso: 'puntaje fraccionario', texto: 'Reseña', puntaje: '2.5' },
])('C04-CA-05 no envía $caso y conserva la entrada', async ({ texto, puntaje }) => {
  const menu = await preparar({ IdentidadSitio: yoVigente });
  await publicar(menu, texto, puntaje);
  expect.soft(menu.operaciones('PublicarResenaSitio')).toHaveLength(0);
  expect.soft(menu.red.mock.calls.some(([ruta, init]) => ruta === '/api/comentarios' && init?.method === 'POST')).toBe(false);
  expect.soft(menu.textoResena.value).toBe(texto);
  expect(menu.estadoResena.textContent).toMatch(/texto|puntaje|puntuación|reseña/i);
});

test('C04-CA-05 descarta una página antigua al confirmar una sola publicación', async () => {
  const vieja = pendiente<Response>();
  const alta = pendiente<Response>();
  const nueva = { ...existente, id: '102', autor: ana.usuario, texto: 'Nueva reseña', puntaje: 5 };
  let cargas = 0;
  const menu = await preparar({
    IdentidadSitio: yoVigente,
    ResenasSitio: ({ variables }) => variables.offset === 20 ? vieja.promesa :
      datos({ resenas: ++cargas === 1 ? pagina(100) : [nueva] }),
    PublicarResenaSitio: () => alta.promesa,
  });
  const continuacion = menu.siguienteResena.disparar('click');
  await esperar();
  menu.textoResena.value = nueva.texto!;
  const primero = menu.resena.disparar('submit');
  const segundo = menu.resena.disparar('submit');
  await esperar();
  expect.soft(menu.publicar.disabled).toBe(true);
  expect.soft(menu.salir.disabled).toBe(true);
  alta.resolver(datos({ crearResena: nueva }));
  await Promise.all([primero, segundo]);
  await esperar();
  vieja.resolver(datos({ resenas: pagina(80) }));
  await continuacion;
  await esperar();

  expect(menu.operaciones('PublicarResenaSitio')).toHaveLength(1);
  expect(menu.operaciones('ResenasSitio').map(({ variables }) => variables.offset)).toEqual([0, 20, 0]);
  expect(menu.resenas.children).toHaveLength(1);
  expect(menu.resenas.textContent).toContain(nueva.texto);
  expect(menu.estadoResena.textContent).toMatch(/publicad|gracias/i);
});

test('C04-CA-05 un fallo de refresco mantiene la reseña confirmada como éxito y la lista previa', async () => {
  let lecturas = 0;
  const menu = await preparar({
    IdentidadSitio: yoVigente,
    ResenasSitio: () => ++lecturas === 1 ? datos({ resenas: [existente] }) : json({}, 503),
  });
  await publicar(menu);
  expect.soft(menu.estadoResena.textContent).toMatch(/publicad|gracias/i);
  expect.soft(menu.estadoResenas.textContent).toMatch(/no se pud|error/i);
  expect(menu.resenas.textContent).toContain(existente.texto);
  expect(menu.textoResena.value).toBe('');
});

test('C04-CA-06 una sesión vencida permite volver a entrar con el mismo borrador, sin reenviar', async () => {
  const menu = await preparar({
    IdentidadSitio: yoVigente,
    PublicarResenaSitio: () => error('UNAUTHENTICATED', 'Necesitás iniciar sesión.'),
  });
  await publicar(menu, '  Borrador con sesión vencida  ', '3');
  expect.soft(menu.acceso.hidden).toBe(false);
  expect.soft(menu.resena.hidden).toBe(true);
  expect.soft(menu.estadoResena.textContent).toContain('Necesitás iniciar sesión.');
  expect(menu.textoResena.value).toBe('  Borrador con sesión vencida  ');

  await ingresar(menu);
  expect(menu.resena.hidden).toBe(false);
  expect(menu.textoResena.value).toBe('  Borrador con sesión vencida  ');
  expect(menu.puntajeResena.value).toBe('3');
  expect(menu.operaciones('PublicarResenaSitio')).toHaveLength(1);
});

test.each([
  { caso: 'rechazo de dominio', responder: () => error('BAD_USER_INPUT', 'Texto inválido.'), incierto: false },
  { caso: 'datos parciales', responder: () => error('BAD_USER_INPUT', 'Texto inválido.', { crearResena: existente }), incierto: false },
  { caso: 'respuesta incompleta', responder: () => datos({ crearResena: { id: '51' } }), incierto: true },
  { caso: 'fallo HTTP', responder: () => json({}, 503), incierto: true },
  { caso: 'fallo de red', responder: () => Promise.reject(new Error('Red simulada')), incierto: true },
])('C04-CA-06 conserva texto y puntaje cuando recibe $caso', async ({ responder, incierto }) => {
  const menu = await preparar({ IdentidadSitio: yoVigente, PublicarResenaSitio: responder });
  const texto = '  Borrador original  ';
  await publicar(menu, texto, '2');

  expect.soft(menu.operaciones('PublicarResenaSitio')).toHaveLength(1);
  expect.soft(menu.textoResena.value).toBe(texto);
  expect.soft(menu.puntajeResena.value).toBe('2');
  expect.soft(menu.publicar.disabled).toBe(false);
  expect.soft(menu.operaciones('ResenasSitio')).toHaveLength(1);
  expect.soft(menu.resenas.textContent).toContain(existente.texto);
  expect(menu.estadoResena.textContent).toMatch(incierto ? /no se pudo confirmar.*verific/i : /Texto inválido/);
});

test('C04-CA-07 el módulo público usa operaciones nombradas de C01 y conserva el inventario de pedido', async () => {
  const menu = await preparar();
  const mesa = menu.mesa.children.find(nodo => nodo.getAttribute('value') === '104');
  expect(mesa?.textContent).toBe('Mesa 4');
  await ingresar(menu);
  await publicar(menu);
  await menu.salir.disparar('click');
  await esperar();

  expect(menu.operaciones('IdentidadSitio')).toHaveLength(1);
  expect(menu.operaciones('IniciarSesionSitio')).toHaveLength(1);
  expect(menu.operaciones('PublicarResenaSitio')).toHaveLength(1);
  expect(menu.operaciones('CerrarSesionSitio')).toHaveLength(1);
  expect(menu.operaciones('ResenasSitio')).toHaveLength(2);
  expect(menu.red.mock.calls.every(([ruta, init]) =>
    ruta === '/graphql' && init?.credentials === 'same-origin' && init?.method === 'POST',
  )).toBe(true);
  expect(menu.mesa.children.find(nodo => nodo.getAttribute('value') === '104')?.textContent).toBe('Mesa 4');
});
