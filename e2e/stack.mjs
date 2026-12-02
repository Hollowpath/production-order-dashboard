// Test stack for the Playwright suite, in one process so that stopping it leaves nothing behind:
// the compiled API on an isolated in-memory SQLite database (seeded like the demo), plus the Vite
// dev server on dedicated ports, proxying /api to that API.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { createServer } from 'vite';
import { API_PORT as apiPort, WEB_PORT as webPort, assertPortsFree } from './ports.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(`\nE2E stack: ${message}\n`);
  process.exit(1);
}

try {
  await assertPortsFree();
} catch (error) {
  fail(error.message);
}

let server;
let db;
try {
  const { createApp } = await import('../server/dist/app.js');
  const { openDatabase } = await import('../server/dist/db/database.js');
  const { seedIfEmpty } = await import('../server/dist/seed.js');
  db = openDatabase(':memory:');
  seedIfEmpty(db);
  server = await new Promise((resolve, reject) => {
    const listening = createApp(db).listen(apiPort, '127.0.0.1', () => resolve(listening));
    listening.once('error', reject);
  });
} catch (error) {
  fail(
    `could not start the API (${error.message}). Build it first with "npm run build -w @order-dashboard/server".`,
  );
}

const vite = await createServer({
  root: path.join(root, 'client'),
  configFile: false,
  plugins: [vue()],
  logLevel: 'warn',
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
});
await vite.listen();
console.log(`E2E stack ready: client http://127.0.0.1:${webPort}, API http://127.0.0.1:${apiPort}`);

async function shutdown() {
  await vite.close();
  await new Promise((resolve) => server.close(resolve));
  db.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
