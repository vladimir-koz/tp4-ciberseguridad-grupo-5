import { test as base, expect, type APIRequestContext } from '@playwright/test';

// Fixtures comunes de E2E: preparación E03 antes de cada caso, cliente de la
// API pública y registro de errores del navegador (E05-CA-03).

interface RespuestaGraphQL<T> {
  data?: T | null;
  errors?: { message: string; extensions?: { code?: string } }[];
}

export interface ApiPublica {
  operar<T>(query: string, variables?: Record<string, unknown>): Promise<T>;
}

export interface ErroresNavegador {
  consola: string[];
  pagina: string[];
  respuestas5xx: string[];
  csp: string[];
}

function variable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta ${nombre}: el setup global de E03 no se ejecutó.`);
  return valor;
}

async function operar<T>(
  cliente: APIRequestContext, query: string, variables: Record<string, unknown> = {},
): Promise<T> {
  const respuesta = await cliente.post('/graphql', { data: { query, variables } });
  expect(respuesta.status(), `HTTP de ${query}`).toBe(200);
  const cuerpo = await respuesta.json() as RespuestaGraphQL<T>;
  expect(cuerpo.errors, `errores de ${query}`).toBeUndefined();
  if (!cuerpo.data) throw new Error(`Sin datos en la respuesta de ${query}`);
  return cuerpo.data;
}

/** Par E03 resetear + sembrar; el token solo viaja en este cliente del ejecutor. */
async function prepararDatos(cliente: APIRequestContext): Promise<void> {
  expect(await operar<{ resetear: boolean }>(cliente, 'mutation PrepararReset { resetear }'))
    .toEqual({ resetear: true });
  expect(await operar<{ sembrar: boolean }>(cliente, 'mutation PrepararSeed { sembrar }'))
    .toEqual({ sembrar: true });
}

export const test = base.extend<{ preparacion: void; api: ApiPublica; errores: ErroresNavegador }>({
  // eslint-disable-next-line no-empty-pattern
  baseURL: async ({}, use) => {
    await use(variable('ORIGEN_E2E_BASE_URL'));
  },

  preparacion: [async ({ playwright, baseURL }, use) => {
    const cliente = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { 'X-E2E-Fixtures-Token': variable('ORIGEN_E2E_TOKEN') },
    });
    try {
      await prepararDatos(cliente);
    } finally {
      await cliente.dispose();
    }
    await use();
  }, { auto: true }],

  api: async ({ playwright, baseURL, preparacion }, use) => {
    void preparacion;
    const cliente = await playwright.request.newContext({ baseURL });
    await use({ operar: (query, variables) => operar(cliente, query, variables) });
    await cliente.dispose();
  },

  errores: [async ({ page, preparacion }, use) => {
    void preparacion;
    const errores: ErroresNavegador = { consola: [], pagina: [], respuestas5xx: [], csp: [] };
    page.on('console', (mensaje) => {
      const texto = mensaje.text();
      if (/Content Security Policy/i.test(texto)) errores.csp.push(texto);
      if (mensaje.type() === 'error') errores.consola.push(texto);
    });
    page.on('pageerror', (error) => errores.pagina.push(error.message));
    page.on('response', (respuesta) => {
      if (new URL(respuesta.url()).pathname === '/graphql' && respuesta.status() >= 500) {
        errores.respuestas5xx.push(`${respuesta.status()} ${respuesta.request().postData() ?? ''}`);
      }
    });

    await use(errores);

    // E05-CA-03: el recorrido termina sin errores de consola, página, CSP ni 5xx.
    expect(errores).toEqual({ consola: [], pagina: [], respuestas5xx: [], csp: [] });
  }, { auto: true }],
});

export { expect };
