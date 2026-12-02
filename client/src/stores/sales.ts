import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import * as api from '../api';
import type { NewSalesOrderInput, SalesOrder, SalesScope } from '../api';

type LoadState = 'loading' | 'ready' | 'error';

const FORM_FIELDS = ['customerName', 'itemCode', 'quantity'];

export const useSalesStore = defineStore('sales', () => {
  const orders = ref<SalesOrder[]>([]);
  /** Opens on unfinished work (orders without a delivery record); All is one click away. */
  const scope = ref<SalesScope>('unfinished');
  const total = ref(0);
  const loadState = ref<LoadState>('loading');
  const loadError = ref('');
  const hasLoaded = ref(false);
  const notice = ref('');

  const creating = ref(false);
  const fieldErrors = ref<Record<string, string>>({});
  const formError = ref('');

  const rowPending = ref<Record<number, boolean>>({});
  const rowErrors = ref<Record<number, string>>({});

  let loadSequence = 0;
  let requestedScope: SalesScope = 'unfinished';

  const countLabel = computed(() => {
    const noun = scope.value === 'unfinished' ? 'unfinished' : 'in total';
    const shown = orders.value.length < total.value ? `${orders.value.length} of ` : '';
    return `${shown}${total.value} sales ${total.value === 1 ? 'order' : 'orders'} ${noun}`;
  });

  async function load(target: SalesScope = scope.value): Promise<boolean> {
    const sequence = ++loadSequence;
    requestedScope = target;
    loadState.value = 'loading';
    loadError.value = '';
    try {
      const page = await api.listSalesOrders(target);
      if (sequence !== loadSequence) return false;
      orders.value = page.items;
      total.value = page.pagination.total;
      scope.value = target;
      rowErrors.value = {};
      loadState.value = 'ready';
      hasLoaded.value = true;
      return true;
    } catch (error) {
      if (sequence !== loadSequence) return false;
      loadError.value =
        error instanceof Error ? error.message : 'Sales orders could not be loaded.';
      loadState.value = 'error';
      return false;
    }
  }

  const retryLoad = () => load(requestedScope);

  async function setScope(next: SalesScope): Promise<boolean> {
    if (next === scope.value && loadState.value !== 'error') return false;
    notice.value = '';
    const loaded = await load(next);
    if (loaded) notice.value = next === 'unfinished' ? 'Showing unfinished.' : 'Showing all.';
    return loaded;
  }

  function resetForm() {
    fieldErrors.value = {};
    formError.value = '';
  }

  /** Saves a Draft. Returns true when saved; field errors are exposed through `fieldErrors`. */
  async function saveDraft(input: NewSalesOrderInput): Promise<boolean> {
    if (creating.value) return false;
    creating.value = true;
    resetForm();
    notice.value = '';
    try {
      const created = await api.createSalesOrder(input);
      // Unfinished always shows a new draft; All shows it too. Reload so the list matches the server.
      const refreshed = await load();
      notice.value = refreshed
        ? `Draft ${created.number} saved. Issue it when it is ready.`
        : `Draft ${created.number} saved. The list could not be refreshed; use Try again.`;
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
          error instanceof Error ? error.message : 'The sales order could not be saved.';
      }
      return false;
    } finally {
      creating.value = false;
    }
  }

  function replaceRow(updated: SalesOrder) {
    const index = orders.value.findIndex((item) => item.id === updated.id);
    if (index !== -1) orders.value[index] = updated;
  }

  async function runRowAction(order: SalesOrder, action: () => Promise<void>): Promise<void> {
    if (rowPending.value[order.id]) return;
    rowPending.value[order.id] = true;
    delete rowErrors.value[order.id];
    notice.value = '';
    try {
      await action();
    } catch (error) {
      rowErrors.value[order.id] =
        error instanceof api.ApiError && error.details[0]
          ? error.details[0].message
          : error instanceof Error
            ? error.message
            : 'The change could not be saved.';
    } finally {
      delete rowPending.value[order.id];
    }
  }

  const issue = (order: SalesOrder) =>
    runRowAction(order, async () => {
      const updated = await api.issueSalesOrder(order.id);
      replaceRow(updated);
      notice.value = `${updated.number} issued. You can now create its delivery record.`;
    });

  /** Creates the linked Pending production order. Resolves true when it was created. */
  async function createProductionOrder(order: SalesOrder, dueDate: string): Promise<boolean> {
    let created = false;
    await runRowAction(order, async () => {
      if (!dueDate) throw new Error('Choose a due date for the production order.');
      const updated = await api.createProductionOrder(order.id, dueDate);
      replaceRow(updated);
      notice.value = `Production order ${updated.production?.id} created for ${updated.number}: ${updated.item.name}, ${updated.quantity.toLocaleString('en-GB')} ${updated.item.unit}, due ${dueDate}. Delivery waits until it is Completed.`;
      created = true;
    });
    return created;
  }

  const createDelivery = (order: SalesOrder) =>
    runRowAction(order, async () => {
      const updated = await api.createDeliveryRecord(order.id);
      const reference = updated.delivery?.reference ?? 'a delivery record';
      const message = `Delivery record ${reference} created for ${updated.number}. Stock was not changed.`;
      if (scope.value === 'unfinished') {
        // The server has saved the delivery, so the order is no longer unfinished: it leaves the
        // list and the count drops now, even if the refresh below fails. All shows the linked record.
        orders.value = orders.value.filter((item) => item.id !== updated.id);
        total.value = Math.max(0, total.value - 1);
        notice.value = `${message} The order moved to All.`;
        if (!(await load())) notice.value += ' The list could not be refreshed; use Try again.';
      } else {
        replaceRow(updated);
        notice.value = message;
      }
    });

  return {
    orders,
    scope,
    total,
    loadState,
    loadError,
    hasLoaded,
    notice,
    creating,
    fieldErrors,
    formError,
    rowPending,
    rowErrors,
    countLabel,
    load,
    retryLoad,
    setScope,
    saveDraft,
    resetForm,
    issue,
    createProductionOrder,
    createDelivery,
  };
});
