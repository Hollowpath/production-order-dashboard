export type OrderStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

/** Derived by the API from the due date and the business date; null when there is none. */
export type Urgency = 'overdue' | 'due_today';

export type OrderView = 'open' | 'all';

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
  urgency: Urgency | null;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  limit: number;
  offset: number;
  total: number;
}

export interface OrderPage {
  items: Order[];
  pagination: Pagination;
}

export interface NewOrderInput {
  productName: string;
  quantity: number | undefined;
  dueDate: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldError[] = [],
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: { method: string; body: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: init?.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(init ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Please try again.');
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: Partial<ApiError> } | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? `The request failed (HTTP ${response.status}).`,
      error?.details ?? [],
    );
  }
  return body as T;
}

export function listOrders(offset: number, view: OrderView): Promise<OrderPage> {
  const scope = view === 'open' ? '&scope=open' : '';
  return request<OrderPage>(`/api/orders?offset=${offset}${scope}`);
}

export function createOrder(input: NewOrderInput): Promise<Order> {
  return request<Order>('/api/orders', { method: 'POST', body: input });
}

export function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  return request<Order>(`/api/orders/${id}`, { method: 'PATCH', body: { status } });
}
