import type { Page } from '@playwright/test';
import { expect, test, type ApiPublica } from './fixtures';

// E05 — Recorrido de la barista en un navegador real, con la API y una base
// E03 descartable. Cuentas sembradas por E03; el pedido se crea por la API.

const BARISTA = { usuario: 'e2e_barista', contrasena: 'barista-e03-solo-test' };
const MESA_4 = 104;

interface Producto { id: string; nombre: string }

async function crearPedidoMesa4(api: ApiPublica): Promise<string> {
  const { productos } = await api.operar<{ productos: Producto[] }>(
    'query CatalogoE2E { productos(limit: 50) { id nombre } }',
  );
  const idDe = (nombre: string) => {
    const producto = productos.find((p) => p.nombre === nombre);
    if (!producto) throw new Error(`El seed no trae ${nombre}`);
    return producto.id;
  };
  const { crearPedido } = await api.operar<{ crearPedido: { id: string; estado: string } }>(
    `mutation PedidoE2E($input: NuevoPedidoInput!) { crearPedido(input: $input) { id estado } }`,
    { input: { mesaId: MESA_4, items: [
      { productoId: idDe('Espresso Mediano Colombia'), cantidad: 2 },
      { productoId: idDe('Muffin de chocolate'), cantidad: 1 },
    ] } },
  );
  expect(crearPedido.estado).toBe('PENDIENTE');
  return crearPedido.id;
}

function esOperacion(nombre: string) {
  return (respuesta: { url(): string; request(): { postData(): string | null } }) =>
    new URL(respuesta.url()).pathname === '/graphql'
    && (respuesta.request().postData() ?? '').includes(`"operationName":"${nombre}"`);
}

async function ingresarComoBarista(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await page.getByLabel('Usuario').fill(BARISTA.usuario);
  await page.getByLabel('Contraseña').fill(BARISTA.contrasena);
  const cola = page.waitForResponse(esOperacion('ColaBarra'));
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await cola;
  await expect(page.locator('#nombre-usuario')).toHaveText('Barista E2E');
  await expect(page.locator('#cola')).toBeVisible();
}

test('E05-CA-01 la barista lleva un pedido pendiente hasta LISTO', async ({ page, api }) => {
  const id = await crearPedidoMesa4(api);
  const pendientes = page.locator('#lista-pendientes');
  const enPreparacion = page.locator('#lista-en-preparacion');
  const enPendientes = pendientes.locator(`li.pedido[data-id="${id}"]`);
  const enCurso = enPreparacion.locator(`li.pedido[data-id="${id}"]`);

  await page.goto('/barra.html');
  await ingresarComoBarista(page);

  await expect(enPendientes).toBeVisible();
  await expect(enPendientes.getByRole('heading')).toHaveText(`Pedido #${id} · Mesa 4`);
  await expect(enPendientes.getByRole('listitem')).toHaveText([
    '2 × Espresso Mediano Colombia',
    '1 × Muffin de chocolate',
  ]);

  await enPendientes.getByRole('button', { name: 'Empezar' }).click();
  await expect(enCurso).toBeVisible();
  await expect(enPendientes).toHaveCount(0);

  await enCurso.getByRole('button', { name: 'Listo' }).click();
  await expect(enCurso).toHaveCount(0);
  await expect(enPendientes).toHaveCount(0);

  const { pedido } = await api.operar<{ pedido: { id: string; estado: string } }>(
    'query SeguimientoE2E($id: ID!) { pedido(id: $id) { id estado } }', { id },
  );
  expect(pedido).toEqual({ id, estado: 'LISTO' });
});

test('E05-CA-02 un pedido nuevo aparece en el siguiente ciclo sin recargar', async ({ page, api }) => {
  await page.clock.install({ time: new Date('2026-12-08T09:00:00-03:00') });
  await page.goto('/barra.html');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  // Desde acá el reloj de la página solo avanza cuando el test lo indica.
  await page.clock.pauseAt(new Date('2026-12-08T09:05:00-03:00'));

  await ingresarComoBarista(page);
  const pendientes = page.locator('#lista-pendientes');
  await expect(pendientes.locator('li.pedido')).toHaveCount(0);

  const id = await crearPedidoMesa4(api);
  const nuevo = pendientes.locator(`li.pedido[data-id="${id}"]`);

  await page.clock.runFor(9_000);
  await expect(nuevo).toHaveCount(0);

  const ciclo = page.waitForResponse(esOperacion('ColaBarra'));
  await page.clock.runFor(1_000);
  await ciclo;
  await expect(nuevo).toBeVisible();
  await expect(nuevo.getByRole('heading')).toHaveText(`Pedido #${id} · Mesa 4`);
  expect(page.url()).toMatch(/\/barra\.html$/);
});
