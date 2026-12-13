<template>
  <div
    v-if="total > 0"
    class="h-1 w-full rounded-full bg-border/60 overflow-hidden"
    role="progressbar"
    :aria-valuenow="checked"
    :aria-valuemax="total"
  >
    <div
      :class="[
        'h-full rounded-full transition-all duration-500 ease-out',
        isComplete ? 'bg-success' : 'bg-primary',
      ]"
      :style="{ width: `${percent}%` }"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  checked: number;
  total: number;
}>();

const percent = computed(() => {
  if (props.total <= 0) return 0;
  return Math.min(100, Math.round((props.checked / props.total) * 100));
});

const isComplete = computed(() => props.total > 0 && props.checked >= props.total);
</script>
