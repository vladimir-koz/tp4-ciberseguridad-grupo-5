import { existsSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';

type Resultado = { resultado: 'exito' | 'fallo'; valor: string };
type Decision = { estado: 'admitido'; valor: string } | { estado: 'bloqueado' };
type LimitadorParaPruebas = {
  rateLimitLogin(ip: string, intento: () => Promise<Resultado>): Promise<Decision>;
  cantidadDeEntradas(): number;
  cerrar(): void;
};

const ventana = 15 * 60 * 1000;
const ip = '192.0.2.10';
const otraIp = '192.0.2.11';
const fallo = async (): Promise<Resultado> => ({ resultado: 'fallo', valor: 'rechazado' });
const exito = async (): Promise<Resultado> => ({ resultado: 'exito', valor: 'aceptado' });

let limitador: LimitadorParaPruebas | undefined;

async function prepararLimitador() {
  const archivo = 'src/services/limite-intentos-login.ts';
  expect(existsSync(archivo), 'S26 requiere el servicio compartido de intentos de login.').toBe(true);
  const ruta = '../../src/services/limite-intentos-login';
  const { crearLimitadorLogin } = await import(ruta) as {
    crearLimitadorLogin?: (opciones: { ahora: () => number }) => LimitadorParaPruebas;
  };
  if (!crearLimitadorLogin) throw new Error('S26 requiere una instancia aislable para probar reloj y cierre.');
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));
  limitador = crearLimitadorLogin({ ahora: () => Date.now() });
  return limitador;
}

afterEach(() => {
  try {
    limitador?.cerrar();
  } finally {
    limitador = undefined;
    vi.useRealTimers();
  }
});

async function acumularFallos(limite: LimitadorParaPruebas, cantidad: number) {
  for (let i = 0; i < cantidad; i++) {
    expect(await limite.rateLimitLogin(ip, fallo)).toMatchObject({ estado: 'admitido', valor: 'rechazado' });
  }
}

function diferirIntento() {
  let completar!: (resultado: Resultado) => void;
  const promesa = new Promise<Resultado>((resolve) => { completar = resolve; });
  return { promesa, completar };
}

test('S26-CA-02 conserva fallos entre éxitos, separa IP y recupera cupo al borde', async () => {
  const limite = await prepararLimitador();
  await acumularFallos(limite, 2);
  for (let i = 0; i < 6; i++) {
    expect(await limite.rateLimitLogin(ip, exito)).toMatchObject({ estado: 'admitido', valor: 'aceptado' });
  }
  await acumularFallos(limite, 3);

  const autenticar = vi.fn(exito);
  expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'bloqueado' });
  expect(autenticar).not.toHaveBeenCalled();
  expect(await limite.rateLimitLogin(otraIp, exito)).toMatchObject({ estado: 'admitido' });

  await vi.advanceTimersByTimeAsync(ventana - 1);
  expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'bloqueado' });
  expect(autenticar).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'admitido' });
  expect(autenticar).toHaveBeenCalledOnce();
});

test('S26-CA-02 limpia una IP inactiva y libera su programador al cerrar', async () => {
  const limite = await prepararLimitador();
  await acumularFallos(limite, 1);
  expect(limite.cantidadDeEntradas()).toBe(1);
  await vi.advanceTimersByTimeAsync(2 * ventana);
  expect(limite.cantidadDeEntradas()).toBe(0);

  await acumularFallos(limite, 1);
  limite.cerrar();
  limitador = undefined;
  expect(vi.getTimerCount()).toBe(0);
});

test('S26-CA-04 reserva la última plaza antes de esperar al autenticador y libera el éxito', async () => {
  const limite = await prepararLimitador();
  await acumularFallos(limite, 4);
  const diferido = diferirIntento();
  const autenticar = vi.fn(exito);
  const pendiente = limite.rateLimitLogin(ip, () => diferido.promesa);
  try {
    expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'bloqueado' });
    expect(autenticar).not.toHaveBeenCalled();
  } finally {
    diferido.completar(await exito());
    expect(await pendiente).toMatchObject({ estado: 'admitido' });
  }
  expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'admitido' });
  expect(autenticar).toHaveBeenCalledOnce();
});

test('S26-CA-04 una excepción consume exactamente una plaza y conserva la causa', async () => {
  const limite = await prepararLimitador();
  await acumularFallos(limite, 3);
  const causa = new Error('Fallo sintético del autenticador');
  await expect(limite.rateLimitLogin(ip, async () => { throw causa; })).rejects.toBe(causa);
  await acumularFallos(limite, 1);
  const autenticar = vi.fn(exito);
  expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'bloqueado' });
  expect(autenticar).not.toHaveBeenCalled();
});

test.each(['exito', 'fallo'] as const)(
  'S26-CA-04 conserva reservas que cruzan la ventana y liquida el resultado tardío %s solo una vez',
  async (resultado) => {
    const limite = await prepararLimitador();
    await acumularFallos(limite, 4);
    const diferido = diferirIntento();
    const pendiente = limite.rateLimitLogin(ip, () => diferido.promesa);
    const autenticar = vi.fn(exito);
    try {
      await vi.advanceTimersByTimeAsync(ventana);
      await acumularFallos(limite, 4);
      expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'bloqueado' });
      expect(autenticar).not.toHaveBeenCalled();
    } finally {
      diferido.completar({ resultado, valor: 'tardío' });
      expect(await pendiente).toMatchObject({ estado: 'admitido', valor: 'tardío' });
    }
    if (resultado === 'exito') await acumularFallos(limite, 1);
    expect(await limite.rateLimitLogin(ip, autenticar)).toMatchObject({ estado: 'bloqueado' });
    expect(autenticar).not.toHaveBeenCalled();
  },
);
