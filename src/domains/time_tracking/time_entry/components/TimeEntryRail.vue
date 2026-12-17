<template>
  <div class="relative flex flex-col items-center w-4 shrink-0">
    <div
      :data-timeline-gap="!isFirst && hasGapAbove ? 'above' : undefined"
      :class="['w-0.5 flex-1', topRailClass]"
    />
    <div
      :class="[
        'w-3 h-3 rounded-full border-2 border-surface shrink-0 z-10 transition-transform group-hover:scale-125',
        isRunning ? 'ring-4 ring-primary/25' : 'shadow-xs',
      ]"
      :style="{ backgroundColor: color || 'var(--color-primary)' }"
    />
    <div
      :data-timeline-gap="!isLast && hasGapBelow ? 'below' : undefined"
      :class="['w-0.5 flex-1', bottomRailClass]"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  color?: string | null;
  isRunning: boolean;
  isFirst: boolean;
  isLast: boolean;
  hasGapAbove: boolean;
  hasGapBelow: boolean;
}>();

const topRailClass = computed(() => {
  if (props.isFirst) return 'bg-transparent';
  return props.hasGapAbove ? 'mt-1.5 rounded-t-full bg-border/60' : 'bg-border/70';
});

const bottomRailClass = computed(() => {
  if (props.isLast) return 'bg-transparent';
  return props.hasGapBelow ? 'mb-1.5 rounded-b-full bg-border/60' : 'bg-border/70';
});
</script>
