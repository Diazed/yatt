<template>
  <main :class="containerClasses">
    <slot />
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    fullHeight?: boolean;
    fluid?: boolean;
  }>(),
  {
    fullHeight: false,
    fluid: false,
  }
);

const containerClasses = computed(() => [
  'flex-1 w-full h-full mx-auto px-6',
  props.fluid ? '' : 'max-w-7xl',
  props.fullHeight ? 'flex flex-col min-h-0 overflow-hidden py-4' : 'overflow-y-auto [scrollbar-gutter:stable] py-6',
]);
</script>
