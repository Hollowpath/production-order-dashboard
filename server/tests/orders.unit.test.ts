import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import { createOrderSchema } from '../src/orders/order.schemas.js';
import type { OrderRepository } from '../src/orders/order.repository.js';
import { createOrderService } from '../src/orders/order.service.js';
import type { Order } from '../src/orders/order.types.js';

describe('createOrderSchema', () => {
  it.each([0, -1, 1.5, '3'])('rejects invalid quantity %j', (quantity) => {
    const result = createOrderSchema.safeParse({
      productName: 'Steel bracket B1',
      quantity,
      dueDate: '2026-06-30',
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(['quantity']);
  });
});

describe('order service', () => {
  function fakeRepository(order: Order) {
    const writes: string[] = [];
    const repository: OrderRepository = {
      list: () => ({ items: [order], total: 1 }),
      findById: (id) => (id === order.id ? order : undefined),
      insert: () => {
        writes.push('insert');
        return order;
      },
      updateStatusIfCurrent: () => {
        writes.push('updateStatusIfCurrent');
        return order;
      },
      count: () => 1,
    };
    return { repository, writes };
  }

  it('rejects a skipped transition with 409 and does not write', () => {
    const pending: Order = {
      id: 7,
      productName: 'Gear G5',
      quantity: 10,
      status: 'PENDING',
      dueDate: '2026-06-30',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      sourceSalesOrder: null,
    };
    const { repository, writes } = fakeRepository(pending);
    const service = createOrderService(repository);

    let thrown: unknown;
    try {
      service.transition(7, 'COMPLETED');
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(AppError);
    expect(thrown).toMatchObject({ status: 409, code: 'INVALID_STATUS_TRANSITION' });
    expect(writes).toEqual([]);
  });
});
