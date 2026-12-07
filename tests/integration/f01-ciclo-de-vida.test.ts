import { once } from 'node:events';
import { Server } from 'node:http';
import type { ApolloServer } from '@apollo/server';
import { expect, test, vi } from 'vitest';
import * as aplicacion from '../../src/app';
import * as datos from '../../src/inicializar';
import { pool } from '../../src/db';

test('F01-CA-09 inicia Apollo y cierra los recursos según su propiedad', async () => {
  const crearAplicacion = Reflect.get(aplicacion, 'crearAplicacion') as
    (() => Promise<{ apollo: ApolloServer; cerrar: () => Promise<void> }>) | undefined;
  expect(crearAplicacion, 'La composición aún no expone inicio y cierre de Apollo').toBeTypeOf('function');
  if (!crearAplicacion) return;
  const escuchar = vi.spyOn(Server.prototype, 'listen');
  const sembrar = vi.spyOn(datos, 'inicializarBase');
  const cerrarPool = vi.spyOn(pool, 'end');
  try {
    const instancia = await crearAplicacion();
    const detenerApollo = vi.spyOn(instancia.apollo, 'stop');
    try {
      // No usamos executeOperation: puede iniciar Apollo por sí mismo y ocultar el fallo.
      expect(() => instancia.apollo.assertStarted('F01-CA-09')).not.toThrow();
      expect(escuchar).not.toHaveBeenCalled();
      expect(sembrar).not.toHaveBeenCalled();
    } finally {
      await instancia.cerrar();
    }
    await instancia.cerrar();
    expect(detenerApollo).toHaveBeenCalledTimes(1);
    expect(cerrarPool).not.toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
  }
});

test('F01-CA-09 drena HTTP, Apollo y PostgreSQL al recibir SIGTERM', async () => {
  const { spawn } = await import('node:child_process');
  const proceso = spawn(process.execPath, [
    '--require', './tests/fixtures/f01-observar-cierre.cjs', '--import', 'tsx', 'src/server.ts',
  ], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  const salida = once(proceso, 'close');
  const eventos: unknown[] = [];
  let registro = '';
  proceso.stderr?.on('data', (dato: Buffer) => { registro += dato.toString(); });
  let plazo: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      new Promise<void>((resolver) => {
        proceso.on('message', (evento) => {
          eventos.push(evento);
          if (evento === 'http-escuchando') resolver();
        });
      }),
      salida.then(() => { throw new Error(`El proceso salió antes de escuchar. ${registro}`); }),
      new Promise<never>((_, rechazar) => {
        plazo = setTimeout(() => rechazar(new Error(`El proceso no quedó listo. ${registro}`)), 6000);
      }),
    ]);
    expect.soft(eventos[0], 'Apollo debe estar iniciado antes de escuchar HTTP').toBe('apollo-iniciado');
    proceso.kill('SIGTERM');
    await Promise.race([
      salida,
      new Promise<never>((_, rechazar) => {
        clearTimeout(plazo);
        plazo = setTimeout(() => rechazar(new Error('El proceso no terminó tras SIGTERM.')), 5000);
      }),
    ]);
    for (const evento of ['http-cerrado', 'apollo-cerrado', 'pool-cerrado']) {
      expect.soft(eventos.filter((recibido) => recibido === evento), evento).toHaveLength(1);
    }
    expect.soft(eventos.at(-1), 'El pool se cierra al final').toBe('pool-cerrado');
  } finally {
    clearTimeout(plazo);
    if (proceso.exitCode === null && proceso.signalCode === null) proceso.kill('SIGKILL');
    await salida;
  }
});
