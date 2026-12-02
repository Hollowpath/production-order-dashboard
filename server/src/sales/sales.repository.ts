import type { Db } from '../db/database.js';
import {
  deliveryReference,
  salesOrderNumber,
  type Item,
  type NewSalesOrder,
  type SalesOrder,
  type SalesOrderStatus,
  type SalesScope,
} from './sales.types.js';
import type { OrderStatus } from '../orders/order.types.js';

interface SalesOrderRow {
  id: number;
  customer_name: string;
  quantity: number;
  status: SalesOrderStatus;
  created_at: string;
  updated_at: string;
  item_code: string;
  item_name: string;
  item_unit: string;
  item_on_hand: number;
  item_make_to_order: number;
  production_id: number | null;
  production_status: OrderStatus | null;
  production_due_date: string | null;
  delivery_id: number | null;
  delivery_created_at: string | null;
}

interface ItemRow {
  code: string;
  name: string;
  unit: string;
  on_hand: number;
  make_to_order: number;
}

const toItem = (row: ItemRow): Item => ({
  code: row.code,
  name: row.name,
  unit: row.unit,
  onHand: row.on_hand,
  makeToOrder: row.make_to_order === 1,
});

function toSalesOrder(row: SalesOrderRow): SalesOrder {
  return {
    id: row.id,
    number: salesOrderNumber(row.id),
    customerName: row.customer_name,
    item: {
      code: row.item_code,
      name: row.item_name,
      unit: row.item_unit,
      onHand: row.item_on_hand,
      makeToOrder: row.item_make_to_order === 1,
    },
    quantity: row.quantity,
    status: row.status,
    delivery:
      row.delivery_id !== null && row.delivery_created_at !== null
        ? { reference: deliveryReference(row.delivery_id), createdAt: row.delivery_created_at }
        : null,
    production:
      row.production_id !== null && row.production_status !== null && row.production_due_date
        ? { id: row.production_id, status: row.production_status, dueDate: row.production_due_date }
        : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * What `createDelivery` found. `not_issued` covers a draft order; `missing` an unknown id;
 * `blocked` a make-to-order order whose production order is missing or not Completed.
 */
export type DeliveryInsertResult = 'created' | 'not_issued' | 'duplicate' | 'missing' | 'blocked';

/** What `createProductionOrder` found. */
export type ProductionInsertResult =
  'created' | 'not_issued' | 'not_make_to_order' | 'duplicate' | 'missing';

export interface SalesRepository {
  searchItems(query: string, limit: number): Item[];
  findItem(code: string): Item | undefined;
  insertItem(item: Item): void;
  /**
   * Creates a Pending production order from an issued make-to-order sales order, in one statement.
   * Product name and quantity are copied from the item and the sales order, not supplied by callers.
   * A partial UNIQUE index on the source sales order is the final guard against duplicates.
   */
  createProductionOrder(id: number, dueDate: string, createdAt: string): ProductionInsertResult;
  countItems(): number;
  /** Newest first. "unfinished" excludes orders that already have a delivery record, before paging. */
  list(limit: number, offset: number, scope?: SalesScope): { items: SalesOrder[]; total: number };
  findById(id: number): SalesOrder | undefined;
  insert(order: NewSalesOrder): SalesOrder;
  /** Moves DRAFT to ISSUED only if the order is still a draft; returns undefined otherwise. */
  issueIfDraft(id: number, updatedAt: string): SalesOrder | undefined;
  /**
   * Inserts the delivery record only for an ISSUED order (and, for a make-to-order item, only once
   * its production order is Completed), in one statement. The UNIQUE constraint on
   * `sales_order_id` is the final guard against duplicates, including concurrent requests.
   */
  createDelivery(id: number, createdAt: string): DeliveryInsertResult;
  insertIssuedWithDelivery(order: NewSalesOrder, deliveryCreatedAt: string): SalesOrder;
}

const SELECT_ORDERS = `
  SELECT s.id, s.customer_name, s.quantity, s.status, s.created_at, s.updated_at,
         i.code AS item_code, i.name AS item_name, i.unit AS item_unit, i.on_hand AS item_on_hand,
         i.make_to_order AS item_make_to_order,
         p.id AS production_id, p.status AS production_status, p.due_date AS production_due_date,
         d.id AS delivery_id, d.created_at AS delivery_created_at
  FROM sales_orders s
  JOIN items i ON i.code = s.item_code
  LEFT JOIN orders p ON p.source_sales_order_id = s.id
  LEFT JOIN deliveries d ON d.sales_order_id = s.id`;

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
const likePattern = (query: string) => `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function createSalesRepository(db: Db): SalesRepository {
  const searchItems = db.prepare(
    `SELECT * FROM items
     WHERE code LIKE @pattern ESCAPE '\\' OR name LIKE @pattern ESCAPE '\\'
     ORDER BY code ASC LIMIT @limit`,
  );
  const selectItem = db.prepare('SELECT * FROM items WHERE code = ?');
  const insertItem = db.prepare(
    `INSERT INTO items (code, name, unit, on_hand, make_to_order)
     VALUES (@code, @name, @unit, @onHand, @makeToOrder)`,
  );
  const countItems = db.prepare('SELECT COUNT(*) AS total FROM items');

  const selectPage = db.prepare(`${SELECT_ORDERS} ORDER BY s.id DESC LIMIT @limit OFFSET @offset`);
  const selectCount = db.prepare('SELECT COUNT(*) AS total FROM sales_orders');
  const selectUnfinishedPage = db.prepare(
    `${SELECT_ORDERS} WHERE d.id IS NULL ORDER BY s.id DESC LIMIT @limit OFFSET @offset`,
  );
  const selectUnfinishedCount = db.prepare(
    `SELECT COUNT(*) AS total FROM sales_orders s
     LEFT JOIN deliveries d ON d.sales_order_id = s.id WHERE d.id IS NULL`,
  );
  const selectById = db.prepare(`${SELECT_ORDERS} WHERE s.id = ?`);
  const insertOrder = db.prepare(
    `INSERT INTO sales_orders (customer_name, item_code, quantity, status, created_at, updated_at)
     VALUES (@customerName, @itemCode, @quantity, 'DRAFT', @createdAt, @createdAt)`,
  );
  const issue = db.prepare(
    "UPDATE sales_orders SET status = 'ISSUED', updated_at = @updatedAt WHERE id = @id AND status = 'DRAFT'",
  );
  const insertDelivery = db.prepare(
    `INSERT INTO deliveries (sales_order_id, created_at)
     SELECT s.id, @createdAt
     FROM sales_orders s
     JOIN items i ON i.code = s.item_code
     LEFT JOIN orders p ON p.source_sales_order_id = s.id
     WHERE s.id = @id AND s.status = 'ISSUED'
       AND (i.make_to_order = 0 OR p.status = 'COMPLETED')`,
  );
  const insertProduction = db.prepare(
    `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at,
                         source_sales_order_id)
     SELECT i.name, s.quantity, 'PENDING', @dueDate, @createdAt, @createdAt, s.id
     FROM sales_orders s JOIN items i ON i.code = s.item_code
     WHERE s.id = @id AND s.status = 'ISSUED' AND i.make_to_order = 1`,
  );
  const markIssued = db.prepare('UPDATE sales_orders SET status = ? WHERE id = ?');

  const findById = (id: number) => {
    const row = selectById.get(id) as SalesOrderRow | undefined;
    return row ? toSalesOrder(row) : undefined;
  };
  const insert = (order: NewSalesOrder) => {
    const result = insertOrder.run(order);
    return findById(Number(result.lastInsertRowid)) as SalesOrder;
  };

  return {
    searchItems: (query, limit) =>
      (searchItems.all({ pattern: likePattern(query), limit }) as ItemRow[]).map(toItem),
    findItem(code) {
      const row = selectItem.get(code) as ItemRow | undefined;
      return row ? toItem(row) : undefined;
    },
    insertItem: (item) => void insertItem.run({ ...item, makeToOrder: item.makeToOrder ? 1 : 0 }),
    createProductionOrder(id, dueDate, createdAt) {
      try {
        if (insertProduction.run({ id, dueDate, createdAt }).changes === 1) return 'created';
      } catch (error) {
        if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return 'duplicate';
        throw error;
      }
      const order = findById(id);
      if (!order) return 'missing';
      if (order.status !== 'ISSUED') return 'not_issued';
      if (!order.item.makeToOrder) return 'not_make_to_order';
      return 'duplicate';
    },
    countItems: () => (countItems.get() as { total: number }).total,
    list(limit, offset, scope) {
      const unfinished = scope === 'unfinished';
      const rows = (unfinished ? selectUnfinishedPage : selectPage).all({
        limit,
        offset,
      }) as SalesOrderRow[];
      const { total } = (unfinished ? selectUnfinishedCount : selectCount).get() as {
        total: number;
      };
      return { items: rows.map(toSalesOrder), total };
    },
    findById,
    insert,
    issueIfDraft(id, updatedAt) {
      return issue.run({ id, updatedAt }).changes === 1 ? findById(id) : undefined;
    },
    createDelivery(id, createdAt) {
      try {
        if (insertDelivery.run({ id, createdAt }).changes === 1) return 'created';
      } catch (error) {
        if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return 'duplicate';
        throw error;
      }
      const order = findById(id);
      if (!order) return 'missing';
      if (order.status !== 'ISSUED') return 'not_issued';
      return order.delivery ? 'duplicate' : 'blocked';
    },
    insertIssuedWithDelivery(order, deliveryCreatedAt) {
      return db.transaction(() => {
        const created = insert(order);
        markIssued.run('ISSUED', created.id);
        insertDelivery.run({ id: created.id, createdAt: deliveryCreatedAt });
        return findById(created.id) as SalesOrder;
      })();
    },
  };
}
