<template>
  <div class="flex items-center justify-between gap-3">
    <div class="flex items-center gap-2 min-w-0 text-xs text-text-muted">
      <AppTooltip text="Zurück">
        <button
          type="button"
          aria-label="Zurück"
          class="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-md hover:text-text-main hover:bg-surface-hover transition cursor-pointer shrink-0"
          @click="$emit('back')"
        >
          <ArrowLeft class="w-4 h-4" />
        </button>
      </AppTooltip>
      <span class="text-border/80">/</span>
      <span
        v-if="todo.activity_color"
        class="w-2 h-2 rounded-full shrink-0"
        :style="{ backgroundColor: todo.activity_color }"
      />
      <span class="truncate">
        {{ [todo.project_name, todo.activity_name].filter(Boolean).join(' · ') || 'Aktives Todo' }}
      </span>
    </div>

    <div class="flex items-center gap-1.5 shrink-0">
      <AppTooltip
        v-if="todo.due_date"
        :text="formatFullDueDate(todo.due_date)"
      >
        <span class="inline-flex items-center gap-1 text-xs text-text-muted mr-1">
          <Calendar class="w-3.5 h-3.5 opacity-75" />
          {{ formatDueDate(todo.due_date) }}
        </span>
      </AppTooltip>

      <AppTooltip
        v-if="priorityMeta"
        :text="`Priorität: ${priorityMeta.label}`"
      >
        <span :class="['inline-flex items-center justify-center mr-1', priorityMeta.iconClass]">
          <component
            :is="priorityMeta.icon"
            class="w-3.5 h-3.5"
          />
        </span>
      </AppTooltip>

      <AppTooltip :text="isPaused ? 'Timer fortsetzen' : 'Timer pausieren'">
        <button
          type="button"
          :aria-label="isPaused ? 'Fortsetzen' : 'Pause'"
          :class="[
            'inline-flex items-center justify-center w-7 h-7 rounded-md transition cursor-pointer',
            isPaused
              ? 'text-primary bg-primary/12 hover:bg-primary/20'
              : 'text-text-muted hover:text-text-main hover:bg-surface-hover',
          ]"
          @click="$emit('toggle-pause')"
        >
          <Play
            v-if="isPaused"
            class="w-3.5 h-3.5 fill-current"
          />
          <Pause
            v-else
            class="w-3.5 h-3.5"
          />
        </button>
      </AppTooltip>

      <AppTooltip text="Timer beenden">
        <button
          type="button"
          aria-label="Beenden"
          class="inline-flex items-center justify-center w-7 h-7 rounded-md text-text-muted hover:text-danger hover:bg-danger/10 transition cursor-pointer"
          @click="$emit('stop-timer')"
        >
          <Square class="w-3 h-3 fill-current" />
        </button>
      </AppTooltip>

      <AppTooltip text="Todo bearbeiten">
        <button
          type="button"
          aria-label="Todo bearbeiten"
          class="inline-flex items-center justify-center w-7 h-7 rounded-md text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
          @click="$emit('open')"
        >
          <Pencil class="w-3.5 h-3.5" />
        </button>
      </AppTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ArrowLeft, Calendar, Pause, Pencil, Play, Square } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { TodoDto } from '../../api';
import { formatDueDate, formatFullDueDate, getPriorityMeta } from '../../board/composables/todoHelpers';

const props = defineProps<{
  todo: TodoDto;
  isPaused: boolean;
}>();

defineEmits<{
  (e: 'back'): void;
  (e: 'open'): void;
  (e: 'toggle-pause'): void;
  (e: 'stop-timer'): void;
}>();

const priorityMeta = computed(() => getPriorityMeta(props.todo.priority));
</script>
