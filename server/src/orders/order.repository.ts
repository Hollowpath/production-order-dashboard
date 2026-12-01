import type { Db } from '../db/database.js';
import type { NewOrder, Order, OrderStatus } from './order.types.js';

interface OrderRow {
  id: number;
  product_name: string;
  quantity: number;
  status: OrderStatus;
  due_date: string;
  created_at: string;
  updated_at: string;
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
  };
}

export interface OrderRepository {
  list(limit: number, offset: number): { items: Order[]; total: number };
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
    list(limit, offset) {
      const rows = selectPage.all({ limit, offset }) as OrderRow[];
      const { total } = selectCount.get() as { total: number };
      return { items: rows.map(toOrder), total };
    },
    findById,
    insert(order) {
      const result = insertOrder.run(order);
      return { id: Number(result.lastInsertRowid), ...order };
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
