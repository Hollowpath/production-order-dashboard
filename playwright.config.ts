import { defineConfig, devices } from '@playwright/test';
import { WEB_PORT } from './e2e/ports.mjs';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e/stack.mjs',
    url: `http://127.0.0.1:${WEB_PORT}/`,
    // Never adopt a server that is already listening: the suite needs its own seeded database.
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
