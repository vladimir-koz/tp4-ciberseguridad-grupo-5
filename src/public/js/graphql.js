const codigosPublicos = new Set([
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'TOO_MANY_REQUESTS',
]);

const mensajesDeProtocolo = new Map([
  ['GRAPHQL_PARSE_FAILED', 'El documento GraphQL tiene errores de sintaxis.'],
  ['GRAPHQL_VALIDATION_FAILED', 'El documento GraphQL no es válido para el esquema.'],
  ['BAD_REQUEST', 'La solicitud GraphQL no es válida.'],
  ['OPERATION_RESOLUTION_FAILURE', 'No se pudo seleccionar la operación GraphQL.'],
  ['PERSISTED_QUERY_NOT_FOUND', 'No se encontró la consulta persistida.'],
  ['PERSISTED_QUERY_NOT_SUPPORTED', 'Las consultas persistidas no están habilitadas.'],
  ['INTERNAL_SERVER_ERROR', 'Ocurrió un error interno.'],
]);

const mensajesHttp = new Map([
  [400, 'Solicitud JSON inválida.'],
  [403, 'Origen no permitido.'],
  [405, 'Método no permitido.'],
  [413, 'La solicitud supera el límite de tamaño.'],
  [415, 'Se requiere application/json.'],
]);

function esObjeto(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function esTexto(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function fallo(status, tipo, codigo, mensaje) {
  return { ok: false, status, data: null, errores: [{ tipo, codigo, mensaje, ruta: null }] };
}

function serializarSolicitud(operacion, variables) {
  if (!esObjeto(operacion) || !esObjeto(variables)) {
    throw new TypeError();
  }

  const { operationName, query } = operacion;
  if (typeof operationName !== 'string' || !/^[_A-Za-z][_0-9A-Za-z]*$/.test(operationName) || !esTexto(query)) {
    throw new TypeError();
  }

  const solicitud = { operationName, query, variables };
  return JSON.stringify(solicitud, function (clave, valor) {
    // JSON.stringify llama a toJSON antes de que podamos comprobar el valor enviado.
    if (this === solicitud && clave === 'variables' && !esObjeto(valor)) {
      throw new TypeError();
    }
    if (valor === undefined || typeof valor === 'function' || typeof valor === 'symbol'
      || (typeof valor === 'number' && !Number.isFinite(valor))) {
      throw new TypeError();
    }
    return valor;
  });
}

async function leerSobre(respuesta) {
  const tipo = respuesta.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();
  if (tipo !== 'application/json' && tipo !== 'application/graphql-response+json') {
    return null;
  }

  try {
    return await respuesta.json();
  } catch {
    return null;
  }
}

function normalizarError({ message, path, extensions }) {
  let codigo = extensions?.code;
  let mensaje = mensajesDeProtocolo.get(codigo);
  if (codigosPublicos.has(codigo)) {
    mensaje = message;
  } else if (mensaje === undefined) {
    codigo = 'GRAPHQL_ERROR';
    mensaje = 'No se pudo completar la operación.';
  }

  const rutaValida = Array.isArray(path) && path.every(
    segmento => typeof segmento === 'string' || (Number.isInteger(segmento) && segmento >= 0),
  );
  return { tipo: 'graphql', codigo, mensaje, ruta: rutaValida ? path : null };
}

export async function consultar(operacion, variables = {}) {
  let body;
  try {
    body = serializarSolicitud(operacion, variables);
  } catch {
    return fallo(null, 'solicitud_invalida', 'SOLICITUD_INVALIDA', 'La solicitud GraphQL no es válida.');
  }

  let respuesta;
  try {
    respuesta = await fetch('/graphql', {
      method: 'POST',
      credentials: 'same-origin',
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, application/graphql-response+json',
      },
      body,
    });
  } catch {
    return fallo(null, 'red', 'ERROR_RED', 'No se pudo conectar con el servidor.');
  }

  const { status } = respuesta;
  const sobre = await leerSobre(respuesta);
  if (esObjeto(sobre)) {
    const { data, errors } = sobre;
    if (Object.hasOwn(sobre, 'errors')) {
      if (Array.isArray(errors) && errors.length > 0
        && errors.every(error => esObjeto(error) && esTexto(error.message))
        && (data == null || esObjeto(data))) {
        return { ok: false, status, data: data ?? null, errores: errors.map(normalizarError) };
      }
    } else if (respuesta.ok && esObjeto(data)) {
      return { ok: true, status, data, errores: [] };
    }
  }

  if (respuesta.ok) {
    return fallo(status, 'respuesta_invalida', 'RESPUESTA_INVALIDA', 'La respuesta del servidor no es válida.');
  }
  return fallo(status, 'http', 'HTTP_ERROR', mensajesHttp.get(status) ?? 'No se pudo completar la solicitud.');
}

export async function subirImagen(carga, token) {
  if (!esObjeto(carga) || !esTexto(carga.nombre) || !esTexto(carga.contenidoBase64)
    || typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
    return fallo(null, 'solicitud_invalida', 'SOLICITUD_INVALIDA', 'La solicitud de imagen no es válida.');
  }

  let respuesta;
  try {
    respuesta = await fetch('/api/admin/imagenes', {
      method: 'POST',
      credentials: 'same-origin',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
      body: JSON.stringify({ nombre: carga.nombre, contenidoBase64: carga.contenidoBase64 }),
    });
  } catch {
    return fallo(null, 'red', 'ERROR_RED', 'No se pudo conectar con el servidor.');
  }

  const { status } = respuesta;
  const datos = await leerSobre(respuesta);
  if (status === 201 && esObjeto(datos) && esTexto(datos.mensaje)
    && typeof datos.url === 'string' && /^\/uploads\/[a-f0-9-]+\.(png|jpe?g|gif|webp)$/i.test(datos.url)
    && ['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(datos.tipo)
    && Number.isSafeInteger(datos.bytes) && datos.bytes > 0 && datos.bytes <= 512 * 1024) {
    const { mensaje, url, tipo, bytes } = datos;
    return { ok: true, status, data: { mensaje, url, tipo, bytes }, errores: [] };
  }
  if (status === 403 && datos?.codigo === 'csrf_invalido') {
    return fallo(status, 'http', 'csrf_invalido', 'Token anti-CSRF inválido o ausente.');
  }
  if (respuesta.ok) {
    return fallo(status, 'respuesta_invalida', 'RESPUESTA_INVALIDA', 'La respuesta del servidor no es válida.');
  }
  return fallo(status, 'http', 'HTTP_ERROR', 'No se pudo subir la imagen.');
}
