<template>
  <div
    v-if="activeEntry"
    :class="[
      'fixed bottom-0 right-0 z-40 h-14 bg-surface/95 border-t border-border px-4 grid grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-3 shadow-2xl backdrop-blur-md select-none transition-all duration-200',
      drawerOpen ? 'left-64' : 'left-16',
    ]"
  >
    <!-- Left info area (strictly truncated so center timer never shifts) -->
    <div class="flex items-center gap-2.5 min-w-0 overflow-hidden">
      <AppTooltip
        v-if="isNoteMinimized"
        text="Notiz einblenden"
      >
        <button
          type="button"
          aria-label="Notiz einblenden"
          class="btn-icon p-1.5 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover shrink-0"
          @click="isNoteMinimized = false"
        >
          <FileText class="w-4 h-4" />
        </button>
      </AppTooltip>

      <!-- Recording indicator dot -->
      <span class="relative flex h-2.5 w-2.5 shrink-0">
        <span
          v-if="!isPaused"
          class="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75"
        />
        <span
          :class="[
            'relative inline-flex rounded-full h-2.5 w-2.5',
            isPaused ? (activePauseCountsAsWork ? 'bg-success' : 'bg-warning') : 'bg-danger',
          ]"
        />
      </span>

      <!-- Project / Activity / Todo hierarchy -->
      <div class="flex flex-col min-w-0 overflow-hidden">
        <span
          v-if="topBreadcrumb"
          class="text-[11px] text-text-muted leading-tight truncate"
        >
          {{ topBreadcrumb }}
        </span>
        <AppTooltip
          v-if="activeEntry.todo_id && activeEntry.todo_title"
          text="Todo öffnen"
        >
          <button
            type="button"
            class="text-left text-sm font-semibold text-text-main hover:text-primary leading-tight truncate transition cursor-pointer"
            @click="openActiveTodo"
          >
            <span
              v-if="activeEntry.todo_gitlab_iid != null"
              class="font-mono text-xs font-normal text-text-muted mr-1"
            >#{{ activeEntry.todo_gitlab_iid }}</span>
            <span>{{ activeEntry.todo_title }}</span>
          </button>
        </AppTooltip>
        <div
          v-else-if="activeEntry.meeting_name"
          class="flex items-center gap-1.5 text-sm font-semibold text-text-main leading-tight min-w-0"
        >
          <CalendarClock class="w-3.5 h-3.5 text-primary shrink-0" />
          <span class="truncate">{{ activeEntry.meeting_name }}</span>
        </div>
        <span
          v-else
          class="text-sm font-semibold text-text-main leading-tight truncate"
        >
          {{ activeEntry.activity_name }}
        </span>
      </div>
    </div>

    <!-- Center: Fixed-position prominent duration with 360° estimate progress border -->
    <ActiveTimerClock
      :formatted-duration="formattedDuration"
      :formatted-pause-duration="formattedPauseDuration"
      :is-paused="isPaused"
      :active-pause-counts-as-work="activePauseCountsAsWork"
      :estimate-state="estimateState"
      :progress-percent="progressPercent"
      :estimate-label="estimateLabel"
      :overtime-text="overtimeText"
      :estimate-tooltip="estimateTooltip"
      @toggle-pause-type="toggleActivePauseType"
    />

    <!-- Right action buttons (icon-only on smaller widths with delayed tooltip) -->
    <ActiveTimerActions
      :active-entry="activeEntry"
      :is-paused="isPaused"
      @complete-todo="completeActiveTodo"
      @toggle-pause="togglePause"
      @stop-timer="stopTimer"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useActiveTimerController } from '../composables/useActiveTimerController';
import { useActiveTodoEstimate } from '../composables/useActiveTodoEstimate';
import ActiveTimerClock from './ActiveTimerClock.vue';
import ActiveTimerActions from './ActiveTimerActions.vue';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';
import { CalendarClock, FileText } from 'lucide-vue-next';

withDefaults(defineProps<{ drawerOpen?: boolean }>(), { drawerOpen: true });

const {
  isNoteMinimized, activeEntry, isPaused, activePauseCountsAsWork, durationSeconds,
  formattedDuration, formattedPauseDuration, togglePause, toggleActivePauseType, stopTimer,
} = useActiveTimerController();
const { estimateState, progressPercent, estimateLabel, overtimeText, estimateTooltip } =
  useActiveTodoEstimate(activeEntry, durationSeconds);

const topBreadcrumb = computed(() => {
  if (!activeEntry.value) return '';
  if ((activeEntry.value.todo_id && activeEntry.value.todo_title) || activeEntry.value.meeting_name) {
    return [activeEntry.value.project_name, activeEntry.value.activity_name].filter(Boolean).join(' / ');
  }
  return activeEntry.value.project_name || '';
});

const dispatchTodoEvent = (eventName: string) => {
  if (!activeEntry.value?.todo_id) return;
  window.dispatchEvent(new CustomEvent(eventName, { detail: activeEntry.value.todo_id }));
};
const openActiveTodo = () => dispatchTodoEvent('open-todo-by-id');
const completeActiveTodo = () => dispatchTodoEvent('complete-todo-by-id');
</script>
