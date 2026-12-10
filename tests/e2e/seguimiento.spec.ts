import { expect, test, type ApiPublica } from './fixtures';

// C06 — Seguimiento del pedido en el sitio, en Chromium con la API real y la
// base E03. El pedido se crea por la API y la barista lo avanza por la API.

const BARISTA = { usuario: 'e2e_barista', contrasena: 'barista-e03-solo-test' };

interface Producto { id: string; nombre: string }

async function crearPedidoMesa4(api: ApiPublica): Promise<string> {
  const { productos } = await api.operar<{ productos: Producto[] }>(
    'query CatalogoSeguimiento { productos(limit: 50) { id nombre } }',
  );
  const idDe = (nombre: string) => {
    const producto = productos.find((p) => p.nombre === nombre);
    if (!producto) throw new Error(`El seed no trae ${nombre}`);
    return producto.id;
  };
  const { crearPedido } = await api.operar<{ crearPedido: { id: string } }>(
    'mutation PedidoSeguimiento($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }',
    { input: { mesaId: 104, items: [
      { productoId: idDe('Espresso Mediano Colombia'), cantidad: 2 },
      { productoId: idDe('Muffin de chocolate'), cantidad: 1 },
    ] } },
  );
  return crearPedido.id;
}

test('C06-CA-08 el visitante sigue un pedido que avanza en la barra', async ({ page, api, playwright, baseURL }) => {
  const id = await crearPedidoMesa4(api);

  await page.goto('/');
  const seccion = page.locator('#seguimiento');
  const resultado = seccion.locator('#seguimiento-resultado');
  await seccion.getByLabel('Número de pedido').fill(id);
  await seccion.getByRole('button', { name: 'Consultar' }).click();

  await expect(resultado).toBeVisible();
  await expect(resultado).toContainText(`Pedido #${id}`);
  await expect(resultado).toContainText('Pendiente');
  await expect(resultado).toContainText('Mesa 4');
  await expect(resultado).toContainText('2 × Espresso Mediano Colombia');
  await expect(resultado).toContainText('1 × Muffin de chocolate');
  await expect(resultado).toContainText(/\$\s17\.220,00/);

  // La barista avanza el pedido desde su propia sesión de API.
  const barista = await playwright.request.newContext({ baseURL });
  try {
    const operar = async (query: string, variables: Record<string, unknown>) => {
      const respuesta = await barista.post('/graphql', { data: { query, variables } });
      expect(respuesta.status()).toBe(200);
      const cuerpo = await respuesta.json() as { errors?: unknown };
      expect(cuerpo.errors).toBeUndefined();
    };
    await operar('mutation AccesoBarista($u: String!, $c: String!) { login(usuario: $u, contrasena: $c) { rol } }',
      { u: BARISTA.usuario, c: BARISTA.contrasena });
    await operar('mutation EmpezarPedido($id: ID!) { cambiarEstadoPedido(id: $id, estado: EN_PREPARACION) { id } }',
      { id });
  } finally {
    await barista.dispose();
  }

  const url = page.url();
  await seccion.getByRole('button', { name: 'Consultar' }).click();
  await expect(resultado).toContainText('En preparación');
  await expect(resultado).not.toContainText('Pendiente');
  expect(page.url(), 'Sin recargar ni navegar').toBe(url);
});
