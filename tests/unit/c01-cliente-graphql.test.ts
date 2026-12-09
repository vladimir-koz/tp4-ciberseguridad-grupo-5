import { afterEach, beforeEach, expect, test, vi } from 'vitest';

type Operacion = Readonly<{ operationName: string; query: string }>;
type ValorJSON = null | boolean | number | string | ValorJSON[] | ObjetoJSON;
type ObjetoJSON = { [clave: string]: ValorJSON };
type ErrorConsulta = {
  tipo: 'graphql' | 'http' | 'respuesta_invalida' | 'red' | 'solicitud_invalida';
  codigo: string;
  mensaje: string;
  ruta: (string | number)[] | null;
};
type ResultadoConsulta =
  | { ok: true; status: number; data: ObjetoJSON; errores: [] }
  | { ok: false; status: number | null; data: ObjetoJSON | null; errores: ErrorConsulta[] };
type ModuloCliente = {
  consultar: (operacion: Operacion, variables?: ObjetoJSON) => Promise<ResultadoConsulta>;
};

const identidad = { operationName: 'IdentidadActual', query: 'query IdentidadActual { yo { usuario } }' };
const fetchSimulado = vi.fn<typeof fetch>();

function importarCliente() {
  return vi.importActual<ModuloCliente>('../../src/public/js/graphql.js');
}

function respuestaJson(cuerpo: ObjetoJSON, status = 200, tipo = 'application/json; charset=utf-8') {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': tipo } });
}

beforeEach(() => {
  fetchSimulado.mockReset();
  vi.stubGlobal('fetch', fetchSimulado);
});
afterEach(() => vi.unstubAllGlobals());

test('C01-CA-01 normaliza errores con HTTP 200 y fallos de red sin perder estado', async () => {
  const { consultar } = await importarCliente();
  const mensajePublico = '<b>La cantidad debe estar entre 1 y 20.</b>';
  fetchSimulado
    .mockResolvedValueOnce(respuestaJson({
      data: null,
      errors: [{ message: mensajePublico, path: ['yo'], extensions: { code: 'BAD_USER_INPUT' } }],
    }))
    .mockRejectedValueOnce(new TypeError('ECONNRESET: detalle de red'));

  const estadoAnterior = { carrito: [{ productoId: 'p1', cantidad: 2 }] };
  let estado: ObjetoJSON = estadoAnterior;
  const feedback = { textContent: '' };
  function aplicarResultado(resultado: ResultadoConsulta): void {
    if (resultado.ok) {
      estado = resultado.data;
      return;
    }
    feedback.textContent = resultado.errores[0].mensaje;
  }

  const errorGraphQL = await consultar(identidad);
  expect(errorGraphQL).toStrictEqual({
    ok: false,
    status: 200,
    data: null,
    errores: [{ tipo: 'graphql', codigo: 'BAD_USER_INPUT', mensaje: mensajePublico, ruta: ['yo'] }],
  });
  aplicarResultado(errorGraphQL);
  expect(feedback.textContent).toBe(mensajePublico);
  expect(estado).toBe(estadoAnterior);

  const errorDeRed = await consultar(identidad);
  expect(errorDeRed).toStrictEqual({
    ok: false,
    status: null,
    data: null,
    errores: [{ tipo: 'red', codigo: 'ERROR_RED', mensaje: 'No se pudo conectar con el servidor.', ruta: null }],
  });
  aplicarResultado(errorDeRed);
  expect(feedback.textContent).toBe('No se pudo conectar con el servidor.');
  expect(estado).toBe(estadoAnterior);
  expect(fetchSimulado).toHaveBeenCalledTimes(2);
});

test('C01-CA-02 envía un POST con operación nombrada, variables y credenciales del mismo origen', async () => {
  const { consultar } = await importarCliente();
  const operacion = Object.freeze({
    operationName: 'BuscarProductos',
    query: 'query BuscarProductos($texto: String = "") { productos(filtro: { texto: $texto }) { id } }',
  });
  const variables = Object.freeze({ texto: '"Colombia" { mediano }\nTaza' });
  fetchSimulado
    .mockResolvedValueOnce(respuestaJson({ data: { productos: [] } }))
    .mockResolvedValueOnce(respuestaJson({ data: { productos: [] } }));

  await consultar(operacion, variables);
  await consultar(operacion);

  expect(fetchSimulado).toHaveBeenCalledTimes(2);
  for (const [indice, variablesEnviadas] of [variables, {}].entries()) {
    const [url, opciones] = fetchSimulado.mock.calls[indice];
    expect(url).toBe('/graphql');
    expect(opciones).toMatchObject({ method: 'POST', credentials: 'same-origin', redirect: 'error' });
    const cabeceras = new Headers(opciones?.headers);
    expect(cabeceras.get('Content-Type')).toBe('application/json');
    expect(cabeceras.get('Accept')).toBe('application/json, application/graphql-response+json');
    expect(typeof opciones?.body).toBe('string');
    expect(JSON.parse(String(opciones?.body))).toStrictEqual({ ...operacion, variables: variablesEnviadas });
  }
});

test('C01-CA-03 devuelve datos válidos y conserva datos parciales con errores', async () => {
  const { consultar } = await importarCliente();
  const operacionParcial = {
    operationName: 'IdentidadParcial',
    query: 'query IdentidadParcial { yo { usuario nombrePublico: nombre nombrePrivado: nombre } }',
  };
  const data = { yo: { usuario: 'cliente', nombrePublico: null, nombrePrivado: null } };
  fetchSimulado
    .mockResolvedValueOnce(respuestaJson({ data: { yo: null } }, 200, 'application/graphql-response+json; charset=utf-8'))
    .mockResolvedValueOnce(respuestaJson({
      data,
      errors: [
        { message: 'No tenés permisos para esta operación.', path: ['yo', 'nombrePrivado'], extensions: { code: 'FORBIDDEN' } },
        { message: 'Necesitás iniciar sesión.', path: ['yo', 'nombrePublico'], extensions: { code: 'UNAUTHENTICATED' } },
      ],
    }));

  await expect(consultar(identidad)).resolves.toStrictEqual({
    ok: true, status: 200, data: { yo: null }, errores: [],
  });
  await expect(consultar(operacionParcial)).resolves.toStrictEqual({
    ok: false,
    status: 200,
    data,
    errores: [
      { tipo: 'graphql', codigo: 'FORBIDDEN', mensaje: 'No tenés permisos para esta operación.', ruta: ['yo', 'nombrePrivado'] },
      { tipo: 'graphql', codigo: 'UNAUTHENTICATED', mensaje: 'Necesitás iniciar sesión.', ruta: ['yo', 'nombrePublico'] },
    ],
  });
});

test('C01-CA-04 conserva errores GraphQL en HTTP 400 y normaliza los rechazos HTTP', async () => {
  const { consultar } = await importarCliente();
  const mensajeValidacion = 'El documento GraphQL no es válido para el esquema.';
  const mensajeCosto = 'La consulta supera el costo máximo permitido.';
  const mensajeTamano = 'La solicitud supera el límite de tamaño.';
  const casos = [
    {
      respuesta: respuestaJson(
        { errors: [{ message: mensajeValidacion, extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }] },
        400, 'application/graphql-response+json; charset=utf-8',
      ),
      status: 400, tipo: 'graphql', codigo: 'GRAPHQL_VALIDATION_FAILED', mensaje: mensajeValidacion,
    },
    {
      respuesta: respuestaJson({ errors: [{ message: mensajeCosto, extensions: { code: 'TOO_MANY_REQUESTS' } }] }, 400),
      status: 400, tipo: 'graphql', codigo: 'TOO_MANY_REQUESTS', mensaje: mensajeCosto,
    },
    {
      respuesta: respuestaJson({ error: mensajeTamano }, 413),
      status: 413, tipo: 'http', codigo: 'HTTP_ERROR', mensaje: mensajeTamano,
    },
    {
      respuesta: new Response('<html>Detalle técnico</html>', { status: 503, headers: { 'Content-Type': 'text/html' } }),
      status: 503, tipo: 'http', codigo: 'HTTP_ERROR', mensaje: 'No se pudo completar la solicitud.',
    },
  ];

  for (const { respuesta, status, tipo, codigo, mensaje } of casos) {
    fetchSimulado.mockResolvedValueOnce(respuesta);
    await expect(consultar(identidad)).resolves.toStrictEqual({
      ok: false, status, data: null, errores: [{ tipo, codigo, mensaje, ruta: null }],
    });
  }
});

test('C01-CA-05 controla respuestas inválidas y oculta detalles privados', async () => {
  const { consultar } = await importarCliente();
  const invalidas = [
    new Response('{"data":{"yo":null}}', { headers: { 'Content-Type': 'text/html' } }),
    new Response('{', { headers: { 'Content-Type': 'application/json' } }),
    new Response(null, { headers: { 'Content-Type': 'application/json' } }),
    new Response('[]', { headers: { 'Content-Type': 'application/json' } }),
    respuestaJson({ data: null }),
    respuestaJson({ data: { yo: null }, errors: [] }),
    respuestaJson({ data: { yo: null }, errors: [{ message: ' ' }] }),
  ];
  for (const respuesta of invalidas) {
    fetchSimulado.mockResolvedValueOnce(respuesta);
    await expect(consultar(identidad)).resolves.toStrictEqual({
      ok: false,
      status: 200,
      data: null,
      errores: [{
        tipo: 'respuesta_invalida', codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La respuesta del servidor no es válida.', ruta: null,
      }],
    });
  }

  const casos = [
    { codigoServidor: 'INTERNAL_SERVER_ERROR', codigo: 'INTERNAL_SERVER_ERROR', mensaje: 'Ocurrió un error interno.' },
    { codigoServidor: 'ERROR_PRIVADO', codigo: 'GRAPHQL_ERROR', mensaje: 'No se pudo completar la operación.' },
  ];
  for (const { codigoServidor, codigo, mensaje } of casos) {
    fetchSimulado.mockResolvedValueOnce(respuestaJson({
      errors: [{
        message: 'SELECT detalle_privado',
        path: ['yo', -1],
        locations: [{ line: 1, column: 10 }],
        extensions: { code: codigoServidor, stacktrace: ['traza interna'], sql: 'detalle de consulta' },
      }],
    }));
    await expect(consultar(identidad)).resolves.toStrictEqual({
      ok: false, status: 200, data: null, errores: [{ tipo: 'graphql', codigo, mensaje, ruta: null }],
    });
  }
});

test('C01-CA-06 rechaza descriptores y variables inválidos antes de fetch', async () => {
  const { consultar } = await importarCliente();
  const ciclo: ObjetoJSON = {};
  ciclo.ciclo = ciclo;
  const casos: { operacion: unknown; variables?: unknown }[] = [
    { operacion: { query: identidad.query } },
    { operacion: { ...identidad, operationName: '9Identidad' } },
    { operacion: { ...identidad, query: ' \n ' } },
    { operacion: identidad, variables: [] },
    { operacion: identidad, variables: null },
    { operacion: identidad, variables: ciclo },
    { operacion: identidad, variables: { numero: 1n } },
  ];

  for (const { operacion, variables } of casos) {
    await expect(consultar(operacion as Operacion, variables as ObjetoJSON | undefined)).resolves.toStrictEqual({
      ok: false,
      status: null,
      data: null,
      errores: [{
        tipo: 'solicitud_invalida', codigo: 'SOLICITUD_INVALIDA',
        mensaje: 'La solicitud GraphQL no es válida.', ruta: null,
      }],
    });
  }
  expect(fetchSimulado).not.toHaveBeenCalled();
});

test('C01-CA-07 exporta consultar y la excepción de imágenes, sin efectos al cargar', async () => {
  vi.resetModules();
  const modulo = await importarCliente();

  expect('document' in globalThis).toBe(false);
  expect(Object.keys(modulo).sort()).toStrictEqual(['consultar', 'subirImagen']);
  expect(modulo.consultar).toBeTypeOf('function');
  expect(fetchSimulado).not.toHaveBeenCalled();
});
