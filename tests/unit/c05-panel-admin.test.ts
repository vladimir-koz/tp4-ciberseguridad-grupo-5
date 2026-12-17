import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { buildSchema, getOperationAST, parse, separateOperations, validate } from 'graphql';
import { afterEach, expect, test, vi } from 'vitest';
import { calcularCosto, contarAlias, limiteDeProfundidad } from '../../src/graphql/seguridad';
import { prepararDOMAdmin, type ElementoAdmin } from '../fixtures/dom-admin';

type Solicitud = { operationName: string; query: string; variables: Record<string, unknown> };
type Responder = (solicitud: Solicitud) => Response | Promise<Response>;
type Identidad = { id: string; usuario: string; rol: string; nombre: string | null };
const html = readFileSync('src/public/admin.html', 'utf8');
const actor = { id: '7', usuario: 'admin_c05', rol: 'ADMIN', nombre: 'Operadora C05' };
const clienta = { id: '8', usuario: 'cliente_c05', rol: 'CLIENTE', nombre: null };
const literal = 'Café <em>de prueba</em>';
const fecha = '2026-12-09T17:38:50.000Z';
const producto = {
  id: '51', nombre: literal, tipo: 'espresso', variedad: 'Colombia', tamanio: 'Mediano', gramosCafe: 20,
  descripcion: null, precioBase: '10.10', precioPorGramo: '0.07', precio: null,
};
const token = 'ab'.repeat(32);
const archivo = new File([new Uint8Array([1, 2, 3])], 'c05.png', { type: 'image/png' });
const rutaImagen = '/uploads/123e4567-e89b-12d3-a456-426614174000.png';
const imagenSubida = { mensaje: 'Archivo subido.', url: rutaImagen, tipo: 'image/png', bytes: 3 };
const json = (valor: unknown, status = 200) => Response.json(valor, { status });
const datos = (data: Record<string, unknown>) => json({ data });
const fallo = (code: string, message: string, data: unknown = null) => json({ data, errors: [{ message, extensions: { code } }] });
const esperar = () => vi.advanceTimersByTimeAsync(0);

const pedido = (id: number) => ({
  id: String(id), cliente: id % 2 ? null : literal, estado: 'PENDIENTE', total: 2500, creadoEn: fecha,
  mesa: id % 2 ? null : { numero: 4 },
});

function diferida() {
  let resolver!: (res: Response) => void;
  const promesa = new Promise<Response>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

function lectorArchivo() {
  return class {
    result: string | null = null;
    onload?: (evento: unknown) => void;
    private oyentes: Array<(evento: unknown) => void> = [];
    addEventListener(tipo: string, oyente: (evento: unknown) => void) {
      if (tipo === 'load') this.oyentes.push(oyente);
    }
    readAsDataURL() {
      queueMicrotask(() => {
        this.result = 'data:image/png;base64,AQID';
        const evento = { target: this };
        this.onload?.(evento);
        for (const oyente of this.oyentes) oyente(evento);
      });
    }
  };
}

async function preparar(opciones: {
  yo?: Identidad | null;
  total?: number;
  vista?: string;
  responder?: Record<string, Responder>;
  subir?: (numero: number) => Response;
} = {}) {
  vi.resetModules();
  vi.useFakeTimers();
  const documento = prepararDOMAdmin(html);
  const identidad = opciones.yo === undefined ? actor : opciones.yo;
  const total = opciones.total ?? 24;
  const solicitudes: Solicitud[] = [];
  const subidas: RequestInit[] = [];
  const visitas: string[] = [];
  const facturacion = { facturado: '9007199254742099.07', pedidos: String(total) };
  const sinUsuarios = { usuarios: [] };
  const sinPedidos = { pedidos: [] };
  const red = vi.fn(async (ruta: string, init?: RequestInit) => {
    visitas.push(ruta);
    if (ruta === '/graphql') {
      const solicitud = JSON.parse(String(init?.body)) as Solicitud;
      solicitudes.push(solicitud);
      const respuesta = opciones.responder?.[solicitud.operationName];
      if (respuesta) return respuesta(solicitud);
      const { offset, limit } = solicitud.variables;
      switch (solicitud.operationName) {
        case 'IdentidadAdmin': return datos({ yo: identidad });
        case 'LoginAdmin': return datos({ login: actor });
        case 'LogoutAdmin': return datos({ logout: true });
        case 'ResumenAdmin': return datos({ facturacion, masVendido: { nombre: literal }, cantidadVendidaPorTipo: [{ tipo: 'espresso', unidades: '9007199254742099' }] });
        case 'TotalPedidosAdmin': return datos({ facturacion: { pedidos: String(total) } });
        case 'PedidosAdmin': {
          const primero = Number(offset ?? 0);
          const cantidad = Math.max(0, Math.min(Number(limit ?? 20), total - primero));
          return datos({ pedidos: Array.from({ length: cantidad }, (_, indice) => pedido(primero + indice + 1)) });
        }
        case 'DetallePedidoAdmin': return datos({ pedido: {
          ...pedido(Number(solicitud.variables.id)), items: [{ producto: { nombre: literal }, cantidad: 2, subtotal: 1234 }],
        } });
        case 'EstadoPedidoAdmin': return datos({ cambiarEstadoPedido: { id: solicitud.variables.id, estado: solicitud.variables.estado } });
        case 'ProductosAdmin': return datos({ productosAdmin: [producto] });
        case 'VariedadesParaAdmin': return datos({ variedadesAdmin: [{ nombre: 'Colombia' }, { nombre: 'Brasil' }] });
        case 'AltaProductoAdmin': return datos({ crearProducto: { id: '52' } });
        case 'EditarProductoAdmin': return datos({ actualizarProducto: { id: producto.id } });
        case 'BajaProductoAdmin': return datos({ desactivarProducto: { id: producto.id, activo: false } });
        case 'IndicadoresReportesAdmin': return datos({
          facturacion, ticketPromedio: { promedio: '125.12345' }, masVendido: { nombre: literal, unidades: '9007199254742099' },
        });
        case 'VentasPorVariedadAdmin': return datos({ ventasPorVariedad: [{
          variedad: solicitud.variables.variedad, nombre: literal, unidades: '9007199254742099', total: '9007199254742099.07',
        }] });
        case 'ReporteOrigenAdmin': return datos({ reportePorOrigen: [{ origen: 'Colombia', unidades: 3, facturado: 15720 }] });
        case 'UsuariosAdmin': return datos({ usuariosPaginados: [actor, clienta] });
        case 'RolUsuarioAdmin': return datos({ cambiarRol: { id: clienta.id, rol: solicitud.variables.rol } });
        case 'ContrasenaAdmin': return datos({ cambiarContrasenaPropia: true });
        case 'ResenasAdmin': return datos({ resenas: [
          { id: '8', autor: null, texto: null, puntaje: null, creadaEn: null },
          { id: '7', autor: literal, texto: literal, puntaje: 4, creadaEn: fecha },
        ] });
        case 'EliminarResenaAdmin': return datos({ eliminarResena: true });
        case 'ConexionAdmin': return datos({ probarConexion: false });
        case 'TokenImagenAdmin': return datos({ csrfTokenImagenes: token });
      }
      throw new Error('Operación inesperada: ' + solicitud.operationName);
    }
    if (ruta === '/api/admin/imagenes') {
      subidas.push(init ?? {});
      return opciones.subir?.(subidas.length) ?? json(imagenSubida, 201);
    }

    // Respuestas de la frontera legada para que la base RED pueda montar su UI.
    if (ruta === '/api/auth/yo') {
      return identidad ? json({ usuario: { ...identidad, username: identidad.usuario, rol: identidad.rol.toLowerCase() } })
        : json({ error: 'Necesitás iniciar sesión.' }, 401);
    }
    if (ruta === '/api/csrf-token') return json({ token });
    if (ruta === '/api/auth/login') return json({ usuario: { ...actor, username: actor.usuario, rol: 'admin' } });
    if (ruta === '/api/auth/logout') return json({ mensaje: 'Sesión cerrada.' });
    if (ruta === '/api/reportes/facturacion') return json(facturacion);
    if (ruta === '/api/reportes/mas-vendido') return json({ producto: { nombre: literal, unidades: '3' } });
    if (ruta === '/api/reportes/ticket-promedio') return json({ promedio: '125.12345' });
    if (ruta === '/api/reportes/cantidad-vendida') return json({ cantidadVendida: { espresso: 3 } });
    if (ruta.startsWith('/api/reportes/ventas-por-variedad')) return json({ ventas: [] });
    if (ruta === '/api/admin/usuarios') return json(sinUsuarios);
    if (ruta === '/api/pedidos') return json(sinPedidos);
    if (ruta === '/api/productos') return json({ productos: [{ ...producto, precio: 10.10 }] });
    if (ruta === '/api/admin/subir-archivo') return json(imagenSubida, 201);
    if (ruta === '/api/admin/probar-conexion') return json({ comando: 'ping de fixture', salida: 'Salida de fixture' });
    return json({ error: 'Ruta de fixture sin operación' }, 404);
  });

  const location = { search: opciones.vista ? '?vista=' + encodeURIComponent(opciones.vista) : '' };
  vi.stubGlobal('document', documento);
  vi.stubGlobal('window', { document: documento, location, confirm: () => true });
  vi.stubGlobal('location', location);
  vi.stubGlobal('fetch', red);
  vi.stubGlobal('FileReader', lectorArchivo());
  vi.stubGlobal('alert', vi.fn());
  vi.stubGlobal('confirm', vi.fn(() => true));
  await vi.importActual('../../src/public/js/admin.js');
  await esperar();

  function nodo(selector: string) {
    const elemento = documento.querySelector(selector);
    expect(elemento, 'No se encontró ' + selector).not.toBeNull();
    return elemento!;
  }
  async function disparar(selector: string, evento = 'click') {
    const disparo = await nodo(selector).disparar(evento);
    await esperar();
    return disparo;
  }
  function boton(contenedor: ElementoAdmin, etiqueta: RegExp) {
    const elemento = contenedor.querySelectorAll('button, a').find(item =>
      etiqueta.test(item.getAttribute('aria-label') ?? item.textContent));
    expect(elemento, 'Falta el control ' + etiqueta).toBeDefined();
    return elemento!;
  }
  return {
    documento, nodo, disparar, boton, subidas, visitas, solicitudes,
    operaciones: (nombre: string) => solicitudes.filter(peticion => peticion.operationName === nombre),
    tab: (vista: string) => disparar(`button[data-vista="${vista}"]`),
  };
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function ids(tabla: ElementoAdmin): string[] {
  return tabla.querySelectorAll('tbody tr').map(fila => fila.querySelector('td')?.textContent.match(/\d+/)?.[0] ?? '');
}

test('C05-CA-01 los últimos cinco se leen al final de la cola F06 y se muestran del más nuevo al más viejo', async () => {
  const panel = await preparar();
  expect(panel.operaciones('ResumenAdmin')).not.toHaveLength(0);
  expect(panel.operaciones('PedidosAdmin')).toEqual(expect.arrayContaining([
    expect.objectContaining({ variables: { limit: 5, offset: 19 } }),
  ]));
  expect(ids(panel.nodo('#tabla-ultimos'))).toEqual(['24', '23', '22', '21', '20']);
  expect(panel.nodo('#tabla-ultimos').textContent).toMatch(/Mesa\s*4/i);
  expect(panel.nodo('#tabla-ultimos').textContent).toMatch(/retiro|retirar/i);
  expect(panel.operaciones('PedidosAdmin').every(({ query }) => !/\bitems\b/.test(query))).toBe(true);
});

test.each([{ total: 10050, parcial: false }, { total: 10051, parcial: true }])(
  'C05-CA-01 aplica el borde de S28 con $total pedidos', async ({ total, parcial }) => {
    const panel = await preparar({ total });
    expect(panel.operaciones('PedidosAdmin')).toEqual(expect.arrayContaining([
      expect.objectContaining({ variables: { limit: 50, offset: 10000 } }),
    ]));
    if (parcial) {
      expect(panel.nodo('[data-panel="resumen"]').textContent).toMatch(/límite|alcance|no se (pudo|pueden|puede) verificar|parcial/i);
      expect(ids(panel.nodo('#tabla-ultimos'))).not.toContain('10051');
    } else {
      expect(ids(panel.nodo('#tabla-ultimos'))).toEqual(['10050', '10049', '10048', '10047', '10046']);
    }
  },
);

test('C05-CA-01 sin cabeceras muestra vacío y evita consultas con limit cero', async () => {
  const panel = await preparar({ total: 0 });
  expect(panel.operaciones('ResumenAdmin')).not.toHaveLength(0);
  expect(panel.operaciones('PedidosAdmin').every(({ variables }) => Number(variables.limit) > 0)).toBe(true);
  expect(panel.nodo('#tabla-ultimos').textContent).toMatch(/no hay pedidos|sin pedidos/i);
});

test('C05-CA-01 el detalle solicita items a demanda y una transición confirmada usa F06', async () => {
  const panel = await preparar();
  await panel.tab('pedidos');
  expect(ids(panel.nodo('#tabla-pedidos')).slice(0, 2)).toEqual(['24', '23']);
  const fila = panel.nodo('#tabla-pedidos tbody tr');
  expect(fila.querySelectorAll('option').map(nodo => nodo.value)).toEqual(expect.arrayContaining(['EN_PREPARACION', 'CANCELADO']));
  expect(fila.querySelectorAll('option').map(nodo => nodo.value)).not.toContain('ENTREGADO');
  expect(panel.operaciones('DetallePedidoAdmin')).toHaveLength(0);
  await panel.boton(fila, /detalle|ver pedido/i).disparar('click');
  await esperar();
  expect(panel.operaciones('DetallePedidoAdmin')[0]).toMatchObject({ variables: { id: '24' }, query: expect.stringMatching(/\bitems\b/) });
  expect(panel.nodo('[data-panel="pedidos"]').textContent).toContain(literal);

  const selector = fila.querySelector('select')!;
  selector.value = 'EN_PREPARACION';
  await selector.disparar('change');
  await esperar();
  expect(panel.operaciones('EstadoPedidoAdmin')).toEqual([
    expect.objectContaining({ variables: { id: '24', estado: 'EN_PREPARACION' } }),
  ]);
});

test('C05-CA-02 renueva un token rechazado exactamente una vez y usa la ruta definitiva', async () => {
  const panel = await preparar({
    vista: 'productos',
    subir: numero => numero === 1 ? json({ codigo: 'csrf_invalido', error: 'Token inválido.' }, 403) : json(imagenSubida, 201),
  });
  panel.nodo('#archivo-subida').files = [archivo];
  await panel.disparar('#form-upload', 'submit');
  expect(panel.operaciones('TokenImagenAdmin')).toHaveLength(2);
  expect(panel.subidas).toHaveLength(2);
  expect(panel.subidas.every(solicitud => new Headers(solicitud.headers).get('X-CSRF-Token') === token)).toBe(true);
  expect(panel.visitas).not.toContain('/api/admin/subir-archivo');
  expect(panel.nodo('#upload-feedback').textContent).toContain(rutaImagen);
});

test('C05-CA-02 la emisión rechazada conserva la selección y omite todo envío REST', async () => {
  const panel = await preparar({ vista: 'productos', responder: {
    TokenImagenAdmin: () => fallo('FORBIDDEN', 'Token de fixture rechazado.'),
  } });
  const selector = panel.nodo('#archivo-subida');
  selector.files = [archivo];
  await panel.disparar('#form-upload', 'submit');
  expect(panel.operaciones('TokenImagenAdmin')).toHaveLength(1);
  expect(panel.nodo('#upload-feedback').textContent).toContain('Token de fixture rechazado.');
  expect(panel.visitas.filter(url => url.includes('imagenes') || url.includes('subir-archivo'))).toEqual([]);
  expect(selector.files).toEqual([archivo]);
});

test('C05-CA-02 un token tardío después del cierre no habilita la subida', async () => {
  const pendiente = diferida();
  const panel = await preparar({ vista: 'productos', responder: { TokenImagenAdmin: () => pendiente.promesa } });
  panel.nodo('#archivo-subida').files = [archivo];
  const envio = panel.nodo('#form-upload').disparar('submit');
  try {
    await esperar();
    expect(panel.operaciones('TokenImagenAdmin')).toHaveLength(1);
    await panel.disparar('#btn-logout');
  } finally {
    pendiente.resolver(datos({ csrfTokenImagenes: token }));
    await envio;
    await esperar();
  }
  expect(panel.subidas).toHaveLength(0);
});

test('C05-CA-03 el parámetro de pestaña y el nombre de producto se mantienen fuera del marcado', async () => {
  const panel = await preparar({ vista: literal });
  expect(panel.nodo('button[data-vista="resumen"]').classList.contains('is-active')).toBe(true);
  await panel.tab('productos');
  expect(panel.nodo('#tabla-productos').textContent).toContain(literal);
  expect(panel.nodo('#tabla-productos').querySelector('em')).toBeNull();
});

test('C05-CA-03 el módulo externo carga sin diagnóstico general ni scripts inline', async () => {
  const panel = await preparar({ vista: 'herramientas' });
  const modulos = panel.documento.querySelectorAll('script').filter(script => script.getAttribute('src') === '/js/admin.js');
  expect(modulos).toHaveLength(1);
  expect(modulos[0].getAttribute('type')).toBe('module');
  expect(panel.documento.querySelector('#btn-diagnostico')).toBeNull();
  expect(panel.visitas).not.toContain('/api/_diagnostico');
});

test('C05-CA-03 los documentos de la SPEC validan sus selecciones, profundidad y costo contra el SDL', () => {
  const cambios = 'openspec/changes';
  const activo = `${cambios}/c05-panel-admin/design.md`;
  const diseno = existsSync(activo)
    ? readFileSync(activo, 'utf8')
    : readFileSync(`${cambios}/archive/${readdirSync(`${cambios}/archive`).find(
      (nombre) => /^\d{4}-\d{2}-\d{2}-c05-panel-admin$/.test(nombre),
    )}/design.md`, 'utf8');
  const sdl = buildSchema(readFileSync('src/graphql/schema.graphql', 'utf8'));
  const operaciones = separateOperations(parse(diseno.split('```graphql\n')[1].split('\n```')[0]));
  expect(Object.keys(operaciones)).toHaveLength(23);
  for (const [nombre, documento] of Object.entries(operaciones)) {
    const operacion = getOperationAST(documento, nombre)!;
    const entrada = { esquema: sdl, documento, operacion, variables: {
      limit: 50, offset: 10000, usuario: 'fixture', contrasena: 'fixture', id: '1', estado: 'EN_PREPARACION',
      input: { nombre: 'Fixture', tipo: 'PASTELERIA', precioBase: '10.00' }, variedad: 'Colombia',
      desde: null, hasta: null, rol: 'MOZO', nueva: 'fixture', host: 'localhost',
    } };
    expect(validate(sdl, documento, [limiteDeProfundidad(6)])).toEqual([]);
    expect(validate(sdl, documento)).toEqual([]);
    expect(contarAlias(entrada)).toBe(0);
    expect(calcularCosto(entrada)).toBeLessThanOrEqual(5000);
  }
  expect(operaciones.PedidosAdmin).toBeDefined();
  expect(diseno.match(/query PedidosAdmin[\s\S]*?query DetallePedidoAdmin/)?.[0]).not.toMatch(/\bitems\b/);
});

test('C05-CA-04 la restauración no habilita ni consulta el panel para un rol distinto de ADMIN', async () => {
  const panel = await preparar({ yo: clienta });
  expect.soft(panel.nodo('#vista-panel').hidden).toBe(true);
  expect.soft(panel.nodo('#vista-login').hidden).toBe(false);
  expect(panel.solicitudes.map(({ operationName }) => operationName)).toEqual(['IdentidadAdmin']);
  expect(panel.nodo('#login-feedback').textContent).toMatch(/administrador|admin|permisos/i);
});

test('C05-CA-04 el login conserva las credenciales originales y el formulario evita enviarlas por GET', async () => {
  const panel = await preparar({ yo: null });
  panel.nodo('#login-usuario').value = ' usuario de fixture ';
  panel.nodo('#login-password').value = ' contraseña de fixture ';
  const envio = await panel.disparar('#form-login', 'submit');
  expect.soft(panel.nodo('#form-login').getAttribute('method')?.toLowerCase()).toBe('post');
  expect(envio.defaultPrevented).toBe(true);
  expect(panel.operaciones('LoginAdmin')).toEqual([expect.objectContaining({
    variables: { usuario: ' usuario de fixture ', contrasena: ' contraseña de fixture ' },
  })]);
  expect(panel.nodo('#login-password').value).toBe('');
  expect(panel.nodo('#vista-panel').hidden).toBe(false);
});

test.each([
  ['UNAUTHENTICATED', 'Usuario o contraseña incorrectos.'],
  ['TOO_MANY_REQUESTS', 'Demasiados intentos fallidos.'],
])('C05-CA-04 conserva el mensaje de login %s sin habilitar ADMIN', async (code, mensaje) => {
  const panel = await preparar({ yo: null, responder: { LoginAdmin: () => fallo(code, mensaje) } });
  panel.nodo('#login-usuario').value = 'admin_c05';
  panel.nodo('#login-password').value = 'de prueba';
  await panel.disparar('#form-login', 'submit');
  expect(panel.nodo('#vista-panel').hidden).toBe(true);
  expect(panel.nodo('#login-feedback').textContent).toContain(mensaje);
  expect(panel.nodo('#login-password').value).toBe('');
  expect(panel.operaciones('ResumenAdmin')).toHaveLength(0);
});

test('C05-CA-04 la pérdida de sesión efectiva oculta las proyecciones del panel', async () => {
  const panel = await preparar({ responder: { ResumenAdmin: () => fallo('UNAUTHENTICATED', 'Necesitás iniciar sesión.') } });
  expect(panel.operaciones('ResumenAdmin')).toHaveLength(1);
  expect(panel.nodo('#vista-panel').hidden).toBe(true);
  expect(panel.nodo('#admin-user').textContent).toBe('');
});

test('C05-CA-04 un logout incierto verifica la identidad y no repite la mutación', async () => {
  let consultas = 0;
  const panel = await preparar({ responder: {
    IdentidadAdmin: () => datos({ yo: ++consultas === 1 ? actor : null }),
    LogoutAdmin: () => { throw new Error('Fallo de transporte simulado'); },
  } });
  await panel.disparar('#btn-logout');
  expect(panel.operaciones('LogoutAdmin')).toHaveLength(1);
  expect(panel.operaciones('IdentidadAdmin')).toHaveLength(2);
  expect(panel.nodo('#vista-panel').hidden).toBe(true);
  expect(panel.nodo('#admin-user').textContent).toBe('');
});

test('C05-CA-05 obtiene variedades administrativas y permite editar solo el campo modificado de un histórico', async () => {
  const panel = await preparar({ vista: 'productos' });
  expect(panel.operaciones('VariedadesParaAdmin')).not.toHaveLength(0);
  expect(panel.nodo('#p-variedad').querySelectorAll('option').map(nodo => nodo.value)).toContain('Brasil');
  expect(panel.nodo('#tabla-productos').textContent).toMatch(/precio no disponible/i);
  const fila = panel.nodo('#tabla-productos tbody tr');
  await panel.boton(fila, /editar/i).disparar('click');
  await esperar();
  expect(panel.nodo('#p-precio-base').value).toBe('10.10');
  panel.nodo('#p-descripcion').value = 'Descripción actualizada';
  await panel.disparar('#form-producto', 'submit');
  expect(panel.operaciones('EditarProductoAdmin')).toEqual([expect.objectContaining({
    variables: { id: '51', input: { descripcion: 'Descripción actualizada' } },
  })]);
});

test('C05-CA-05 el alta transmite coeficientes de texto y la baja pide confirmación por ID', async () => {
  const panel = await preparar({ vista: 'productos' });
  panel.nodo('#p-nombre').value = 'Café de fixture';
  panel.nodo('#p-precio-base').value = '10.02';
  panel.nodo('#p-precio-gramo').value = '0.07';
  panel.nodo('#p-gramos').value = '14';
  await panel.disparar('#form-producto', 'submit');
  expect(panel.operaciones('AltaProductoAdmin')).toEqual([expect.objectContaining({
    variables: { input: expect.objectContaining({ nombre: 'Café de fixture', precioBase: '10.02', precioPorGramo: '0.07', gramosCafe: 14 }) },
  })]);

  const fila = panel.nodo('#tabla-productos tbody tr');
  await panel.boton(fila, /borrar|desactivar/i).disparar('click');
  await esperar();
  expect(panel.operaciones('BajaProductoAdmin')).toEqual([expect.objectContaining({ variables: { id: '51' } })]);
});

test('C05-CA-06 conserva los enteros grandes y la fracción del promedio en ARS', async () => {
  const panel = await preparar({ vista: 'reportes' });
  expect(panel.operaciones('IndicadoresReportesAdmin')).not.toHaveLength(0);
  const indicadores = panel.nodo('#kpis-reportes').textContent;
  expect(indicadores).toContain('9.007.199.254.742.099,07');
  expect(indicadores).toContain('125,12345');
  panel.nodo('#reporte-variedad').value = 'Colombia';
  await panel.disparar('#btn-reporte-variedad');
  expect(panel.operaciones('VentasPorVariedadAdmin')[0]?.variables.variedad).toBe('Colombia');
  expect(panel.nodo('#tabla-ventas').textContent).toContain('9.007.199.254.742.099');
});

test('C05-CA-06 el agregado convierte fechas a UTC y deja abierto el extremo que está vacío', async () => {
  const panel = await preparar({ vista: 'reportes' });
  const fechas = panel.nodo('[data-panel="reportes"]').querySelectorAll('input[type="date"]');
  expect(fechas).toHaveLength(2);
  fechas[0].value = '2026-12-01';
  const formulario = fechas[0].closest('form');
  if (formulario) {
    await formulario.disparar('submit');
  } else {
    await panel.boton(fechas[0].closest('.card')!, /consultar|reporte/i).disparar('click');
  }
  await esperar();
  const solicitud = panel.operaciones('ReporteOrigenAdmin')[0];
  expect(solicitud?.variables.desde).toBe('2026-12-01T00:00:00Z');
  expect(solicitud?.variables.hasta ?? null).toBeNull();
  expect(panel.nodo('[data-panel="reportes"]').textContent).toMatch(/15\.720/);
});

test('C05-CA-07 ADMIN solo ofrece cambio de rol ajeno y envía la contraseña propia sin datos de otra cuenta', async () => {
  const panel = await preparar({ vista: 'usuarios' });
  const filas = panel.nodo('#tabla-usuarios').querySelectorAll('tbody tr');
  expect(filas).toHaveLength(2);
  expect(filas[0].querySelector('select')?.disabled ?? true).toBe(true);
  const rol = filas[1].querySelector('select');
  expect(rol).not.toBeNull();
  rol!.value = 'MOZO';
  await rol!.disparar('change');
  await esperar();
  expect(panel.operaciones('RolUsuarioAdmin')).toEqual([expect.objectContaining({ variables: { id: clienta.id, rol: 'MOZO' } })]);

  panel.nodo('#nueva-password').value = ' frase nueva de fixture ';
  await panel.disparar('#form-password', 'submit');
  expect(panel.operaciones('ContrasenaAdmin')).toEqual([expect.objectContaining({
    variables: { nueva: ' frase nueva de fixture ' },
  })]);
  expect(panel.nodo('#nueva-password').value).toBe('');
});

test('C05-CA-07 muestra las reseñas históricas y elimina sin interpretar el texto como HTML', async () => {
  const panel = await preparar({ vista: 'herramientas' });
  expect(panel.operaciones('ResenasAdmin')).not.toHaveLength(0);
  const herramientas = panel.nodo('[data-panel="herramientas"]');
  expect(herramientas.textContent).toContain(literal);
  expect(herramientas.querySelector('em')).toBeNull();
  expect(herramientas.textContent).not.toMatch(/\b(?:undefined|null)\b/);
  const botones = herramientas.querySelectorAll('button').filter(boton => /eliminar|borrar/i.test(boton.textContent));
  expect(botones).toHaveLength(2);
  await botones[0].disparar('click');
  await esperar();
  expect(panel.operaciones('EliminarResenaAdmin')).toEqual([expect.objectContaining({ variables: { id: '8' } })]);
});

test('C05-CA-07 un resultado de conexión false informa falta de respuesta sin mostrar el comando', async () => {
  const panel = await preparar({ vista: 'herramientas' });
  panel.nodo('#conexion-host').value = 'localhost';
  await panel.disparar('#form-conexion', 'submit');
  expect(panel.operaciones('ConexionAdmin')).toEqual([expect.objectContaining({ variables: { host: 'localhost' } })]);
  const mensaje = panel.nodo('#salida-conexion').textContent;
  expect(mensaje).toMatch(/no responde|sin respuesta|no se pudo conectar|no se pudo establecer/i);
  expect(mensaje).not.toMatch(/ping|stderr|Salida de fixture/);
});

test('C05-CA-08 el rechazo con HTTP 200 y datos parciales conserva una venta confirmada', async () => {
  let consultas = 0;
  const panel = await preparar({ vista: 'reportes', responder: {
    VentasPorVariedadAdmin: () => ++consultas === 1
      ? datos({ ventasPorVariedad: [{ variedad: 'Colombia', nombre: 'Confirmada', unidades: '2', total: '1.45' }] })
      : fallo('BAD_USER_INPUT', literal, { ventasPorVariedad: [{ nombre: 'No confirmada' }] }),
  } });
  panel.nodo('#reporte-variedad').value = 'Colombia';
  await panel.disparar('#btn-reporte-variedad');
  const tabla = panel.nodo('#tabla-ventas');
  expect(tabla.textContent).toContain('Confirmada');
  await panel.disparar('#btn-reporte-variedad');
  expect(tabla.textContent).toContain('Confirmada');
  expect(tabla.textContent).not.toContain('No confirmada');
  expect(panel.nodo('#reporte-feedback').textContent).toContain(literal);
  expect(panel.nodo('#reporte-feedback').querySelector('em')).toBeNull();
});

test('C05-CA-08 una respuesta de una variedad desplazada no pisa la consulta posterior', async () => {
  const anterior = diferida();
  const panel = await preparar({ vista: 'reportes', responder: {
    VentasPorVariedadAdmin: ({ variables }) => variables.variedad === 'Colombia' ? anterior.promesa
      : datos({ ventasPorVariedad: [{ variedad: 'Brasil', nombre: 'Vigente', unidades: '1', total: '10.00' }] }),
  } });
  panel.nodo('#reporte-variedad').value = 'Colombia';
  const vieja = panel.nodo('#btn-reporte-variedad').disparar('click');
  try {
    await esperar();
    expect(panel.operaciones('VentasPorVariedadAdmin')).toHaveLength(1);
    panel.nodo('#reporte-variedad').value = 'Brasil';
    await panel.disparar('#btn-reporte-variedad');
    expect(panel.nodo('#tabla-ventas').textContent).toContain('Vigente');
  } finally {
    anterior.resolver(datos({ ventasPorVariedad: [{ variedad: 'Colombia', nombre: 'Obsoleta', unidades: '1', total: '1.00' }] }));
    await vieja;
    await esperar();
  }
  expect(panel.nodo('#tabla-ventas').textContent).toContain('Vigente');
  expect(panel.nodo('#tabla-ventas').textContent).not.toContain('Obsoleta');
});

test('C05-CA-08 no repite un guardado pendiente y conserva el formulario ante el error', async () => {
  const pendiente = diferida();
  const panel = await preparar({ vista: 'productos', responder: { AltaProductoAdmin: () => pendiente.promesa } });
  const nombre = panel.nodo('#p-nombre');
  nombre.value = 'Borrador de fixture';
  const uno = panel.nodo('#form-producto').disparar('submit');
  let dos: Promise<unknown> | undefined;
  try {
    await esperar();
    dos = panel.nodo('#form-producto').disparar('submit');
    await esperar();
    expect(panel.operaciones('AltaProductoAdmin')).toHaveLength(1);
  } finally {
    pendiente.resolver(fallo('BAD_USER_INPUT', 'Guardado rechazado.'));
    await Promise.all([uno, dos]);
    await esperar();
  }
  expect(panel.operaciones('AltaProductoAdmin')).toHaveLength(1);
  expect(nombre.value).toBe('Borrador de fixture');
  expect(panel.nodo('#producto-feedback').textContent).toContain('Guardado rechazado.');
});

test('C05-CA-08 la siguiente página usa offset 20 y permite volver sin perder el orden', async () => {
  const panel = await preparar({ vista: 'usuarios', responder: {
    UsuariosAdmin: ({ variables }) => datos({ usuariosPaginados: Number(variables.offset ?? 0) === 0
      ? Array.from({ length: 20 }, (_, indice) => ({ ...clienta, id: String(indice + 8), usuario: 'cuenta_' + (indice + 8) }))
      : [{ ...clienta, id: '28', usuario: 'cuenta_28' }] }),
  } });
  const vista = panel.nodo('[data-panel="usuarios"]');
  expect(ids(panel.nodo('#tabla-usuarios')).slice(0, 2)).toEqual(['8', '9']);
  await panel.boton(vista, /siguiente|continuar|más usuarios/i).disparar('click');
  await esperar();
  expect(panel.operaciones('UsuariosAdmin').at(-1)?.variables).toEqual({ limit: 20, offset: 20 });
  expect(ids(panel.nodo('#tabla-usuarios'))).toEqual(['28']);
  await panel.boton(vista, /anterior|volver/i).disparar('click');
  await esperar();
  expect(panel.operaciones('UsuariosAdmin').at(-1)?.variables).toEqual({ limit: 20, offset: 0 });
  expect(ids(panel.nodo('#tabla-usuarios')).slice(0, 2)).toEqual(['8', '9']);
});

test('C05-CA-01 un conflicto de transición conserva el estado confirmado y muestra el rechazo', async () => {
  const panel = await preparar({ vista: 'pedidos', responder: {
    EstadoPedidoAdmin: () => fallo('BAD_USER_INPUT', 'La transición de estado no es válida.'),
  } });
  const fila = panel.nodo('#tabla-pedidos tbody tr');
  const selector = fila.querySelector('select');
  expect(selector, 'Falta el control de transición del pedido pendiente').not.toBeNull();
  selector!.value = 'CANCELADO';
  await selector!.disparar('change');
  await esperar();
  expect(panel.operaciones('EstadoPedidoAdmin')).toEqual([expect.objectContaining({
    variables: { id: '24', estado: 'CANCELADO' },
  })]);
  expect(panel.nodo('#tabla-pedidos tbody tr').textContent).toMatch(/pendiente/i);
  expect(panel.nodo('[data-panel="pedidos"]').textContent).toContain('La transición de estado no es válida.');
});

test.each([
  { codigo: 'csrf_invalido', status: 403, intentos: 2 },
  { codigo: 'error_servidor', status: 500, intentos: 1 },
])('C05-CA-02 ante $codigo limita los intentos y conserva el archivo', async ({ codigo, status, intentos }) => {
  const panel = await preparar({ vista: 'productos', subir: () => json({ codigo, error: 'Subida rechazada.' }, status) });
  const entrada = panel.nodo('#archivo-subida');
  entrada.files = [archivo];
  await panel.disparar('#form-upload', 'submit');
  expect(panel.operaciones('TokenImagenAdmin')).toHaveLength(intentos);
  expect(panel.subidas).toHaveLength(intentos);
  expect(entrada.files).toEqual([archivo]);
  expect(panel.nodo('#upload-feedback').textContent).not.toContain(rutaImagen);
});

test('C05-CA-06 un agregado incompatible conserva la tabla del intervalo confirmado', async () => {
  let llamadas = 0;
  const mensaje = 'Ocurrió un error interno.';
  const panel = await preparar({ vista: 'reportes', responder: {
    ReporteOrigenAdmin: () => ++llamadas === 1
      ? datos({ reportePorOrigen: [{ origen: 'Colombia', unidades: 3, facturado: 15720 }] })
      : fallo('INTERNAL_SERVER_ERROR', mensaje),
  } });
  const fechas = panel.nodo('[data-panel="reportes"]').querySelectorAll('input[type="date"]');
  expect(fechas).toHaveLength(2);
  const control = fechas[0].closest('form') ?? panel.boton(fechas[0].closest('.card')!, /consultar|reporte/i);
  const evento = control.tagName === 'FORM' ? 'submit' : 'click';
  fechas[0].value = '2026-12-01';
  fechas[1].value = '2026-12-02';
  await control.disparar(evento);
  await esperar();
  const vista = panel.nodo('[data-panel="reportes"]');
  expect(vista.textContent).toMatch(/15\.720/);
  fechas[1].value = '2026-12-03';
  await control.disparar(evento);
  await esperar();
  expect(panel.operaciones('ReporteOrigenAdmin').at(-1)?.variables).toMatchObject({
    desde: '2026-12-01T00:00:00Z', hasta: '2026-12-03T00:00:00Z',
  });
  expect(vista.textContent).toMatch(/15\.720/);
  expect(vista.textContent).toContain(mensaje);
});
