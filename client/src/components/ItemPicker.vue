<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as api from '../api';
import type { Item } from '../api';

const props = defineProps<{ selected: Item | null; invalid?: boolean; describedby?: string }>();
const emit = defineEmits<{ select: [item: Item] }>();

const query = ref('');
const results = ref<Item[]>([]);
const state = ref<'loading' | 'ready' | 'error'>('loading');
let sequence = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

async function search() {
  const mine = ++sequence;
  state.value = 'loading';
  try {
    const { items } = await api.searchItems(query.value);
    if (mine !== sequence) return;
    results.value = items;
    state.value = 'ready';
  } catch {
    if (mine !== sequence) return;
    state.value = 'error';
  }
}

watch(query, () => {
  clearTimeout(timer);
  timer = setTimeout(() => void search(), 150);
});
onMounted(() => void search());
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="picker">
    <label for="item-search">Find an item by code or name</label>
    <input
      id="item-search"
      v-model="query"
      type="search"
      autocomplete="off"
      placeholder="e.g. gasket or FS-"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedby"
      aria-controls="item-results"
    />
    <p class="picker-status" role="status">
      <template v-if="state === 'loading'">Searching…</template>
      <template v-else-if="state === 'error'">The catalog could not be searched.</template>
      <template v-else>
        {{
          results.length === 0
            ? 'No matching items.'
            : `${results.length} ${results.length === 1 ? 'item' : 'items'}`
        }}
      </template>
    </p>
    <ul id="item-results" class="picker-results" aria-label="Matching items">
      <li v-for="item in results" :key="item.code">
        <button
          type="button"
          :aria-pressed="props.selected?.code === item.code"
          @click="emit('select', item)"
        >
          <span class="picker-code">{{ item.code }}</span>
          <span>{{ item.name }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>
