import type { Db } from './db/database.js';
import { createOrderRepository } from './orders/order.repository.js';
import type { NewOrder } from './orders/order.types.js';

function sample(
  productName: string,
  quantity: number,
  status: NewOrder['status'],
  dueDate: string,
  timestamp: string,
): NewOrder {
  return { productName, quantity, status, dueDate, createdAt: timestamp, updatedAt: timestamp };
}

// Fixed synthetic data so every environment seeds identically.
const SEED_ORDERS: readonly NewOrder[] = [
  sample('Aluminium bracket A12', 500, 'COMPLETED', '2026-01-09', '2026-01-02T08:00:00.000Z'),
  sample('Steel hinge H4', 1200, 'IN_PROGRESS', '2026-01-20', '2026-01-05T09:30:00.000Z'),
  sample('Rubber gasket G7', 3000, 'PENDING', '2026-01-20', '2026-01-06T10:15:00.000Z'),
  sample('Copper busbar C2', 80, 'PENDING', '2026-02-03', '2026-01-08T11:00:00.000Z'),
  sample('Nylon bushing N15', 750, 'IN_PROGRESS', '2026-02-14', '2026-01-12T13:45:00.000Z'),
  sample('Brass fitting B9', 240, 'PENDING', '2026-03-01', '2026-01-15T14:20:00.000Z'),
  sample('Steel shaft S30', 60, 'PENDING', '2026-03-15', '2026-01-19T07:50:00.000Z'),
  sample('Polymer housing P21', 400, 'COMPLETED', '2026-03-31', '2026-01-22T15:05:00.000Z'),
];

/** Inserts the sample orders only when the table is empty. Returns how many were inserted. */
export function seedIfEmpty(db: Db): number {
  const repository = createOrderRepository(db);
  if (repository.count() > 0) return 0;
  db.transaction(() => SEED_ORDERS.forEach((order) => repository.insert(order)))();
  return SEED_ORDERS.length;
}
