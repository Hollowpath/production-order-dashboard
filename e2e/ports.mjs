import net from 'node:net';

// Dedicated ports for the browser test stack, so it never collides with `npm run dev` (3001 / 5173).
export const API_PORT = 4397;
export const WEB_PORT = 4398;
// Test-only hook that reseeds the in-memory database between specs (see e2e/stack.mjs).
export const RESET_PORT = 4399;

function assertPortFree(port, label) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', (error) =>
      reject(
        new Error(
          error.code === 'EADDRINUSE'
            ? `${label} port ${port} is already in use. Stop whatever is using it, or change the ports in e2e/ports.mjs.`
            : `cannot check ${label} port ${port}: ${error.message}`,
        ),
      ),
    );
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve()));
  });
}

/** Rejects with a clear message if either dedicated port is taken. */
export async function assertPortsFree() {
  await assertPortFree(API_PORT, 'API');
  await assertPortFree(WEB_PORT, 'client');
  await assertPortFree(RESET_PORT, 'reset');
}
