<template>
  <div :class="cardClasses">
    <div
      v-if="$slots.header || title"
      class="px-5 py-4 border-b border-border flex items-center justify-between"
    >
      <slot name="header">
        <h3 class="font-semibold text-text-main text-base">
          {{ title }}
        </h3>
      </slot>
    </div>

    <div :class="bodyClasses">
      <slot />
    </div>

    <div
      v-if="$slots.footer"
      class="px-5 py-3 border-t border-border bg-surface-variant/30 flex items-center justify-end gap-3"
    >
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

type CardPadding = 'none' | 'sm' | 'md' | 'lg';

const props = withDefaults(
  defineProps<{
    title?: string;
    padding?: CardPadding;
    hover?: boolean;
  }>(),
  {
    title: '',
    padding: 'md',
    hover: false,
  }
);

const paddingClasses: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-3',
  md: 'p-5',
  lg: 'p-6',
};

const cardClasses = computed(() => [
  'card overflow-hidden',
  props.hover ? 'card-hover' : '',
]);

const bodyClasses = computed(() => [
  paddingClasses[props.padding],
]);
</script>
