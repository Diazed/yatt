<template>
  <component
    :is="resolvedIcon"
    v-if="resolvedIcon"
    :class="iconClass"
  />
  <span
    v-else-if="fallbackText"
    class="text-xs text-text-muted"
  >{{ fallbackText }}</span>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import { resolveLucideIcon } from './iconPickerCatalog';

const props = withDefaults(
  defineProps<{
    name?: string | null;
    iconClass?: string;
    fallbackText?: string;
  }>(),
  {
    name: null,
    iconClass: 'w-4 h-4',
    fallbackText: '',
  }
);

const resolvedIcon = computed<Component | null>(() => resolveLucideIcon(props.name));
</script>
