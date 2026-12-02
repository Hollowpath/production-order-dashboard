import type { Db } from '../db/database.js';
import { addDays } from '../seed.js';
import { businessDate } from '../orders/urgency.js';
import { createSalesRepository } from './sales.repository.js';
import type { Item } from './sales.types.js';

// Synthetic catalog. Stock figures are made up and informational only.
export const SEED_ITEMS: readonly Item[] = [
  {
    code: 'AL-BRK-A12',
    name: 'Aluminium bracket A12',
    unit: 'PCS',
    onHand: 1713,
    makeToOrder: false,
  },
  { code: 'RB-GSK-G7', name: 'Rubber gasket G7', unit: 'PCS', onHand: 420, makeToOrder: false },
  { code: 'ST-HNG-H4', name: 'Steel hinge H4', unit: 'PCS', onHand: 2250, makeToOrder: false },
  { code: 'CU-BSB-C2', name: 'Copper busbar C2', unit: 'PCS', onHand: 96, makeToOrder: false },
  { code: 'NY-BSH-N15', name: 'Nylon bushing N15', unit: 'PCS', onHand: 880, makeToOrder: false },
  { code: 'BR-FIT-B9', name: 'Brass fitting B9', unit: 'PCS', onHand: 310, makeToOrder: false },
  { code: 'ST-SHF-S30', name: 'Steel shaft S30', unit: 'PCS', onHand: 64, makeToOrder: true },
  { code: 'PL-HSG-P21', name: 'Polymer housing P21', unit: 'PCS', onHand: 540, makeToOrder: false },
  { code: 'FS-BLT-M8', name: 'Hex bolt M8 x 40', unit: 'BOX', onHand: 75, makeToOrder: false },
  { code: 'FS-NUT-M8', name: 'Hex nut M8', unit: 'BOX', onHand: 120, makeToOrder: false },
  { code: 'LB-OIL-5L', name: 'Machine oil 5 L', unit: 'CAN', onHand: 18, makeToOrder: false },
  {
    code: 'PK-CRT-L',
    name: 'Packing carton, large',
    unit: 'PCS',
    onHand: 2600,
    makeToOrder: false,
  },
];

interface SeedSalesOrder {
  customerName: string;
  itemCode: string;
  quantity: number;
  /** DRAFT stays a draft; ISSUED is issued; DELIVERED is issued with a linked delivery record. */
  stage: 'DRAFT' | 'ISSUED' | 'DELIVERED';
  createdDaysAgo: number;
}

// Oldest first, so ids and numbers read naturally. Unfinished shows four; All adds two delivered.
// SO-0003 is an issued make-to-order order (Steel shaft S30) awaiting its production order.
const SEED_ORDERS: readonly SeedSalesOrder[] = [
  {
    customerName: 'Harbour Line Fabrication',
    itemCode: 'ST-HNG-H4',
    quantity: 400,
    stage: 'DELIVERED',
    createdDaysAgo: 9,
  },
  {
    customerName: 'Northgate Appliances',
    itemCode: 'AL-BRK-A12',
    quantity: 250,
    stage: 'DELIVERED',
    createdDaysAgo: 7,
  },
  {
    customerName: 'Tanjung Pump Works',
    itemCode: 'ST-SHF-S30',
    quantity: 40,
    stage: 'ISSUED',
    createdDaysAgo: 5,
  },
  {
    customerName: 'Lakeside Cabinet Co.',
    itemCode: 'FS-BLT-M8',
    quantity: 40,
    stage: 'ISSUED',
    createdDaysAgo: 3,
  },
  {
    customerName: 'Orchid Electrical',
    itemCode: 'CU-BSB-C2',
    quantity: 120,
    stage: 'DRAFT',
    createdDaysAgo: 2,
  },
  {
    customerName: 'Bayview Marine Supply',
    itemCode: 'LB-OIL-5L',
    quantity: 30,
    stage: 'DRAFT',
    createdDaysAgo: 1,
  },
];

/**
 * Inserts the synthetic catalog and sales orders only when the catalog is empty; existing data is
 * never touched. Returns how many sales orders were inserted.
 */
export function seedSalesIfEmpty(db: Db, now: () => Date = () => new Date()): number {
  const repository = createSalesRepository(db);
  if (repository.countItems() > 0) return 0;
  const today = businessDate(now());
  db.transaction(() => {
    SEED_ITEMS.forEach((item) => repository.insertItem(item));
    for (const spec of SEED_ORDERS) {
      const createdAt = `${addDays(today, -spec.createdDaysAgo)}T08:00:00.000Z`;
      const input = {
        customerName: spec.customerName,
        itemCode: spec.itemCode,
        quantity: spec.quantity,
        createdAt,
      };
      if (spec.stage === 'DELIVERED') {
        repository.insertIssuedWithDelivery(input, createdAt);
      } else {
        const order = repository.insert(input);
        if (spec.stage === 'ISSUED') repository.issueIfDraft(order.id, createdAt);
      }
    }
  })();
  return SEED_ORDERS.length;
}
