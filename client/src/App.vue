<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ProductionQueueView from './views/ProductionQueueView.vue';
import SalesOrdersView from './views/SalesOrdersView.vue';

// Two screens, switched by the URL hash so each is linkable and no router dependency is needed.
type Screen = 'sales' | 'production';
// Production is the default screen; Sales orders is at #/sales.
const screenFromHash = (): Screen => (location.hash === '#/sales' ? 'sales' : 'production');

const screen = ref<Screen>(screenFromHash());
const onHashChange = () => (screen.value = screenFromHash());
onMounted(() => window.addEventListener('hashchange', onHashChange));
onBeforeUnmount(() => window.removeEventListener('hashchange', onHashChange));

const links = computed(() => [
  { screen: 'production' as const, href: '#/production', label: 'Production queue' },
  { screen: 'sales' as const, href: '#/sales', label: 'Sales orders' },
]);
</script>

<template>
  <div class="shell">
    <nav class="rail" aria-label="Screens">
      <p class="rail-brand">Order desk</p>
      <a
        v-for="link in links"
        :key="link.screen"
        :href="link.href"
        :aria-current="screen === link.screen ? 'page' : undefined"
      >
        {{ link.label }}
      </a>
    </nav>
    <div class="screen">
      <SalesOrdersView v-if="screen === 'sales'" />
      <ProductionQueueView v-else />
    </div>
  </div>
</template>
