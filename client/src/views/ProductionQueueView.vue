<script setup lang="ts">
import { onMounted } from 'vue';
import OrderForm from '../components/OrderForm.vue';
import OrderTable from '../components/OrderTable.vue';
import { useOrdersStore } from '../stores/orders';

const store = useOrdersStore();

onMounted(() => {
  void store.loadOrders(0);
});
</script>

<template>
  <div class="page">
    <header>
      <h1>Production orders</h1>
    </header>
    <main>
      <OrderForm />
      <p class="notice" role="status">{{ store.notice }}</p>
      <OrderTable />
    </main>
  </div>
</template>
