import { iniciarEntornoE2E } from '../fixtures/entorno-e2e';

/**
 * Setup común de la corrida: un entorno E03 por ejecución de Playwright.
 * La dirección y el token viajan a los workers por variables de entorno del
 * ejecutor; las páginas nunca reciben el token.
 */
export default async function prepararCorrida(): Promise<() => Promise<void>> {
  const entorno = await iniciarEntornoE2E();
  process.env.ORIGEN_E2E_BASE_URL = entorno.baseURL;
  process.env.ORIGEN_E2E_TOKEN = entorno.tokenFixtures;
  return () => entorno.cerrar();
}
