<template>
  <div :class="classes">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

type GapSize = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
type AlignItems = 'start' | 'center' | 'end' | 'stretch';

const props = withDefaults(
  defineProps<{
    gap?: GapSize;
    align?: AlignItems;
    as?: string;
  }>(),
  {
    gap: 'md',
    align: 'stretch',
    as: 'div',
  }
);

const gapClasses: Record<GapSize, string> = {
  none: 'gap-0',
  xs: 'gap-1',
  sm: 'gap-2',
  md: 'gap-4',
  lg: 'gap-6',
  xl: 'gap-8',
};

const alignClasses: Record<AlignItems, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
};

const classes = computed(() => [
  'flex flex-col w-full',
  gapClasses[props.gap],
  alignClasses[props.align],
]);
</script>
