<script setup lang="ts">
import type { Order, OrderStatus } from '../api';
import { formatDueDate, STATUS_LABELS } from '../format';
import { useOrdersStore } from '../stores/orders';

const store = useOrdersStore();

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
      <h2 id="orders-heading">Orders</h2>
      <p class="range">{{ store.rangeLabel }}</p>
    </div>

    <div class="state" role="status">
      <template v-if="store.loadState === 'loading'">
        {{ store.hasLoaded ? 'Refreshing orders…' : 'Loading orders…' }}
      </template>
      <template v-else-if="store.loadState === 'ready' && store.orders.length === 0">
        No production orders yet. Create the first one above.
      </template>
    </div>

    <div v-if="store.loadState === 'error'" class="load-error" role="alert">
      <p>{{ store.loadError }}</p>
      <button type="button" @click="store.retryLoad()">Try again</button>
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
          Production orders, sorted by due date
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
        <tbody>
          <tr v-for="order in store.orders" :key="order.id">
            <th scope="row" class="order-id">{{ order.id }}</th>
            <td>{{ order.productName }}</td>
            <td class="numeric">{{ order.quantity.toLocaleString('en-GB') }}</td>
            <td>
              <span class="status" :class="`status-${order.status.toLowerCase()}`">
                {{ STATUS_LABELS[order.status] }}
              </span>
            </td>
            <td>
              <time :datetime="order.dueDate">{{ formatDueDate(order.dueDate) }}</time>
            </td>
            <td class="action">
              <template v-if="actionFor(order)">
                <button
                  type="button"
                  :disabled="store.rowPending[order.id]"
                  @click="store.changeStatus(order, actionFor(order)!.target)"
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
        @click="store.goToPreviousPage()"
      >
        Previous
      </button>
      <button
        type="button"
        :disabled="!store.hasNext || store.loadState === 'loading'"
        @click="store.goToNextPage()"
      >
        Next
      </button>
    </nav>
  </section>
</template>
