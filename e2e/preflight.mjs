// Runs before Playwright so occupied ports fail immediately with a clear message, instead of
// Playwright waiting on whatever is listening there.
import { assertPortsFree } from './ports.mjs';

try {
  await assertPortsFree();
} catch (error) {
  console.error(`\nE2E preflight: ${error.message}\n`);
  process.exit(1);
}
