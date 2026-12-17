<template>
  <div class="absolute bottom-2 right-2 z-20">
    <AppTooltip
      v-if="isRunning"
      text="Timer stoppen"
    >
      <button
        type="button"
        aria-label="Timer stoppen"
        class="inline-flex items-center justify-center w-6 h-6 rounded-md bg-danger/15 text-danger hover:bg-danger/25 border border-danger/30 shadow-xs transition cursor-pointer"
        @click.stop="$emit('stop-timer')"
      >
        <Square class="w-3 h-3 fill-current" />
      </button>
    </AppTooltip>
    <AppTooltip
      v-else
      :text="hasTodos ? 'Ohne Todo starten' : 'Timer starten'"
    >
      <button
        type="button"
        :aria-label="hasTodos ? 'Ohne Todo starten' : 'Timer starten'"
        class="inline-flex items-center justify-center w-6 h-6 rounded-md bg-surface/95 text-text-muted border border-border/80 shadow-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-visible:pointer-events-auto hover:bg-primary/15 hover:text-primary hover:border-primary/40 transition-all cursor-pointer"
        @click.stop="$emit('start-timer')"
      >
        <Play class="w-3 h-3 fill-current" />
      </button>
    </AppTooltip>
  </div>
</template>

<script setup lang="ts">
import { Play, Square } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';

defineProps<{
  isRunning: boolean;
  hasTodos: boolean;
}>();

defineEmits<{
  (e: 'start-timer'): void;
  (e: 'stop-timer'): void;
}>();
</script>
