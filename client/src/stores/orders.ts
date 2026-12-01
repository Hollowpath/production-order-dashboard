import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import * as api from '../api';
import type { NewOrderInput, Order, OrderStatus, Pagination } from '../api';
import { STATUS_LABELS } from '../format';

type LoadState = 'loading' | 'ready' | 'error';

const FORM_FIELDS = ['productName', 'quantity', 'dueDate'];

const ACTION_ERROR_FALLBACK = 'The change could not be saved. Please try again.';

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([]);
  const pagination = ref<Pagination>({ limit: 50, offset: 0, total: 0 });
  const loadState = ref<LoadState>('loading');
  const loadError = ref('');
  const hasLoaded = ref(false);

  const creating = ref(false);
  const fieldErrors = ref<Record<string, string>>({});
  const formError = ref('');

  const rowPending = ref<Record<number, boolean>>({});
  const rowErrors = ref<Record<number, string>>({});

  /** Polite announcement for successful actions. */
  const notice = ref('');

  let loadSequence = 0;
  /** The offset most recently requested, which may differ from the displayed page after a failure. */
  let requestedOffset = 0;

  const hasPrevious = computed(() => pagination.value.offset > 0);
  const hasNext = computed(
    () => pagination.value.offset + pagination.value.limit < pagination.value.total,
  );
  const rangeLabel = computed(() => {
    const { offset, total } = pagination.value;
    if (total === 0 || orders.value.length === 0) return `${total} orders`;
    return `Showing ${offset + 1}–${offset + orders.value.length} of ${total}`;
  });

  async function loadOrders(offset: number = pagination.value.offset): Promise<boolean> {
    const sequence = ++loadSequence;
    requestedOffset = offset;
    loadState.value = 'loading';
    loadError.value = '';
    try {
      const page = await api.listOrders(offset);
      if (sequence !== loadSequence) return false;
      const { limit, total } = page.pagination;
      if (page.items.length === 0 && total > 0 && offset > 0) {
        // The page no longer exists (e.g. data changed); fall back to the last page.
        return loadOrders(Math.floor((total - 1) / limit) * limit);
      }
      orders.value = page.items;
      pagination.value = page.pagination;
      rowErrors.value = {};
      loadState.value = 'ready';
      hasLoaded.value = true;
      return true;
    } catch (error) {
      if (sequence !== loadSequence) return false;
      loadError.value = error instanceof Error ? error.message : 'Orders could not be loaded.';
      loadState.value = 'error';
      return false;
    }
  }

  function retryLoad(): Promise<boolean> {
    return loadOrders(requestedOffset);
  }

  /** Resolves true when the requested page loaded; false when it failed or there is no such page. */
  function goToPreviousPage(): Promise<boolean> {
    const { offset, limit } = pagination.value;
    return hasPrevious.value ? loadOrders(Math.max(0, offset - limit)) : Promise.resolve(false);
  }

  function goToNextPage(): Promise<boolean> {
    const { offset, limit } = pagination.value;
    return hasNext.value ? loadOrders(offset + limit) : Promise.resolve(false);
  }

  /** Returns true when the order was created. Field errors are exposed through `fieldErrors`. */
  async function createOrder(input: NewOrderInput): Promise<boolean> {
    if (creating.value) return false;
    creating.value = true;
    fieldErrors.value = {};
    formError.value = '';
    notice.value = '';
    try {
      const created = await api.createOrder(input);
      const refreshed = await loadOrders();
      const visible = orders.value.some((order) => order.id === created.id);
      const base = `Order ${created.id} created for ${created.productName}.`;
      if (!refreshed) notice.value = `${base} The list could not be refreshed.`;
      else
        notice.value = visible
          ? base
          : `${base} It is not on this page; use Previous or Next to find it.`;
      return true;
    } catch (error) {
      if (error instanceof api.ApiError && error.details.length > 0) {
        const unmatched: string[] = [];
        for (const detail of error.details) {
          if (FORM_FIELDS.includes(detail.field) && !fieldErrors.value[detail.field]) {
            fieldErrors.value[detail.field] = detail.message;
          } else {
            unmatched.push(detail.message);
          }
        }
        formError.value = unmatched.join(' ');
      } else {
        formError.value =
          error instanceof Error ? error.message : 'The order could not be created.';
      }
      return false;
    } finally {
      creating.value = false;
    }
  }

  async function changeStatus(order: Order, target: OrderStatus): Promise<void> {
    if (rowPending.value[order.id]) return;
    rowPending.value[order.id] = true;
    delete rowErrors.value[order.id];
    notice.value = '';
    try {
      const updated = await api.updateOrderStatus(order.id, target);
      const index = orders.value.findIndex((item) => item.id === updated.id);
      if (index !== -1) orders.value[index] = updated;
      notice.value = `Order ${updated.id} is now ${STATUS_LABELS[updated.status].toLowerCase()}.`;
    } catch (error) {
      rowErrors.value[order.id] =
        error instanceof api.ApiError || error instanceof Error
          ? error.message
          : ACTION_ERROR_FALLBACK;
    } finally {
      delete rowPending.value[order.id];
    }
  }

  return {
    orders,
    pagination,
    loadState,
    loadError,
    hasLoaded,
    creating,
    fieldErrors,
    formError,
    rowPending,
    rowErrors,
    notice,
    hasPrevious,
    hasNext,
    rangeLabel,
    loadOrders,
    retryLoad,
    goToPreviousPage,
    goToNextPage,
    createOrder,
    changeStatus,
  };
});
