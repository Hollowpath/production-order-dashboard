import type { Db } from './db/database.js';
import { createOrderRepository } from './orders/order.repository.js';
import type { NewOrder, OrderStatus } from './orders/order.types.js';
import { businessDate } from './orders/urgency.js';

/** Adds whole days to a YYYY-MM-DD calendar date; no time zone is involved. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

interface SeedSpec {
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Due date relative to today's business date: negative is past, 0 is today. */
  dueInDays: number;
  /** Creation date, this many days before today's business date. */
  createdDaysAgo: number;
}

// Synthetic orders chosen so a fresh demo always shows every Open-queue case:
// 2 overdue, 2 due today, 2 due later, and 2 completed.
const SEED_SPECS: readonly SeedSpec[] = [
  {
    productName: 'Aluminium bracket A12',
    quantity: 500,
    status: 'COMPLETED',
    dueInDays: -9,
    createdDaysAgo: 14,
  },
  {
    productName: 'Rubber gasket G7',
    quantity: 3000,
    status: 'PENDING',
    dueInDays: -6,
    createdDaysAgo: 12,
  },
  {
    productName: 'Steel hinge H4',
    quantity: 1200,
    status: 'IN_PROGRESS',
    dueInDays: -3,
    createdDaysAgo: 11,
  },
  {
    productName: 'Copper busbar C2',
    quantity: 80,
    status: 'PENDING',
    dueInDays: 0,
    createdDaysAgo: 9,
  },
  {
    productName: 'Nylon bushing N15',
    quantity: 750,
    status: 'IN_PROGRESS',
    dueInDays: 0,
    createdDaysAgo: 8,
  },
  {
    productName: 'Brass fitting B9',
    quantity: 240,
    status: 'PENDING',
    dueInDays: 4,
    createdDaysAgo: 6,
  },
  {
    productName: 'Steel shaft S30',
    quantity: 60,
    status: 'PENDING',
    dueInDays: 12,
    createdDaysAgo: 4,
  },
  {
    productName: 'Polymer housing P21',
    quantity: 400,
    status: 'COMPLETED',
    dueInDays: -2,
    createdDaysAgo: 10,
  },
];

/** Builds the sample orders, dated relative to the business date (Asia/Kuala_Lumpur) at `now`. */
export function buildSeedOrders(now: Date): NewOrder[] {
  const today = businessDate(now);
  return SEED_SPECS.map((spec) => {
    const timestamp = `${addDays(today, -spec.createdDaysAgo)}T08:00:00.000Z`;
    return {
      productName: spec.productName,
      quantity: spec.quantity,
      status: spec.status,
      dueDate: addDays(today, spec.dueInDays),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });
}

/**
 * Inserts the sample orders only when the table is empty; existing data is never touched.
 * Returns how many orders were inserted.
 */
export function seedIfEmpty(db: Db, now: () => Date = () => new Date()): number {
  const repository = createOrderRepository(db);
  if (repository.count() > 0) return 0;
  const orders = buildSeedOrders(now());
  db.transaction(() => orders.forEach((order) => repository.insert(order)))();
  return orders.length;
}
