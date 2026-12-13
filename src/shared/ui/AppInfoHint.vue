<template>
  <AppTooltip
    :text="text"
    :delay="150"
    :side="side"
  >
    <button
      type="button"
      class="inline-flex items-center justify-center text-text-muted/70 hover:text-primary transition-colors cursor-help focus:outline-none"
      :aria-label="text"
    >
      <Info class="w-3.5 h-3.5" />
    </button>
  </AppTooltip>
</template>

<script setup lang="ts">
import { Info } from 'lucide-vue-next';
import AppTooltip from './AppTooltip.vue';

withDefaults(
  defineProps<{
    text: string;
    side?: 'top' | 'right' | 'bottom' | 'left';
  }>(),
  {
    side: 'top',
  }
);
</script>
