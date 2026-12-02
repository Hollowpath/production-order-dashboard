<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import type { SalesOrder, SalesScope } from '../api';
import { formatDueDate, STATUS_LABELS } from '../format';
import NewSalesOrderDrawer from '../components/NewSalesOrderDrawer.vue';
import { useSalesStore } from '../stores/sales';

const store = useSalesStore();
const drawer = ref<InstanceType<typeof NewSalesOrderDrawer> | null>(null);

onMounted(() => void store.load());

const switchScope = (next: SalesScope) => store.setScope(next);

const headingRef = ref<HTMLElement | null>(null);
const listRef = ref<HTMLElement | null>(null);

/**
 * Row actions replace or remove the button that was clicked, which drops keyboard focus to the
 * page. If that happened, move focus to the row's next action, or the row itself, or (when the row
 * left the list) the heading. Focus the user moved elsewhere is left alone.
 */
async function afterRowAction(order: SalesOrder, action: Promise<void>) {
  await action;
  await nextTick();
  const active = document.activeElement;
  if (active && active !== document.body) return;
  const row = listRef.value?.querySelector<HTMLElement>(`[data-so="${order.number}"]`);
  (row ? (row.querySelector<HTMLElement>('.so-action button') ?? row) : headingRef.value)?.focus();
}

const issue = (order: SalesOrder) => afterRowAction(order, store.issue(order));
const createDelivery = (order: SalesOrder) => afterRowAction(order, store.createDelivery(order));

/** The row whose production due-date form is open, and the date typed so far. */
const formFor = ref<number | null>(null);
const dueDate = ref('');

const needsProduction = (o: SalesOrder) =>
  o.item.makeToOrder && o.status === 'ISSUED' && !o.production && !o.delivery;
/** A make-to-order order whose production order exists but is not Completed yet. */
const waitingOnProduction = (o: SalesOrder) =>
  o.item.makeToOrder &&
  o.status === 'ISSUED' &&
  !o.delivery &&
  o.production?.status !== 'COMPLETED';

async function openProductionForm(order: SalesOrder) {
  store.rowErrors[order.id] = '';
  dueDate.value = '';
  formFor.value = order.id;
  await nextTick();
  listRef.value?.querySelector<HTMLElement>(`#production-due-${order.id}`)?.focus();
}

async function closeProductionForm(order: SalesOrder) {
  formFor.value = null;
  store.rowErrors[order.id] = '';
  await nextTick();
  listRef.value
    ?.querySelector<HTMLElement>(`[data-so="${order.number}"] .so-action button`)
    ?.focus();
}

const submitProduction = (order: SalesOrder) =>
  afterRowAction(
    order,
    store.createProductionOrder(order, dueDate.value).then((created) => {
      if (created) formFor.value = null;
    }),
  );

const quantity = (order: SalesOrder) =>
  `${order.quantity.toLocaleString('en-GB')} ${order.item.unit}`;
</script>

<template>
  <section class="sales" aria-labelledby="sales-heading">
    <header class="sales-head">
      <div>
        <h1 id="sales-heading" ref="headingRef" tabindex="-1">Sales orders</h1>
        <p v-if="store.hasLoaded" class="muted">{{ store.countLabel }}</p>
      </div>
      <button type="button" class="button-primary" @click="drawer?.open()">New sales order</button>
    </header>

    <div class="view-switch" role="group" aria-label="Sales order filter">
      <button
        type="button"
        :aria-pressed="store.scope === 'unfinished'"
        @click="switchScope('unfinished')"
      >
        Unfinished
      </button>
      <button type="button" :aria-pressed="store.scope === 'all'" @click="switchScope('all')">
        All
      </button>
    </div>

    <p class="notice" role="status">{{ store.notice }}</p>

    <div class="state" role="status">
      <template v-if="store.loadState === 'loading'">
        {{ store.hasLoaded ? 'Refreshing…' : 'Loading sales orders…' }}
      </template>
      <template v-else-if="store.loadState === 'ready' && store.orders.length === 0">
        {{
          store.scope === 'unfinished'
            ? 'Nothing unfinished. Choose New sales order, or open All.'
            : 'No sales orders yet. Choose New sales order to draft the first one.'
        }}
      </template>
    </div>
    <div v-if="store.loadState === 'error'" class="load-error" role="alert">
      <p>{{ store.loadError }}</p>
      <button type="button" @click="store.retryLoad()">Try again</button>
    </div>

    <ul v-if="store.orders.length > 0" ref="listRef" class="so-list" aria-label="Sales orders">
      <li
        v-for="order in store.orders"
        :key="order.id"
        class="so-card"
        :data-so="order.number"
        tabindex="-1"
      >
        <div class="so-main">
          <h2 class="so-number">{{ order.number }}</h2>
          <p class="so-customer">{{ order.customerName }}</p>
        </div>
        <div class="so-item">
          <p class="so-item-name">{{ order.item.name }}</p>
          <p class="muted">{{ order.item.code }} · {{ quantity(order) }}</p>
          <p v-if="order.item.makeToOrder" class="muted so-production">
            <template v-if="order.production">
              Production order {{ order.production.id }} ·
              <strong>{{ STATUS_LABELS[order.production.status] }}</strong> · due
              {{ formatDueDate(order.production.dueDate) }}
            </template>
            <template v-else>Make to order · no production order yet</template>
          </p>
          <p v-if="waitingOnProduction(order) && order.production" class="so-blocker">
            Delivery waits for production order {{ order.production.id }} to be Completed. Finish it
            in the <a href="#/production">Production queue</a>.
          </p>
          <p v-else-if="needsProduction(order)" class="so-blocker">
            Delivery waits for production. Create the production order first.
          </p>
        </div>
        <ol class="so-steps" aria-label="Progress">
          <li class="done">Draft</li>
          <li :class="{ done: order.status === 'ISSUED' }">
            Issued<span class="sr-only">{{
              order.status === 'ISSUED' ? ' (done)' : ' (to do)'
            }}</span>
          </li>
          <li :class="{ done: order.delivery }">
            <template v-if="order.delivery">
              Delivery <strong class="delivery-ref">{{ order.delivery.reference }}</strong>
            </template>
            <template v-else>Delivery<span class="sr-only"> (to do)</span></template>
          </li>
        </ol>
        <div class="so-action">
          <button
            v-if="order.status === 'DRAFT'"
            type="button"
            :disabled="store.rowPending[order.id]"
            :aria-label="`Issue ${order.number}`"
            @click="issue(order)"
          >
            Issue
          </button>
          <button
            v-else-if="needsProduction(order)"
            type="button"
            :disabled="store.rowPending[order.id] || formFor === order.id"
            :aria-label="`Create production order for ${order.number}`"
            @click="openProductionForm(order)"
          >
            Create production order
          </button>
          <span v-else-if="waitingOnProduction(order)" class="muted">Waiting for production</span>
          <button
            v-else-if="!order.delivery"
            type="button"
            :disabled="store.rowPending[order.id]"
            :aria-label="`Create delivery record for ${order.number}`"
            @click="createDelivery(order)"
          >
            Create delivery record
          </button>
          <span v-else class="muted">Linked</span>
        </div>
        <form
          v-if="formFor === order.id"
          class="so-form"
          novalidate
          @submit.prevent="submitProduction(order)"
          @keydown.esc="closeProductionForm(order)"
        >
          <label :for="`production-due-${order.id}`">Production due date</label>
          <input :id="`production-due-${order.id}`" v-model="dueDate" type="date" />
          <button type="submit" class="button-primary" :disabled="store.rowPending[order.id]">
            Create
          </button>
          <button type="button" @click="closeProductionForm(order)">Cancel</button>
          <p class="muted">
            Creates a Pending production order for {{ quantity(order) }} of {{ order.item.name }}.
          </p>
        </form>
        <p v-if="store.rowErrors[order.id]" class="field-error so-error" role="alert">
          {{ store.rowErrors[order.id] }}
          <button
            v-if="formFor !== order.id"
            type="button"
            class="link-button"
            @click="store.load()"
          >
            Refresh list
          </button>
        </p>
      </li>
    </ul>
    <p v-if="store.orders.length < store.total" class="muted">
      Showing the newest {{ store.orders.length }}. Paging is not built yet.
    </p>

    <NewSalesOrderDrawer ref="drawer" />
  </section>
</template>
