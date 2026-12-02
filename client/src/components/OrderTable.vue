<script setup lang="ts">
import { nextTick, ref } from 'vue';
import type { Order, OrderStatus, OrderView } from '../api';
import { formatDueDate, STATUS_LABELS, URGENCY_LABELS } from '../format';
import { useOrdersStore } from '../stores/orders';

const store = useOrdersStore();

const headingRef = ref<HTMLElement | null>(null);
const tryAgainRef = ref<HTMLElement | null>(null);
const tbodyRef = ref<HTMLElement | null>(null);

/** True when focus was dropped (a focused control was disabled or removed) rather than moved by the user. */
function focusWasDropped(within?: Element | null): boolean {
  const active = document.activeElement;
  return !active || active === document.body || (!!within && within.contains(active));
}

/**
 * Keep keyboard focus predictable after a status action, but only if it was dropped (the clicked
 * button was disabled or removed). Focus the user moved elsewhere is left alone. It returns to the
 * row's next action button, or to the row itself when there is none. If the row left the list
 * (a completed order leaving the Open queue), it goes to the Orders heading.
 */
async function changeStatus(order: Order, target: OrderStatus) {
  await store.changeStatus(order, target);
  await nextTick();
  const row = tbodyRef.value?.querySelector<HTMLElement>(`tr[data-order-id="${order.id}"]`);
  if (!focusWasDropped(row)) return;
  (row ? (row.querySelector<HTMLElement>('button.row-action') ?? row) : headingRef.value)?.focus();
}

const switchView = (next: OrderView) => store.setView(next);

/**
 * After a page request settles, restore focus only if it fell back to the page body (the clicked
 * control was disabled while loading): to the Orders heading on success, or to Try again on failure.
 * Focus the user has moved elsewhere is left alone.
 */
async function restoreFocusAfterLoad(request: Promise<boolean>) {
  const loaded = await request;
  await nextTick();
  if (!focusWasDropped()) return;
  (loaded ? headingRef.value : tryAgainRef.value)?.focus();
}

const retryLoad = () => restoreFocusAfterLoad(store.retryLoad());
const goToPreviousPage = () => restoreFocusAfterLoad(store.goToPreviousPage());
const goToNextPage = () => restoreFocusAfterLoad(store.goToNextPage());

interface RowAction {
  label: string;
  target: OrderStatus;
}

function actionFor(order: Order): RowAction | null {
  if (order.status === 'PENDING') return { label: 'Start order', target: 'IN_PROGRESS' };
  if (order.status === 'IN_PROGRESS') return { label: 'Complete order', target: 'COMPLETED' };
  return null;
}
</script>

<template>
  <section class="orders" aria-labelledby="orders-heading">
    <div class="orders-header">
      <h2 id="orders-heading" ref="headingRef" tabindex="-1">Orders</h2>
      <p v-if="store.hasLoaded" class="range">{{ store.rangeLabel }}</p>
    </div>

    <div class="view-switch" role="group" aria-label="Order view">
      <button type="button" :aria-pressed="store.view === 'open'" @click="switchView('open')">
        Open
      </button>
      <button type="button" :aria-pressed="store.view === 'all'" @click="switchView('all')">
        All
      </button>
    </div>

    <div class="state" role="status">
      <template v-if="store.loadState === 'loading'">
        {{ store.hasLoaded ? 'Refreshing orders…' : 'Loading orders…' }}
      </template>
      <template v-else-if="store.loadState === 'ready' && store.orders.length === 0">
        {{
          store.view === 'open'
            ? 'No open orders. Everything is complete, or create a new order above.'
            : 'No production orders yet. Create the first one above.'
        }}
      </template>
    </div>

    <div v-if="store.loadState === 'error'" class="load-error" role="alert">
      <p>{{ store.loadError }}</p>
      <button ref="tryAgainRef" type="button" @click="retryLoad()">Try again</button>
    </div>

    <div
      v-if="store.orders.length > 0"
      class="table-scroll"
      role="region"
      aria-labelledby="orders-heading"
      tabindex="0"
    >
      <table :aria-busy="store.loadState === 'loading'">
        <caption class="sr-only">
          {{
            store.view === 'open' ? 'Open production orders' : 'All production orders'
          }}, sorted by due date
        </caption>
        <thead>
          <tr>
            <th scope="col">Order ID</th>
            <th scope="col">Product name</th>
            <th scope="col" class="numeric">Quantity</th>
            <th scope="col">Status</th>
            <th scope="col">Due date</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody ref="tbodyRef">
          <tr v-for="order in store.orders" :key="order.id" :data-order-id="order.id" tabindex="-1">
            <th scope="row" class="order-id">{{ order.id }}</th>
            <td>
              {{ order.productName }}
              <span v-if="order.sourceSalesOrder" class="source-link">
                From sales order <span class="nowrap">{{ order.sourceSalesOrder.number }}</span>
              </span>
            </td>
            <td class="numeric">{{ order.quantity.toLocaleString('en-GB') }}</td>
            <td>
              <span class="status" :class="`status-${order.status.toLowerCase()}`">
                {{ STATUS_LABELS[order.status] }}
              </span>
            </td>
            <td>
              <time :datetime="order.dueDate">{{ formatDueDate(order.dueDate) }}</time>
              <span v-if="order.urgency" class="urgency" :class="`urgency-${order.urgency}`">
                {{ URGENCY_LABELS[order.urgency] }}
              </span>
            </td>
            <td class="action">
              <template v-if="actionFor(order)">
                <button
                  type="button"
                  class="row-action"
                  :disabled="store.rowPending[order.id]"
                  @click="changeStatus(order, actionFor(order)!.target)"
                >
                  {{ store.rowPending[order.id] ? 'Updating…' : actionFor(order)!.label
                  }}<span class="sr-only"> {{ order.id }}</span>
                </button>
              </template>
              <p v-if="store.rowErrors[order.id]" class="row-error" role="alert">
                {{ store.rowErrors[order.id] }}
                <button type="button" class="link-button" @click="store.loadOrders()">
                  Refresh orders
                </button>
              </p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <nav v-if="store.pagination.total > 0" class="pager" aria-label="Orders pagination">
      <button
        type="button"
        :disabled="!store.hasPrevious || store.loadState === 'loading'"
        @click="goToPreviousPage()"
      >
        Previous
      </button>
      <button
        type="button"
        :disabled="!store.hasNext || store.loadState === 'loading'"
        @click="goToNextPage()"
      >
        Next
      </button>
    </nav>
  </section>
</template>
