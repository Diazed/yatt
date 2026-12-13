<template>
  <td class="py-2.5 px-3 text-right">
    <div class="inline-flex items-center justify-end gap-1">
      <AppTooltip
        v-if="todo.is_timer_running"
        text="Timer stoppen"
      >
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-danger/15 text-danger hover:bg-danger/25 transition cursor-pointer"
          @click="$emit('stop-timer')"
        >
          <span class="w-2 h-2 rounded-full bg-danger animate-pulse" />
          <Square class="w-3 h-3 fill-current" />
        </button>
      </AppTooltip>
      <AppTooltip
        v-else-if="!isDone"
        text="Timer starten"
      >
        <button
          type="button"
          aria-label="Timer starten"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition cursor-pointer"
          @click="$emit('start-timer')"
        >
          <Play class="w-3 h-3 fill-current" />
        </button>
      </AppTooltip>

      <AppTooltip
        v-if="!isDone"
        text="Als erledigt markieren"
      >
        <button
          type="button"
          aria-label="Als erledigt markieren"
          class="btn-icon p-1.5 text-text-muted hover:text-success"
          @click="$emit('complete-todo')"
        >
          <Check class="w-4 h-4" />
        </button>
      </AppTooltip>

      <AppTooltip text="Bearbeiten">
        <button
          type="button"
          class="btn-icon p-1.5 text-text-muted hover:text-primary"
          @click="$emit('open-todo')"
        >
          <Pencil class="w-4 h-4" />
        </button>
      </AppTooltip>

      <AppTooltip text="Löschen">
        <button
          type="button"
          class="btn-icon p-1.5 text-text-muted hover:text-danger"
          @click="$emit('delete-todo')"
        >
          <Trash2 class="w-4 h-4" />
        </button>
      </AppTooltip>
    </div>
  </td>
</template>

<script setup lang="ts">
import { Play, Square, Check, Pencil, Trash2 } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { TodoDto } from '../../api';

defineProps<{
  todo: TodoDto;
  isDone: boolean;
}>();

defineEmits<{
  (e: 'start-timer'): void;
  (e: 'stop-timer'): void;
  (e: 'complete-todo'): void;
  (e: 'open-todo'): void;
  (e: 'delete-todo'): void;
}>();
</script>
