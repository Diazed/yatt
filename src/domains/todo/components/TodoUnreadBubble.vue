<template>
  <AppTooltip :text="label">
    <span
      data-testid="todo-unread-bubble"
      :aria-label="label"
      :class="[
        'relative inline-flex items-center justify-center shrink-0 select-none',
        size === 'md' ? 'w-3 h-3' : 'w-2.5 h-2.5',
      ]"
    >
      <span class="absolute inset-0 rounded-full bg-primary/60 animate-ping" />
      <span
        :class="[
          'relative rounded-full bg-primary shadow-xs',
          size === 'md' ? 'w-2.5 h-2.5' : 'w-2 h-2',
        ]"
      />
    </span>
  </AppTooltip>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';

const props = withDefaults(
  defineProps<{
    reason?: string | null;
    size?: 'sm' | 'md';
  }>(),
  {
    reason: null,
    size: 'sm',
  }
);

const label = computed(() => props.reason?.trim() || 'Neue Aktualisierung');
</script>
