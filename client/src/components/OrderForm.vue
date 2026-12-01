<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue';
import { useOrdersStore } from '../stores/orders';

const store = useOrdersStore();

// Vue's numeric v-model yields a number once a value is entered, or '' when blank or invalid.
const form = reactive<{ productName: string; quantity: number | ''; dueDate: string }>({
  productName: '',
  quantity: '',
  dueDate: '',
});

const productNameInput = ref<HTMLInputElement | null>(null);
const quantityInput = ref<HTMLInputElement | null>(null);
const dueDateInput = ref<HTMLInputElement | null>(null);

async function submit() {
  const created = await store.createOrder({
    productName: form.productName,
    quantity: typeof form.quantity === 'number' ? form.quantity : undefined,
    dueDate: form.dueDate,
  });

  if (created) {
    form.productName = '';
    form.quantity = '';
    form.dueDate = '';
    return;
  }

  // Entries are preserved; move focus to the first field with an error.
  await nextTick();
  const firstInvalid = [
    ['productName', productNameInput],
    ['quantity', quantityInput],
    ['dueDate', dueDateInput],
  ].find(([name]) => store.fieldErrors[name as string]);
  (firstInvalid?.[1] as typeof productNameInput | undefined)?.value?.focus();
}
</script>

<template>
  <section class="panel" aria-labelledby="create-heading">
    <h2 id="create-heading">New order</h2>
    <form novalidate @submit.prevent="submit">
      <p v-if="store.formError" id="form-error" class="form-error" role="alert">
        {{ store.formError }}
      </p>
      <div class="form-grid">
        <div class="field">
          <label for="productName">Product name</label>
          <input
            id="productName"
            ref="productNameInput"
            v-model="form.productName"
            type="text"
            autocomplete="off"
            required
            :aria-invalid="store.fieldErrors.productName ? 'true' : undefined"
            :aria-describedby="store.fieldErrors.productName ? 'productName-error' : undefined"
          />
          <p v-if="store.fieldErrors.productName" id="productName-error" class="field-error">
            {{ store.fieldErrors.productName }}
          </p>
        </div>
        <div class="field">
          <label for="quantity">Quantity</label>
          <input
            id="quantity"
            ref="quantityInput"
            v-model.number="form.quantity"
            type="number"
            inputmode="numeric"
            min="1"
            step="1"
            required
            :aria-invalid="store.fieldErrors.quantity ? 'true' : undefined"
            :aria-describedby="store.fieldErrors.quantity ? 'quantity-error' : undefined"
          />
          <p v-if="store.fieldErrors.quantity" id="quantity-error" class="field-error">
            {{ store.fieldErrors.quantity }}
          </p>
        </div>
        <div class="field">
          <label for="dueDate">Due date</label>
          <input
            id="dueDate"
            ref="dueDateInput"
            v-model="form.dueDate"
            type="date"
            required
            :aria-invalid="store.fieldErrors.dueDate ? 'true' : undefined"
            :aria-describedby="store.fieldErrors.dueDate ? 'dueDate-error' : undefined"
          />
          <p v-if="store.fieldErrors.dueDate" id="dueDate-error" class="field-error">
            {{ store.fieldErrors.dueDate }}
          </p>
        </div>
        <div class="field field-submit">
          <button type="submit" class="button-primary" :disabled="store.creating">
            {{ store.creating ? 'Creating…' : 'Create order' }}
          </button>
        </div>
      </div>
    </form>
  </section>
</template>
