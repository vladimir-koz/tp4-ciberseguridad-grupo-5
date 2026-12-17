import { consultar, subirImagen } from './graphql.js';

/* =============================================================================
   Cafetería Origen — lógica del panel de administración
   ============================================================================= */
(function () {
  'use strict';

  const operaciones = {
    IdentidadAdmin: `query IdentidadAdmin { yo { id usuario rol nombre } }`,
    LoginAdmin: `mutation LoginAdmin($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol nombre }
}`,
    LogoutAdmin: `mutation LogoutAdmin { logout }`,
    ResumenAdmin: `query ResumenAdmin($limit: Int!, $offset: Int!) {
  facturacion { facturado pedidos }
  masVendido { nombre }
  cantidadVendidaPorTipo(limit: $limit, offset: $offset) { tipo unidades }
}`,
    TotalPedidosAdmin: `query TotalPedidosAdmin { facturacion { pedidos } }`,
    PedidosAdmin: `query PedidosAdmin($limit: Int!, $offset: Int!) {
  pedidos(limit: $limit, offset: $offset) { id mesa { numero } cliente estado total creadoEn }
}`,
    DetallePedidoAdmin: `query DetallePedidoAdmin($id: ID!) {
  pedido(id: $id) {
    id mesa { numero } cliente estado total creadoEn
    items { producto { nombre } cantidad subtotal }
  }
}`,
    EstadoPedidoAdmin: `mutation EstadoPedidoAdmin($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}`,
    ProductosAdmin: `query ProductosAdmin($limit: Int!, $offset: Int!) {
  productosAdmin(limit: $limit, offset: $offset) {
    id nombre tipo variedad tamanio gramosCafe descripcion precioBase precioPorGramo precio
  }
}`,
    VariedadesParaAdmin: `query VariedadesParaAdmin { variedadesAdmin { nombre } }`,
    AltaProductoAdmin: `mutation AltaProductoAdmin($input: ProductoAdministradoInput!) { crearProducto(input: $input) { id } }`,
    EditarProductoAdmin: `mutation EditarProductoAdmin($id: ID!, $input: ActualizarProductoInput!) {
  actualizarProducto(productoId: $id, input: $input) { id }
}`,
    BajaProductoAdmin: `mutation BajaProductoAdmin($id: ID!) { desactivarProducto(productoId: $id) { id activo } }`,
    IndicadoresReportesAdmin: `query IndicadoresReportesAdmin {
  facturacion { facturado pedidos }
  ticketPromedio { promedio }
  masVendido { nombre unidades }
}`,
    VentasPorVariedadAdmin: `query VentasPorVariedadAdmin($variedad: String!, $limit: Int!, $offset: Int!) {
  ventasPorVariedad(variedad: $variedad, limit: $limit, offset: $offset) { variedad nombre unidades total }
}`,
    ReporteOrigenAdmin: `query ReporteOrigenAdmin($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}`,
    UsuariosAdmin: `query UsuariosAdmin($limit: Int!, $offset: Int!) {
  usuariosPaginados(limit: $limit, offset: $offset) { id usuario nombre rol }
}`,
    RolUsuarioAdmin: `mutation RolUsuarioAdmin($id: ID!, $rol: Rol!) { cambiarRol(usuarioId: $id, rol: $rol) { id rol } }`,
    ContrasenaAdmin: `mutation ContrasenaAdmin($nueva: String!) { cambiarContrasenaPropia(nueva: $nueva) }`,
    ResenasAdmin: `query ResenasAdmin($limit: Int!, $offset: Int!) {
  resenas(limit: $limit, offset: $offset) { id autor texto puntaje creadaEn }
}`,
    EliminarResenaAdmin: `mutation EliminarResenaAdmin($id: ID!) { eliminarResena(id: $id) }`,
    ConexionAdmin: `mutation ConexionAdmin($host: String!) { probarConexion(host: $host) }`,
    TokenImagenAdmin: `mutation TokenImagenAdmin { csrfTokenImagenes }`,
  };
  var usuario = null;

  /** Pestañas válidas del panel (lista blanca para el parámetro ?vista=). */
  var VISTAS_PERMITIDAS = ['resumen', 'pedidos', 'productos', 'reportes', 'usuarios', 'herramientas'];
  const transiciones = {
    PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
    EN_PREPARACION: ['LISTO'],
    LISTO: ['ENTREGADO'],
  };
  var ROLES = ['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'];

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function agrupar(valor) {
    return String(valor).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function money(valor) {
    if (valor == null) return '—';
    const [entero, fraccion = ''] = String(valor).split('.');
    return '$ ' + agrupar(entero) + ',' + fraccion.replace(/0+$/, '').padEnd(2, '0');
  }

  /*
   * Renderizado seguro del DOM.
   *
   * Todo dato que viene del servidor o de la URL se inserta como TEXTO
   * (textContent / nodos de texto), nunca como marcado HTML.
   */
  function agregarHijos(el, hijos) {
    if (hijos == null) return;
    (Array.isArray(hijos) ? hijos : [hijos]).forEach(function (hijo) {
      if (hijo == null || hijo === false) return;
      if (typeof hijo === 'string' || typeof hijo === 'number') {
        el.appendChild(document.createTextNode(String(hijo)));
      } else {
        el.appendChild(hijo);
      }
    });
  }

  /**
   * Crea un elemento. `props.text` se asigna con textContent y `props.class`
   * con className; el resto se setea como atributo. Los atributos de eventos
   * (on*) y `style` se ignoran.
   */
  function h(tag, props, hijos) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (clave) {
      var valor = props[clave];
      if (valor == null || valor === false) return;
      if (/^on/i.test(clave) || clave === 'style') return;
      if (clave === 'text') el.textContent = String(valor);
      else if (clave === 'class') el.className = String(valor);
      else el.setAttribute(clave, String(valor));
    });
    agregarHijos(el, hijos);
    return el;
  }

  /** Reemplaza el contenido de un elemento por los nodos indicados. */
  function reemplazar(el, hijos) {
    while (el.firstChild) el.removeChild(el.firstChild);
    agregarHijos(el, hijos);
  }

  /** Arma el <thead> de una tabla a partir de los encabezados. */
  function encabezado(columnas) {
    return h('thead', null, h('tr', null, columnas.map(function (c) {
      return typeof c === 'string' ? h('th', { text: c }) : h('th', { class: c.class, text: c.text });
    })));
  }

  /** Fila de tabla vacía con un mensaje (ocupa todas las columnas). */
  function filaVacia(mensaje, columnas) {
    return h('tbody', null, h('tr', null, h('td', { class: 'empty', colspan: columnas, text: mensaje })));
  }

  /** <select> con las opciones indicadas y la actual marcada. */
  function selector(props, opciones, actual) {
    return h('select', props, opciones.map(function (valor) {
      var opcion = h('option', { value: valor, text: valor });
      if (valor === actual) opcion.selected = true;
      return opcion;
    }));
  }

  function feedback(el, mensaje, ok) {
    el.className = 'form-feedback ' + (ok ? 'is-ok' : 'is-error');
    el.textContent = mensaje;
  }

  /* ------------------------------------------------------------------ login */
  let cambiandoSesion = false;
  let versionSesion = 0;
  const identidadAdmin = { operationName: 'IdentidadAdmin', query: 'query IdentidadAdmin { yo { id usuario rol nombre } }' };

  function aplicarSesion(identidad) {
    usuario = identidad?.rol === 'ADMIN' ? identidad : null;
    if (usuario) {
      mostrarPanel();
      return;
    }
    $('#vista-login').hidden = false;
    $('#vista-panel').hidden = true;
    $('#nueva-password').value = '';
    reemplazar($('#admin-user'), null);
    lecturas.clear();
    offsetPedidos = 0;
    limpiarFormularioProducto();
    $('#form-upload').reset();
    $('#form-origen').reset();
    $('#p-variedad').value = '';
    reemplazar($('#p-variedad'), [h('option', { value: '', text: '—' })]);
    $('#reporte-variedad').value = '';
    vistasPendientes.clear();
    for (const nodo of $$('#vista-panel [data-datos-admin]')) reemplazar(nodo, null);
    $('#panel-bienvenida').textContent = 'Panel';
    if (identidad) feedback($('#login-feedback'), 'Se requiere el rol ADMIN.', false);
  }

  async function iniciarSesion(evento) {
    evento.preventDefault();
    if (cambiandoSesion) return;
    cambiandoSesion = true;
    versionSesion++;
    const caja = $('#login-feedback');
    try {
      const resultado = await consultar({
        operationName: 'LoginAdmin',
        query: 'mutation LoginAdmin($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol nombre } }',
      }, { usuario: $('#login-usuario').value, contrasena: $('#login-password').value });
      if (resultado.ok) aplicarSesion(resultado.data.login);
      else feedback(caja, resultado.errores[0].mensaje, false);
    } finally {
      $('#login-password').value = '';
      cambiandoSesion = false;
    }
  }

  async function cerrarSesion() {
    if (cambiandoSesion) return;
    cambiandoSesion = true;
    versionSesion++;
    aplicarSesion(null);
    try {
      const resultado = await consultar({ operationName: 'LogoutAdmin', query: 'mutation LogoutAdmin { logout }' });
      if (!resultado.ok || resultado.data.logout !== true) {
        const identidad = await consultar(identidadAdmin);
        if (identidad.ok) aplicarSesion(identidad.data.yo);
      }
    } finally {
      cambiandoSesion = false;
    }
  }

  function mostrarPanel() {
    $('#vista-login').hidden = true;
    $('#vista-panel').hidden = false;
    reemplazar($('#admin-user'), [
      'Sesión de ',
      h('strong', { text: usuario.nombre }),
      ' · rol: ',
      h('strong', { text: usuario.rol }),
    ]);
    $('#panel-bienvenida').textContent = 'Hola, ' + usuario.nombre;
    cargarTodo();
  }

  let vistaActiva = 'resumen';
  let vistasPendientes = new Set();

  const cargarVista = {
    resumen: cargarResumen,
    pedidos: () => cargarPedidos(offsetPedidos),
    productos: () => Promise.all([cargarProductos(), cargarVariedades()]),
    reportes: cargarReportes,
    usuarios: cargarUsuarios,
    herramientas: cargarResenas,
  };

  function refrescarVista() {
    if (!usuario) return;
    vistasPendientes = new Set(VISTAS_PERMITIDAS.filter(vista => vista !== vistaActiva));
    return cargarVista[vistaActiva]();
  }

  function cargarTodo() {
    vistasPendientes.clear();
    cargarResumen();
    cargarPedidos();
    cargarProductos();
    cargarVariedades();
    cargarReportes();
    cargarUsuarios();
    cargarResenas();
  }

  /* ---------------------------------------------------------------- resumen */
  /** Pinta una grilla de KPIs ({ label, value }) como texto. */
  function renderKpis(contenedor, kpis) {
    reemplazar(contenedor, kpis.map(function (k) {
      return h('div', { class: 'kpi' }, [
        h('div', { class: 'kpi-label', text: k.label }),
        h('div', { class: 'kpi-value', text: k.value }),
      ]);
    }));
  }

  const lecturas = new Map();
  const pendientes = new Set();

  async function leer(nombre, variables, salida, clave = nombre) {
    const marca = Symbol();
    lecturas.set(clave, marca);
    const vigente = () => lecturas.get(clave) === marca;
    const datos = await ejecutarAdmin(documento(nombre), variables, mensaje => feedback($(salida), mensaje, false), vigente);
    return vigente() ? datos : null;
  }

  function documento(nombre) {
    return { operationName: nombre, query: operaciones[nombre] };
  }

  async function mutar(nombre, variables, salida, confirmar, clave = nombre) {
    if (pendientes.has(clave)) return;
    pendientes.add(clave);
    try {
      const datos = await ejecutarAdmin(documento(nombre), variables, mensaje => feedback($(salida), mensaje, false));
      if (datos) await confirmar(datos);
    } finally {
      pendientes.delete(clave);
    }
  }

  function tabla(destino, columnas, filas) {
    reemplazar($(destino), [encabezado(columnas), h('tbody', null, filas.map(celdas =>
      h('tr', null, celdas.map(celda => h('td', null, celda ?? '—')))))]);
  }

  function paginar(id, offset, siguiente, cargar) {
    const anterior = h('button', { type: 'button', text: 'Anterior' });
    const avanzar = h('button', { type: 'button', text: 'Siguiente' });
    anterior.disabled = offset === 0;
    avanzar.disabled = !siguiente || offset >= 10000;
    anterior.addEventListener('click', () => cargar(Math.max(0, offset - 20)));
    avanzar.addEventListener('click', () => cargar(offset + 20));
    reemplazar($(id), [anterior, avanzar, siguiente && offset >= 10000 ? ' Se alcanzó el límite.' : '']);
  }

  let offsetPedidos = 0;

  async function ventanaPedidos(total, tamano, desplazamiento, salida, clave) {
    if (!/^\d+$/.test(String(total))) return null;
    const cantidad = BigInt(total);
    const parcial = cantidad > 10050n;
    const fin = Number(parcial ? 10050n : cantidad) - desplazamiento;
    if (fin <= 0) return { filas: [], parcial, siguiente: false };
    const inicio = Math.max(0, fin - tamano);
    const offset = Math.min(inicio, 10000);
    const resultado = await leer('PedidosAdmin', { offset, limit: fin - offset }, salida, clave);
    return resultado && { filas: resultado.pedidos.slice(inicio - offset).reverse(), parcial, siguiente: inicio > 0 };
  }

  async function cargarResumen(offset = 0) {
    lecturas.delete('ultimos');
    const resultado = await leer('ResumenAdmin', { limit: 20, offset }, '#resumen-feedback');
    if (!resultado) return;
    const { facturacion, masVendido, cantidadVendidaPorTipo } = resultado;
    renderKpis($('#kpis'), [
      { label: 'Facturación total', value: money(facturacion.facturado) },
      { label: 'Pedidos registrados', value: agrupar(facturacion.pedidos) },
      { label: 'Producto más vendido', value: masVendido?.nombre ?? '—' },
      { label: 'Unidades por tipo', value: cantidadVendidaPorTipo.map(fila => fila.tipo + ': ' + agrupar(fila.unidades)).join(' · ') || '—' },
    ]);
    paginar('#paginas-resumen', offset, cantidadVendidaPorTipo.length === 20, cargarResumen);
    const ventana = await ventanaPedidos(facturacion.pedidos, 5, 0, '#resumen-feedback', 'ultimos');
    if (!ventana) return;
    feedback($('#resumen-feedback'), ventana.parcial ? 'Se alcanzó el límite. No se pueden verificar los últimos pedidos.' : '', true);
    mostrarPedidos('#tabla-ultimos', ventana.parcial ? [] : ventana.filas, false);
  }

  function mostrarPedidos(destino, filas, acciones) {
    const columnas = ['#', 'Mesa', 'Cliente', 'Estado', 'Total', 'Fecha'];
    if (acciones) columnas.push('Acciones');
    if (!filas.length) {
      reemplazar($(destino), [encabezado(columnas), filaVacia('No hay pedidos.', columnas.length)]);
      return;
    }
    tabla(destino, columnas, filas.map(pedido => {
      const celdas = [pedido.id, pedido.mesa ? 'Mesa ' + pedido.mesa.numero : 'Retiro',
        pedido.cliente, pedido.estado, money(pedido.total), new Date(pedido.creadoEn).toLocaleString('es-AR')];
      if (!acciones) return celdas;
      const detalle = h('button', { type: 'button', text: 'Ver detalle' });
      detalle.addEventListener('click', () => cargarDetalle(pedido.id));
      const destinos = transiciones[pedido.estado] ?? [];
      const control = selector({}, [pedido.estado, ...destinos], pedido.estado);
      control.disabled = destinos.length === 0;
      control.addEventListener('change', async () => {
        const estado = control.value;
        control.value = pedido.estado;
        control.disabled = true;
        try {
          await mutar('EstadoPedidoAdmin', { id: pedido.id, estado }, '#pedidos-feedback', async () => {
            await Promise.all([cargarPedidos(offsetPedidos), cargarResumen()]);
          }, 'pedido-' + pedido.id);
        } finally {
          control.disabled = false;
        }
      });
      celdas.push(h('div', null, [detalle, control]));
      return celdas;
    }));
  }

  async function cargarPedidos(offset = 0) {
    lecturas.delete('pagina-pedidos');
    const total = await leer('TotalPedidosAdmin', {}, '#pedidos-feedback');
    if (!total) return;
    const ventana = await ventanaPedidos(total.facturacion.pedidos, 20, offset, '#pedidos-feedback', 'pagina-pedidos');
    if (!ventana) return;
    offsetPedidos = offset;
    feedback($('#pedidos-feedback'), ventana.parcial ? 'Vista parcial por el límite de paginación.' : '', true);
    mostrarPedidos('#tabla-pedidos', ventana.filas, true);
    paginar('#paginas-pedidos', offset, ventana.siguiente, cargarPedidos);
  }

  async function cargarDetalle(id) {
    const resultado = await leer('DetallePedidoAdmin', { id }, '#pedidos-feedback');
    if (!resultado?.pedido) return;
    tabla('#detalle-pedido', ['Producto', 'Cantidad', 'Subtotal'], resultado.pedido.items.map(item =>
      [item.producto.nombre, item.cantidad, money(item.subtotal)]));
  }

  const camposProducto = {
    nombre: '#p-nombre', tipo: '#p-tipo', variedad: '#p-variedad', tamanio: '#p-tamano',
    gramosCafe: '#p-gramos', precioBase: '#p-precio-base', precioPorGramo: '#p-precio-gramo',
    descripcion: '#p-descripcion',
  };
  let productoEditado = null;
  let valoresIniciales = null;

  async function cargarVariedades() {
    const datos = await leer('VariedadesParaAdmin', {}, '#producto-feedback');
    if (!datos) return;
    const campo = $('#p-variedad');
    const valor = campo.value;
    reemplazar(campo, [h('option', { value: '', text: '—' }), ...datos.variedadesAdmin.map(({ nombre }) =>
      h('option', { value: nombre, text: nombre }))]);
    conservarOpcion(campo, valor);
  }

  function conservarOpcion(campo, valor) {
    if (valor && !Array.from(campo.querySelectorAll('option')).some(opcion => opcion.value === valor)) {
      campo.appendChild(h('option', { value: valor, text: valor }));
    }
    campo.value = valor;
  }

  async function cargarProductos(offset = 0) {
    const datos = await leer('ProductosAdmin', { limit: 20, offset }, '#producto-feedback');
    if (!datos) return;
    tabla('#tabla-productos', ['#', 'Nombre', 'Tipo', 'Origen', 'Precio', 'Acciones'], datos.productosAdmin.map(producto => {
      const editar = h('button', { type: 'button', text: 'Editar' });
      const borrar = h('button', { type: 'button', class: 'link-danger', text: 'Desactivar' });
      editar.addEventListener('click', () => editarProducto(producto));
      borrar.addEventListener('click', () => {
        if (confirm('¿Desactivar el producto #' + producto.id + '?')) {
          return mutar('BajaProductoAdmin', { id: producto.id }, '#producto-feedback', () => cargarProductos(offset), 'baja-' + producto.id);
        }
      });
      return [producto.id, producto.nombre, producto.tipo, producto.variedad,
        producto.precio == null ? 'Precio no disponible' : money(producto.precio), h('div', null, [editar, borrar])];
    }));
    paginar('#paginas-productos', offset, datos.productosAdmin.length === 20, cargarProductos);
  }

  function editarProducto(producto) {
    productoEditado = producto.id;
    valoresIniciales = {};
    $('#producto-id').value = producto.id;
    for (const [nombre, id] of Object.entries(camposProducto)) {
      const campo = $(id);
      const valor = String(producto[nombre] ?? '');
      if (campo.tagName === 'SELECT') conservarOpcion(campo, valor);
      else campo.value = valor;
      valoresIniciales[nombre] = campo.value;
    }
  }

  function guardarProducto(evento) {
    evento.preventDefault();
    const input = {};
    for (const [nombre, id] of Object.entries(camposProducto)) {
      const valor = $(id).value;
      if (valoresIniciales?.[nombre] === valor) continue;
      input[nombre] = nombre === 'gramosCafe' ? (valor === '' ? null : Number(valor))
        : ['variedad', 'tamanio', 'descripcion'].includes(nombre) ? valor || null : valor;
    }
    if (productoEditado && !Object.keys(input).length) return;
    const nombre = productoEditado ? 'EditarProductoAdmin' : 'AltaProductoAdmin';
    const variables = productoEditado ? { id: productoEditado, input } : { input };
    return mutar(nombre, variables, '#producto-feedback', async () => {
      feedback($('#producto-feedback'), 'Producto guardado correctamente.', true);
      limpiarFormularioProducto();
      await cargarProductos();
    }, 'guardar-producto');
  }

  function limpiarFormularioProducto() {
    $('#form-producto').reset();
    $('#producto-id').value = '';
    productoEditado = null;
    valoresIniciales = null;
  }

  let subiendoArchivo = false;

  async function subirArchivo(evento) {
    evento.preventDefault();
    if (subiendoArchivo || !usuario) return;
    const caja = $('#upload-feedback');
    const archivo = $('#archivo-subida').files?.[0];
    if (!archivo) {
      feedback(caja, 'Elegí un archivo primero.', false);
      return;
    }

    const identidad = usuario;
    subiendoArchivo = true;
    try {
      const contenidoBase64 = await new Promise((resolver, rechazar) => {
        const lector = new FileReader();
        lector.onload = () => resolver(String(lector.result).split(',')[1]);
        lector.onerror = rechazar;
        lector.onabort = rechazar;
        lector.readAsDataURL(archivo);
      });
      for (let intento = 0; intento < 2 && identidad === usuario; intento++) {
        const token = await consultar({
          operationName: 'TokenImagenAdmin',
          query: 'mutation TokenImagenAdmin { csrfTokenImagenes }',
        });
        if (identidad !== usuario) return;
        if (!token.ok) {
          if (token.errores[0].codigo === 'UNAUTHENTICATED') aplicarSesion(null);
          else feedback(caja, token.errores[0].mensaje, false);
          return;
        }
        const resultado = await subirImagen(
          { nombre: archivo.name, contenidoBase64 },
          token.data.csrfTokenImagenes,
        );
        if (identidad !== usuario) return;
        if (resultado.ok) {
          feedback(caja, 'Archivo subido a ' + resultado.data.url, true);
          return;
        }
        if (intento === 0 && resultado.status === 403 && resultado.errores[0].codigo === 'csrf_invalido') continue;
        feedback(caja, resultado.errores[0].mensaje, false);
        return;
      }
    } catch {
      if (identidad === usuario) feedback(caja, 'No se pudo leer el archivo.', false);
    } finally {
      subiendoArchivo = false;
    }
  }

  /* -------------------------------------------------------------- reportes */
  async function cargarReportes() {
    const datos = await leer('IndicadoresReportesAdmin', {}, '#reporte-feedback');
    if (!datos) return;
    const { facturacion, ticketPromedio, masVendido } = datos;
    renderKpis($('#kpis-reportes'), [
      { label: 'Facturación', value: money(facturacion.facturado) },
      { label: 'Pedidos', value: agrupar(facturacion.pedidos) },
      { label: 'Ticket promedio', value: money(ticketPromedio.promedio) },
      { label: 'Más vendido', value: masVendido ? masVendido.nombre + ' (' + agrupar(masVendido.unidades) + ')' : '—' },
    ]);
  }

  async function consultarVentas(offset = 0, variedad = $('#reporte-variedad').value) {
    const datos = await leer('VentasPorVariedadAdmin', { variedad, offset, limit: 20 }, '#reporte-feedback');
    if (!datos) return;
    tabla('#tabla-ventas', ['Origen', 'Producto', 'Unidades', 'Total'], datos.ventasPorVariedad.map(venta =>
      [venta.variedad, venta.nombre, agrupar(venta.unidades), money(venta.total)]));
    paginar('#paginas-ventas', offset, datos.ventasPorVariedad.length === 20, pagina => consultarVentas(pagina, variedad));
    feedback($('#reporte-feedback'), 'Consulta realizada.', true);
  }

  async function consultarOrigen(evento) {
    evento.preventDefault();
    const desde = $('#origen-desde').value;
    const hasta = $('#origen-hasta').value;
    const datos = await leer('ReporteOrigenAdmin', {
      desde: desde ? desde + 'T00:00:00Z' : null,
      hasta: hasta ? hasta + 'T00:00:00Z' : null,
    }, '#origen-feedback');
    if (!datos) return;
    tabla('#tabla-origen', ['Origen', 'Unidades', 'Facturado'], datos.reportePorOrigen.map(fila =>
      [fila.origen, agrupar(fila.unidades), money(fila.facturado)]));
    feedback($('#origen-feedback'), '', true);
  }

  async function cargarUsuarios(offset = 0) {
    const datos = await leer('UsuariosAdmin', { limit: 20, offset }, '#usuarios-feedback');
    if (!datos) return;
    tabla('#tabla-usuarios', ['#', 'Usuario', 'Nombre', 'Rol', 'Acciones'], datos.usuariosPaginados.map(cuenta => {
      const control = selector({}, ROLES, cuenta.rol);
      control.disabled = cuenta.id === usuario.id;
      control.addEventListener('change', async () => {
        const rol = control.value;
        control.value = cuenta.rol;
        control.disabled = true;
        try {
          await mutar('RolUsuarioAdmin', { id: cuenta.id, rol }, '#usuarios-feedback',
            () => cargarUsuarios(offset), 'rol-' + cuenta.id);
        } finally {
          control.disabled = cuenta.id === usuario?.id;
        }
      });
      return [cuenta.id, cuenta.usuario, cuenta.nombre, cuenta.rol, control];
    }));
    paginar('#paginas-usuarios', offset, datos.usuariosPaginados.length === 20, cargarUsuarios);
  }

  async function cargarResenas(offset = 0) {
    const datos = await leer('ResenasAdmin', { limit: 20, offset }, '#resenas-feedback');
    if (!datos) return;
    tabla('#tabla-resenas', ['Autor', 'Reseña', 'Puntaje', 'Fecha', 'Acciones'], datos.resenas.map(resena => {
      const boton = h('button', { type: 'button', text: 'Eliminar', class: 'link-danger' });
      boton.addEventListener('click', () => {
        if (confirm('¿Eliminar la reseña #' + resena.id + '?')) {
          return mutar('EliminarResenaAdmin', { id: resena.id }, '#resenas-feedback',
            () => cargarResenas(offset), 'resena-' + resena.id);
        }
      });
      return [resena.autor, resena.texto, resena.puntaje, resena.creadaEn, boton];
    }));
    paginar('#paginas-resenas', offset, datos.resenas.length === 20, cargarResenas);
  }

  async function ejecutarAdmin(operacion, variables, mostrarError, vigente = () => true) {
    const identidad = usuario;
    if (!identidad) return null;
    const resultado = await consultar(operacion, variables);
    if (identidad !== usuario || !vigente()) return null;
    if (resultado.ok) return resultado.data;
    const error = resultado.errores[0];
    mostrarError(error.mensaje);
    if (error.codigo === 'UNAUTHENTICATED') aplicarSesion(null);
    if (error.codigo === 'FORBIDDEN') {
      const actual = await consultar(identidadAdmin);
      if (identidad === usuario && actual.ok && actual.data.yo?.rol !== 'ADMIN') aplicarSesion(actual.data.yo);
    }
    return null;
  }

  let cambiandoPassword = false;

  async function cambiarPassword(evento) {
    evento.preventDefault();
    if (cambiandoPassword) return;
    cambiandoPassword = true;
    const caja = $('#password-feedback');
    const campo = $('#nueva-password');
    try {
      const datos = await ejecutarAdmin({
        operationName: 'ContrasenaAdmin',
        query: 'mutation ContrasenaAdmin($nueva: String!) { cambiarContrasenaPropia(nueva: $nueva) }',
      }, { nueva: campo.value }, mensaje => feedback(caja, mensaje, false));
      if (datos?.cambiarContrasenaPropia === true) {
        feedback(caja, 'Contraseña actualizada.', true);
        campo.value = '';
      }
    } finally {
      cambiandoPassword = false;
    }
  }

  let probandoConexion = false;

  async function probarConexion(evento) {
    evento.preventDefault();
    if (probandoConexion || !usuario) return;
    probandoConexion = true;
    const salida = $('#salida-conexion');
    salida.textContent = 'Probando…';
    try {
      const datos = await ejecutarAdmin({
        operationName: 'ConexionAdmin',
        query: 'mutation ConexionAdmin($host: String!) { probarConexion(host: $host) }',
      }, { host: $('#conexion-host').value }, mensaje => { salida.textContent = mensaje; });
      if (datos) salida.textContent = datos.probarConexion ? 'El destino responde.' : 'El destino no responde.';
    } finally {
      probandoConexion = false;
    }
  }

  /* ------------------------------------------------------------------ tabs */
  /** Activa una pestaña del panel. Sólo acepta los nombres de la lista blanca. */
  function mostrarVista(vista) {
    if (!VISTAS_PERMITIDAS.includes(vista)) return;
    vistaActiva = vista;
    if (usuario && vistasPendientes.delete(vista)) cargarVista[vista]();
    $$('.tab').forEach(function (t) {
      t.classList.toggle('is-active', t.getAttribute('data-vista') === vista);
    });
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-panel') === vista);
    });
  }

  function activarTab(evento) {
    var tab = evento.target.closest('.tab');
    if (!tab) return;
    mostrarVista(tab.getAttribute('data-vista'));
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    // El parámetro ?vista= de la URL es entrada no confiable: sólo se usa
    // para elegir una pestaña de la lista blanca y nunca se pinta en la página.
    var params = new URLSearchParams(window.location.search);
    var objetivo = params.get('vista');
    if (objetivo) mostrarVista(objetivo);

    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#btn-logout').addEventListener('click', cerrarSesion);
    $('#btn-refrescar').addEventListener('click', refrescarVista);
    $('#tabs').addEventListener('click', activarTab);
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener('submit', subirArchivo);
    $('#form-password').addEventListener('submit', cambiarPassword);
    $('#btn-reporte-variedad').addEventListener('click', () => consultarVentas());
    $('#form-origen').addEventListener('submit', consultarOrigen);
    $('#form-conexion').addEventListener('submit', probarConexion);

    for (const campo of ['#login-usuario', '#login-password']) $(campo).disabled = false;
    const version = versionSesion;
    consultar(identidadAdmin).then(resultado => {
      if (resultado.ok && version === versionSesion) aplicarSesion(resultado.data.yo);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
