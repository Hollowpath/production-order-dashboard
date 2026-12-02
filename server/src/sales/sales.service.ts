import { AppError } from '../errors.js';
import type { SalesRepository } from './sales.repository.js';
import { STATUS_LABEL } from './sales.labels.js';
import type { NewSalesOrder, SalesOrder, SalesScope } from './sales.types.js';

export const ITEM_SEARCH_LIMIT = 20;

export function createSalesService(
  repository: SalesRepository,
  now: () => Date = () => new Date(),
) {
  const requireOrder = (id: number): SalesOrder => {
    const order = repository.findById(id);
    if (!order)
      throw new AppError(404, 'SALES_ORDER_NOT_FOUND', `Sales order ${id} was not found.`);
    return order;
  };

  return {
    searchItems: (query: string) => ({ items: repository.searchItems(query, ITEM_SEARCH_LIMIT) }),

    list(limit: number, offset: number, scope?: SalesScope) {
      const { items, total } = repository.list(limit, offset, scope);
      return { items, pagination: { limit, offset, total } };
    },

    /** Saves a Draft. On-hand stock is informational, so the quantity is not checked against it. */
    createDraft(input: Omit<NewSalesOrder, 'createdAt'>): SalesOrder {
      if (!repository.findItem(input.itemCode)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Request validation failed.', [
          { field: 'itemCode', message: 'Choose an item from the catalog.' },
        ]);
      }
      return repository.insert({ ...input, createdAt: now().toISOString() });
    },

    issue(id: number): SalesOrder {
      const order = requireOrder(id);
      if (order.status !== 'DRAFT') {
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          `${order.number} is already issued; only a draft can be issued.`,
        );
      }
      const issued = repository.issueIfDraft(id, now().toISOString());
      if (!issued) {
        throw new AppError(409, 'STATUS_CONFLICT', 'Sales order changed concurrently; retry.');
      }
      return issued;
    },

    /**
     * Creates a Pending production order for an issued make-to-order sales order. Product, quantity
     * and source come from the sales order; the caller supplies only the due date.
     */
    createProductionOrder(id: number, dueDate: string): SalesOrder {
      const order = requireOrder(id);
      const result = repository.createProductionOrder(id, dueDate, now().toISOString());
      if (result === 'not_issued') {
        throw new AppError(
          409,
          'ORDER_NOT_ISSUED',
          `${order.number} is a draft; issue it before creating a production order.`,
        );
      }
      if (result === 'not_make_to_order') {
        throw new AppError(
          409,
          'NOT_MAKE_TO_ORDER',
          `${order.item.name} is not a make-to-order item, so ${order.number} needs no production order.`,
        );
      }
      if (result === 'duplicate') {
        const existing = repository.findById(id)?.production;
        throw new AppError(
          409,
          'PRODUCTION_ALREADY_EXISTS',
          existing
            ? `${order.number} already has production order ${existing.id}.`
            : `${order.number} already has a production order.`,
        );
      }
      return requireOrder(id);
    },

    /**
     * Creates the single linked delivery record for an issued order. It does not reserve or deduct
     * stock and does not mark anything shipped (a local rule of this app).
     */
    createDelivery(id: number): SalesOrder {
      const order = requireOrder(id);
      if (order.delivery) throw duplicateDelivery(order);
      const early = deliveryBlocker(order);
      if (early && order.status === 'ISSUED') throw early;
      const result = repository.createDelivery(id, now().toISOString());
      if (result === 'duplicate')
        throw duplicateDelivery(order, repository.findById(id)?.delivery?.reference);
      if (result === 'not_issued') {
        throw new AppError(
          409,
          'ORDER_NOT_ISSUED',
          `${order.number} is a draft; issue it before creating a delivery record.`,
        );
      }
      if (result === 'blocked') {
        // Production changed between the read and the insert; explain with the current state.
        throw deliveryBlocker(requireOrder(id)) ?? duplicateDelivery(order);
      }
      if (result === 'missing') requireOrder(id);
      return requireOrder(id);
    },
  };
}

/** The reason a delivery cannot be created yet for a make-to-order order, or null if none. */
function deliveryBlocker(order: SalesOrder): AppError | null {
  if (!order.item.makeToOrder) return null;
  if (!order.production) {
    return new AppError(
      409,
      'PRODUCTION_REQUIRED',
      `${order.number} is make-to-order: create its production order first.`,
    );
  }
  if (order.production.status !== 'COMPLETED') {
    return new AppError(
      409,
      'PRODUCTION_NOT_COMPLETED',
      `${order.number} is waiting for production order ${order.production.id} (${STATUS_LABEL[order.production.status]}). Delivery can be created once it is Completed.`,
    );
  }
  return null;
}

function duplicateDelivery(order: SalesOrder, reference?: string): AppError {
  const existing = reference ?? order.delivery?.reference;
  return new AppError(
    409,
    'DELIVERY_ALREADY_EXISTS',
    existing
      ? `${order.number} already has delivery record ${existing}.`
      : `${order.number} already has a delivery record.`,
  );
}

export type SalesService = ReturnType<typeof createSalesService>;
