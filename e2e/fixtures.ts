import { test as base, expect } from '@playwright/test';
import { RESET_PORT } from './ports.mjs';

// Every spec starts from a freshly seeded in-memory database: the stack resets it before each test.
// Specs therefore do not depend on each other or on the order the files run in.
export const test = base.extend<{ freshSeed: void }>({
  freshSeed: [
    async ({ request }, use) => {
      const response = await request.post(`http://127.0.0.1:${RESET_PORT}/reset`);
      if (!response.ok())
        throw new Error(`Could not reseed the test database (${response.status()}).`);
      await use();
    },
    { auto: true },
  ],
});

export { expect };
