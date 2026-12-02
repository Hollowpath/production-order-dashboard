import type { Db } from '../db/database.js';
import { salesOrderNumber } from '../sales/sales.types.js';
import type { NewOrder, Order, OrderStatus } from './order.types.js';

interface OrderRow {
  id: number;
  product_name: string;
  quantity: number;
  status: OrderStatus;
  due_date: string;
  created_at: string;
  updated_at: string;
  source_sales_order_id: number | null;
}

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sourceSalesOrder:
      row.source_sales_order_id === null
        ? null
        : { id: row.source_sales_order_id, number: salesOrderNumber(row.source_sales_order_id) },
  };
}

export type ListScope = 'open' | undefined;

export interface OrderRepository {
  /** Pages in due-date, then id order. With scope "open", completed orders are excluded before paging. */
  list(limit: number, offset: number, scope?: ListScope): { items: Order[]; total: number };
  findById(id: number): Order | undefined;
  insert(order: NewOrder): Order;
  /** Sets the status only if the order is still in `expected`; returns undefined otherwise. */
  updateStatusIfCurrent(
    id: number,
    expected: OrderStatus,
    next: OrderStatus,
    updatedAt: string,
  ): Order | undefined;
  count(): number;
}

export function createOrderRepository(db: Db): OrderRepository {
  const selectPage = db.prepare(
    'SELECT * FROM orders ORDER BY due_date ASC, id ASC LIMIT @limit OFFSET @offset',
  );
  const selectCount = db.prepare('SELECT COUNT(*) AS total FROM orders');
  const selectOpenPage = db.prepare(
    `SELECT * FROM orders WHERE status <> 'COMPLETED'
     ORDER BY due_date ASC, id ASC LIMIT @limit OFFSET @offset`,
  );
  const selectOpenCount = db.prepare(
    "SELECT COUNT(*) AS total FROM orders WHERE status <> 'COMPLETED'",
  );
  const selectById = db.prepare('SELECT * FROM orders WHERE id = ?');
  const insertOrder = db.prepare(
    `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
     VALUES (@productName, @quantity, @status, @dueDate, @createdAt, @updatedAt)`,
  );
  const updateStatus = db.prepare(
    'UPDATE orders SET status = @next, updated_at = @updatedAt WHERE id = @id AND status = @expected',
  );

  const findById = (id: number) => {
    const row = selectById.get(id) as OrderRow | undefined;
    return row ? toOrder(row) : undefined;
  };

  return {
    list(limit, offset, scope) {
      const open = scope === 'open';
      const rows = (open ? selectOpenPage : selectPage).all({ limit, offset }) as OrderRow[];
      const { total } = (open ? selectOpenCount : selectCount).get() as { total: number };
      return { items: rows.map(toOrder), total };
    },
    findById,
    insert(order) {
      const result = insertOrder.run(order);
      return { id: Number(result.lastInsertRowid), ...order, sourceSalesOrder: null };
    },
    updateStatusIfCurrent(id, expected, next, updatedAt) {
      const result = updateStatus.run({ id, expected, next, updatedAt });
      return result.changes === 1 ? findById(id) : undefined;
    },
    count() {
      return (selectCount.get() as { total: number }).total;
    },
  };
}
