import { defineConfig, devices } from '@playwright/test';

// Configuración común de los recorridos E2E (E04 y E05). El servidor no se
// levanta con `webServer`: el setup global usa el contrato de E03, que crea un
// PostgreSQL 16 descartable y una instancia propia en un puerto efímero.
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './tests/e2e/preparacion-global.ts',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
