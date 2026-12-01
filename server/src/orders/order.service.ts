import { AppError } from '../errors.js';
import type { OrderRepository } from './order.repository.js';
import { NEXT_STATUS, type Order, type OrderStatus } from './order.types.js';

export interface CreateOrderInput {
  productName: string;
  quantity: number;
  dueDate: string;
}

export function createOrderService(
  repository: OrderRepository,
  now: () => Date = () => new Date(),
) {
  return {
    list(limit: number, offset: number) {
      const { items, total } = repository.list(limit, offset);
      return { items, pagination: { limit, offset, total } };
    },

    create(input: CreateOrderInput): Order {
      const timestamp = now().toISOString();
      return repository.insert({
        ...input,
        status: 'PENDING',
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    },

    transition(id: number, target: OrderStatus): Order {
      const order = repository.findById(id);
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', `Order ${id} was not found.`);

      if (NEXT_STATUS[order.status] !== target) {
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          `Cannot change status from ${order.status} to ${target}.`,
        );
      }
      const updated = repository.updateStatusIfCurrent(
        id,
        order.status,
        target,
        now().toISOString(),
      );
      if (!updated) {
        throw new AppError(409, 'STATUS_CONFLICT', 'Order status changed concurrently; retry.');
      }
      return updated;
    },
  };
}

export type OrderService = ReturnType<typeof createOrderService>;
