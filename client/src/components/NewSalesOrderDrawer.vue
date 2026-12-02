<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue';
import type { Item } from '../api';
import { useSalesStore } from '../stores/sales';
import ItemPicker from './ItemPicker.vue';

const store = useSalesStore();

const dialog = ref<HTMLDialogElement | null>(null);
const customerInput = ref<HTMLInputElement | null>(null);
const quantityInput = ref<HTMLInputElement | null>(null);
const form = reactive<{ customerName: string; quantity: number | '' }>({
  customerName: '',
  quantity: '',
});
const item = ref<Item | null>(null);
// Remount the picker on each open so it starts from a clean search.
const pickerKey = ref(0);

function open() {
  store.resetForm();
  form.customerName = '';
  form.quantity = '';
  item.value = null;
  pickerKey.value += 1;
  dialog.value?.showModal();
  void nextTick(() => customerInput.value?.focus());
}

function close() {
  dialog.value?.close();
}

async function submit() {
  const saved = await store.saveDraft({
    customerName: form.customerName,
    itemCode: item.value?.code ?? '',
    quantity: typeof form.quantity === 'number' ? form.quantity : undefined,
  });
  if (saved) {
    close();
    return;
  }
  await nextTick();
  if (store.fieldErrors.customerName) customerInput.value?.focus();
  else if (store.fieldErrors.quantity) quantityInput.value?.focus();
}

defineExpose({ open });
</script>

<template>
  <dialog ref="dialog" class="drawer" aria-labelledby="drawer-title">
    <form novalidate @submit.prevent="submit">
      <header class="drawer-head">
        <div>
          <h2 id="drawer-title">New sales order</h2>
          <p class="drawer-sub">One line item. Saved as a Draft; issue it from the list.</p>
        </div>
        <button type="button" class="button-quiet" @click="close">Close</button>
      </header>

      <p v-if="store.formError" class="form-error" role="alert">{{ store.formError }}</p>

      <div class="field">
        <label for="customerName">Customer</label>
        <input
          id="customerName"
          ref="customerInput"
          v-model="form.customerName"
          type="text"
          autocomplete="off"
          :aria-invalid="store.fieldErrors.customerName ? 'true' : undefined"
          :aria-describedby="store.fieldErrors.customerName ? 'customerName-error' : undefined"
        />
        <p v-if="store.fieldErrors.customerName" id="customerName-error" class="field-error">
          {{ store.fieldErrors.customerName }}
        </p>
      </div>

      <ItemPicker
        :key="pickerKey"
        :selected="item"
        :invalid="!!store.fieldErrors.itemCode"
        :describedby="store.fieldErrors.itemCode ? 'itemCode-error' : undefined"
        @select="item = $event"
      />
      <p v-if="store.fieldErrors.itemCode" id="itemCode-error" class="field-error">
        {{ store.fieldErrors.itemCode }}
      </p>

      <div class="line-entry">
        <div class="field">
          <label for="quantity">Quantity</label>
          <div class="qty-row">
            <input
              id="quantity"
              ref="quantityInput"
              v-model.number="form.quantity"
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              :aria-invalid="store.fieldErrors.quantity ? 'true' : undefined"
              :aria-describedby="store.fieldErrors.quantity ? 'quantity-error' : 'stock-note'"
            />
            <span v-if="item" class="unit">{{ item.unit }}</span>
          </div>
          <p v-if="store.fieldErrors.quantity" id="quantity-error" class="field-error">
            {{ store.fieldErrors.quantity }}
          </p>
        </div>
        <dl class="item-facts" aria-label="Selected item">
          <template v-if="item">
            <div>
              <dt>Item code</dt>
              <dd>{{ item.code }}</dd>
            </div>
            <div>
              <dt>Name</dt>
              <dd>{{ item.name }}</dd>
            </div>
            <div>
              <dt>Unit</dt>
              <dd>{{ item.unit }}</dd>
            </div>
            <div>
              <dt>On hand</dt>
              <dd>{{ item.onHand.toLocaleString('en-GB') }}</dd>
            </div>
            <div v-if="item.makeToOrder">
              <dt>Make to order</dt>
              <dd>Yes</dd>
            </div>
          </template>
          <p v-else class="muted">Pick an item to see its code, unit, and stock.</p>
        </dl>
      </div>
      <p id="stock-note" class="muted">
        On hand is informational. Saving or delivering an order does not reserve or deduct it.
      </p>

      <footer class="drawer-foot">
        <button type="button" @click="close">Cancel</button>
        <button type="submit" class="button-primary" :disabled="store.creating">
          {{ store.creating ? 'Saving…' : 'Save as Draft' }}
        </button>
      </footer>
    </form>
  </dialog>
</template>
