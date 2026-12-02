import { AppError } from '../errors.js';
import type { ListScope, OrderRepository } from './order.repository.js';
import { NEXT_STATUS, type Order, type OrderStatus } from './order.types.js';
import { businessDate, urgencyFor, type Urgency } from './urgency.js';

export interface CreateOrderInput {
  productName: string;
  quantity: number;
  dueDate: string;
}

/** An order as returned by the API: the stored fields plus the derived urgency label. */
export type OrderView = Order & { urgency: Urgency | null };

export function createOrderService(
  repository: OrderRepository,
  now: () => Date = () => new Date(),
) {
  const withUrgency = (order: Order, today = businessDate(now())): OrderView => ({
    ...order,
    urgency: urgencyFor(order, today),
  });

  return {
    list(limit: number, offset: number, scope?: ListScope) {
      const { items, total } = repository.list(limit, offset, scope);
      const today = businessDate(now());
      return {
        items: items.map((order) => withUrgency(order, today)),
        pagination: { limit, offset, total },
      };
    },

    create(input: CreateOrderInput): OrderView {
      const timestamp = now().toISOString();
      return withUrgency(
        repository.insert({
          ...input,
          status: 'PENDING',
          createdAt: timestamp,
          updatedAt: timestamp,
        }),
      );
    },

    transition(id: number, target: OrderStatus): OrderView {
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
      return withUrgency(updated);
    },
  };
}

export type OrderService = ReturnType<typeof createOrderService>;
