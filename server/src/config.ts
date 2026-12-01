import path from 'node:path';
import { fileURLToPath } from 'node:url';

// src/ and dist/ are both one level below the server package root.
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const config = {
  host: '127.0.0.1',
  port: Number(process.env.PORT ?? 3001),
  // Use ":memory:" for an in-memory database.
  databasePath: process.env.DATABASE_PATH ?? path.join(serverRoot, 'local-data', 'orders.sqlite'),
};
