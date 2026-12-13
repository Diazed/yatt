<template>
  <div
    v-if="totalFiltered > 0"
    class="px-4 py-2.5 border-t border-border bg-surface flex items-center justify-between gap-3 flex-wrap text-xs text-text-muted"
  >
    <span>{{ rangeLabel }}</span>
    <div class="flex items-center gap-2">
      <AppSelect
        :model-value="String(pageSize)"
        :options="pageSizeOptions"
        size="sm"
        trigger-class="w-24"
        @update:model-value="$emit('update:pageSize', Number($event))"
      />
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="btn-icon p-1.5 rounded-lg border border-border hover:bg-surface-hover disabled:opacity-40 disabled:pointer-events-none"
          :disabled="!canPrevious"
          aria-label="Vorherige Seite"
          @click="$emit('previous')"
        >
          <ChevronLeft class="w-3.5 h-3.5" />
        </button>
        <span class="px-2 tabular-nums">
          {{ pageIndex + 1 }} / {{ Math.max(pageCount, 1) }}
        </span>
        <button
          type="button"
          class="btn-icon p-1.5 rounded-lg border border-border hover:bg-surface-hover disabled:opacity-40 disabled:pointer-events-none"
          :disabled="!canNext"
          aria-label="Nächste Seite"
          @click="$emit('next')"
        >
          <ChevronRight class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppSelect from '../../shared/ui/AppSelect.vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';

const props = defineProps<{
  pageIndex: number;
  pageSize: number;
  pageCount: number;
  totalFiltered: number;
  canPrevious: boolean;
  canNext: boolean;
}>();

defineEmits<{
  (e: 'previous'): void;
  (e: 'next'): void;
  (e: 'update:pageSize', size: number): void;
}>();

const pageSizeOptions = [
  { value: '10', label: '10 / Seite' },
  { value: '15', label: '15 / Seite' },
  { value: '25', label: '25 / Seite' },
  { value: '50', label: '50 / Seite' },
];

const rangeLabel = computed(() => {
  const start = props.pageIndex * props.pageSize + 1;
  const end = Math.min((props.pageIndex + 1) * props.pageSize, props.totalFiltered);
  return `${start}–${end} von ${props.totalFiltered}`;
});
</script>
