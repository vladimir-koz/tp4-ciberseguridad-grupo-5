import type { Page, Response } from '@playwright/test';
import { expect, test } from './fixtures';

interface Producto { id: string; nombre: string; precio: number }
interface Mesa { id: string; numero: number }
interface Pedido {
  id: string;
  mesa: Mesa;
  estado: string;
  total: number;
  items: Array<{ producto: { id: string; nombre: string }; cantidad: number; subtotal: number }>;
}

function esOperacion(respuesta: Response, nombre: string): boolean {
  const solicitud = respuesta.request();
  return new URL(respuesta.url()).pathname === '/graphql' && solicitud.method() === 'POST'
    && solicitud.postDataJSON()?.operationName === nombre;
}

function esperarOperacion(page: Page, nombre: string, variables?: object) {
  return page.waitForResponse(respuesta => esOperacion(respuesta, nombre) && (
    !variables || JSON.stringify(respuesta.request().postDataJSON().variables.filtro) === JSON.stringify(variables)
  ));
}

async function datos<T>(respuesta: Response): Promise<T> {
  expect(respuesta.status()).toBe(200);
  const cuerpo = await respuesta.json() as { data: T; errors?: unknown };
  expect(cuerpo.errors).toBeUndefined();
  return cuerpo.data;
}

function carritoGuardado(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('origen.carrito') ?? '[]'));
}

test('E04-CA-01 el catálogo y el carrito confirman el pedido de Mesa 4 por $17.220', async ({ page, api }) => {
  const { mesas } = await api.operar<{ mesas: Mesa[] }>('query MesasE04 { mesas(limit: 50) { id numero } }');
  const mesa = mesas.find(({ numero }) => numero === 4);
  expect(mesa).toBeDefined();
  expect(mesa!.id).not.toBe('4');

  await page.goto('/');
  const origen = page.locator('#filtro-variedad');
  const busqueda = page.locator('#filtro-busqueda');
  await page.locator('[data-tipo="espresso"]').click();
  await origen.selectOption('Colombia');
  const catalogoCafe = esperarOperacion(page, 'Catalogo', { tipo: 'EXPRESO', origen: 'Colombia', texto: 'Mediano' });
  await busqueda.fill('Mediano');
  const { productos: cafes } = await datos<{ productos: Producto[] }>(await catalogoCafe);
  expect(cafes).toEqual([expect.objectContaining({ nombre: 'Espresso Mediano Colombia', precio: 7360 })]);
  const cafe = cafes[0];
  const agregarCafe = page.locator('.btn-agregar[data-id="' + cafe.id + '"]');
  await expect(agregarCafe.locator('..')).toContainText(/\$\s*7\.360/);
  await agregarCafe.click();
  await agregarCafe.click();
  await expect(page.locator('#resumen-total')).toHaveText(/\$\s*14\.720/);

  await origen.selectOption('');
  await page.locator('[data-tipo="pasteleria"]').click();
  const catalogoMuffin = esperarOperacion(page, 'Catalogo', { tipo: 'PASTELERIA', texto: 'Muffin de chocolate' });
  await busqueda.fill('Muffin de chocolate');
  const { productos: muffins } = await datos<{ productos: Producto[] }>(await catalogoMuffin);
  expect(muffins).toEqual([expect.objectContaining({ nombre: 'Muffin de chocolate', precio: 2500 })]);
  const muffin = muffins[0];
  const agregarMuffin = page.locator('.btn-agregar[data-id="' + muffin.id + '"]');
  await expect(agregarMuffin.locator('..')).toContainText(/\$\s*2\.500/);
  await agregarMuffin.click();
  await expect(page.locator('#resumen-carrito')).toContainText(cafe.nombre + ' × 2');
  await expect(page.locator('#resumen-total')).toHaveText(/\$\s*17\.220/);

  const selector = page.locator('#pedido-mesa');
  await selector.selectOption({ label: 'Mesa 4' });
  await expect(selector).toHaveValue(mesa!.id);
  const creacion = esperarOperacion(page, 'CrearPedido');
  await page.locator('#pedido-enviar').click();
  const respuesta = await creacion;
  expect(respuesta.request().postDataJSON().variables).toEqual({ input: {
    mesaId: Number(mesa!.id), items: [{ productoId: cafe.id, cantidad: 2 }, { productoId: muffin.id, cantidad: 1 }],
  } });
  const { crearPedido } = await datos<{ crearPedido: Pedido }>(respuesta);
  const comprobante = page.locator('#pedido-confirmado');
  await expect(comprobante).toBeVisible();
  await expect(page.locator('#pedido-confirmado-id')).toHaveText(crearPedido.id);
  await expect(comprobante).toContainText(/Pendiente.*Mesa 4.*\$\s*17\.220/);
  const id = await page.locator('#pedido-confirmado-id').innerText();
  const { pedido } = await api.operar<{ pedido: Pedido }>(
    'query PedidoE04($id: ID!) { pedido(id: $id) { id mesa { id numero } estado total items { producto { id nombre } cantidad subtotal } } }',
    { id },
  );
  expect(pedido).toEqual({ id, mesa, estado: 'PENDIENTE', total: 17220, items: [
    { producto: { id: cafe.id, nombre: cafe.nombre }, cantidad: 2, subtotal: 14720 },
    { producto: { id: muffin.id, nombre: muffin.nombre }, cantidad: 1, subtotal: 2500 },
  ] });
  await expect(page.locator('#carrito')).toContainText('El carrito está vacío.');
  await expect.poll(() => carritoGuardado(page)).toEqual([]);
  await expect(comprobante).toBeVisible();
});

test('E04-CA-02 F04 rechaza el producto obsoleto y el sitio permite corregir el carrito', async ({ page, api }) => {
  const linea = { id: '2147483647', nombre: 'Producto de una visita anterior', precio: 2500, cantidad: 1 };
  expect(await api.operar('query ProductoObsoletoE04($id: ID!) { producto(id: $id) { id } }', { id: linea.id }))
    .toEqual({ producto: null });
  await page.addInitScript(guardada => localStorage.setItem('origen.carrito', JSON.stringify([guardada])), linea);
  let envios = 0;
  page.on('request', solicitud => {
    if (new URL(solicitud.url()).pathname === '/graphql' && solicitud.postDataJSON()?.operationName === 'CrearPedido') envios++;
  });
  const mesas = esperarOperacion(page, 'MesasParaPedido');
  await page.goto('/');
  await mesas;
  const modalidad = page.locator('#pedido-mesa');
  const contacto = page.locator('#pedido-cliente');
  await modalidad.selectOption({ label: 'Para retirar' });
  await contacto.fill('Cliente de fixture');
  await expect(page.locator('#carrito')).toContainText(linea.nombre);
  const intento = esperarOperacion(page, 'CrearPedido');
  await page.locator('#pedido-enviar').click();
  const respuesta = await intento;
  expect(respuesta.status()).toBe(200);
  expect(await respuesta.json()).toMatchObject({
    errors: [{ message: expect.stringMatching(/producto.*no está disponible/i), extensions: { code: 'BAD_USER_INPUT' } }],
  });
  await expect(page.locator('#pedido-feedback')).toContainText(/producto.*no está disponible/i);
  await expect(page.locator('#pedido-confirmado')).toBeHidden();
  await expect(page.locator('#carrito')).toContainText(linea.nombre);
  expect(await carritoGuardado(page)).toEqual([linea]);
  await expect(contacto).toHaveValue('Cliente de fixture');
  await expect(modalidad).toHaveValue('');
  await expect(page.locator('#pedido-enviar')).toBeEnabled();
  await page.locator('#carrito').getByRole('button', { name: 'Quitar' }).click();
  await expect(page.locator('#carrito')).toContainText('El carrito está vacío.');
  await expect.poll(() => carritoGuardado(page)).toEqual([]);
  expect(envios).toBe(1);
});

test('E04-CA-03 la sesión permite publicar texto literal y el cierre devuelve anonimato', async ({ page, api }) => {
  const lectura = esperarOperacion(page, 'ResenasSitio');
  await page.goto('/');
  await datos(await lectura);
  const lista = page.locator('#lista-resenas');
  const publicar = page.locator('#resena-publicar');
  await expect(lista).toBeVisible();
  await expect(publicar).toBeDisabled();
  await page.locator('#acceso-usuario').fill('e2e_cliente');
  await page.locator('#acceso-contrasena').fill('cliente-e03-solo-test');
  await page.locator('#acceso-enviar').click();
  await expect(page.locator('#sesion-identidad')).toHaveText('Cliente E2E');
  await expect(publicar).toBeEnabled();
  await expect(page.locator('#form-resena').locator('input, textarea, select')).toHaveCount(2);
  const texto = '<em data-e04="literal">Café de prueba E04</em>';
  await page.locator('#resena-texto').fill(texto);
  await page.locator('#resena-calificacion').selectOption('4');
  const publicacion = esperarOperacion(page, 'PublicarResenaSitio');
  await publicar.click();
  const publicada = await publicacion;
  expect(publicada.request().postDataJSON().variables).toEqual({ texto, puntaje: 4 });
  await datos(publicada);
  await expect(lista.getByText(texto, { exact: true })).toBeVisible();
  await expect(lista.locator('em[data-e04="literal"]')).toHaveCount(0);
  const { resenas } = await api.operar<{ resenas: Array<{ autor: string; texto: string; puntaje: number }> }>(
    'query ResenasE04 { resenas(limit: 20) { autor texto puntaje } }',
  );
  expect(resenas).toContainEqual({ autor: 'e2e_cliente', texto, puntaje: 4 });

  await page.locator('#sesion-salir').click();
  await expect(page.locator('#form-acceso-sitio')).toBeVisible();
  await expect(publicar).toBeDisabled();
  const identidad = await page.request.post('/graphql', { data: { query: 'query IdentidadE04 { yo { usuario } }' } });
  expect(identidad.status()).toBe(200);
  expect(await identidad.json()).toEqual({ data: { yo: null } });
  await expect(lista.getByText(texto, { exact: true })).toBeVisible();
});

// E04-CA-04 se comprueba en los tres casos mediante el fixture automático de errores.
