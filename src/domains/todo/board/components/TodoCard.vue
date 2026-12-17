<template>
  <div
    :class="[
      'relative group rounded-lg border bg-surface px-2.5 py-2 shadow-xs transition-[border-color,box-shadow,background-color,opacity,transform] duration-300 ease-out select-none',
      todo.is_timer_running && !isOverlay && 'activity-card-running',
      cursorClass,
      cardStateClass,
    ]"
    :style="cardStyle"
    @click="!isOverlay && $emit('open', todo)"
  >
    <template v-if="todo.is_timer_running && !isOverlay">
      <div
        class="activity-aurora-backdrop"
        aria-hidden="true"
      />
      <div
        class="activity-aurora-inner"
        aria-hidden="true"
      >
        <span class="activity-aurora-ribbon activity-aurora-ribbon-1" />
        <span class="activity-aurora-ribbon activity-aurora-ribbon-2" />
        <span class="activity-aurora-ribbon activity-aurora-ribbon-3" />
      </div>
      <div
        class="activity-glass-layer"
        aria-hidden="true"
      />
    </template>

    <div class="relative z-[2] space-y-1.5">
      <div
        v-if="showHeaderRow"
        class="flex items-center justify-between gap-1.5 text-[11px]"
      >
        <div class="flex items-center gap-1.5 min-w-0 text-text-muted">
          <TodoUnreadBubble
            v-if="todo.has_unread_updates"
            :reason="todo.unread_reason"
            size="sm"
          />
          <span
            v-if="todo.activity_color"
            class="w-1.5 h-1.5 rounded-full shrink-0"
            :style="{ backgroundColor: todo.activity_color }"
          />
          <span class="truncate">{{ [todo.project_name, todo.activity_name].filter(Boolean).join(' / ') }}</span>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <AppTooltip
            v-if="priorityMeta && priorityIcon"
            :text="`Priorität: ${priorityMeta.label}`"
          >
            <span
              :class="['inline-flex items-center justify-center shrink-0', priorityMeta.iconClass]"
              @click.stop
            >
              <component
                :is="priorityIcon"
                class="w-3.5 h-3.5"
              />
            </span>
          </AppTooltip>
        </div>
      </div>

      <div class="flex items-start gap-2 pr-6">
        <TodoCheckButton
          class="mt-0.5"
          spark
          :checked="visuallyDone"
          :disabled="isDone || completing"
          :title="isDone ? 'Erledigt' : 'Als erledigt markieren'"
          @toggle="triggerComplete"
        />
        <p
          :class="[
            'text-[13px] font-medium leading-snug break-words flex-1 min-w-0 transition-colors duration-200',
            visuallyDone ? 'text-text-muted' : 'text-text-main',
          ]"
        >
          <ExternalKeyCopyBadge
            v-if="externalKey"
            :todo="todo"
            compact
            class="mr-1 align-middle"
          />
          <AppTooltip
            v-if="todo.gitlab_confidential"
            text="Vertrauliches GitLab-Issue"
          >
            <span
              class="inline-flex items-center align-middle mr-1 text-amber-600 dark:text-amber-400"
              @click.stop
            >
              <Lock class="w-3 h-3" />
            </span>
          </AppTooltip>
          <span :class="['todo-strike', visuallyDone && 'todo-strike-active']">
            {{ todo.title }}
          </span>
          <AppTooltip
            v-if="externalUrl"
            :text="`In ${externalProvider} öffnen`"
          >
            <button
              type="button"
              class="inline-flex items-center align-middle ml-1 p-0.5 rounded text-text-muted hover:text-primary transition cursor-pointer"
              @click.stop="openExternal(externalUrl)"
            >
              <ExternalLink class="w-3 h-3" />
            </button>
          </AppTooltip>
        </p>
      </div>

      <div class="pr-7 space-y-1.5">
        <TodoCardMeta
          :todo="todo"
          :is-done="isDone"
          :readonly="isOverlay"
        />
      </div>

      <TodoCardTimerButton
        :is-timer-running="todo.is_timer_running"
        :is-done="isDone"
        @start-timer="$emit('start-timer', todo)"
        @stop-timer="$emit('stop-timer', todo)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, type Component } from 'vue';
import { openUrl } from '@tauri-apps/plugin-opener';
import { AlertCircle, ArrowDown, ArrowUp, ExternalLink, Lock, Minus } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import ExternalKeyCopyBadge from '../../components/ExternalKeyCopyBadge.vue';
import TodoCardMeta from './TodoCardMeta.vue';
import TodoCardTimerButton from './TodoCardTimerButton.vue';
import TodoCheckButton from '../../components/TodoCheckButton.vue';
import TodoUnreadBubble from '../../components/TodoUnreadBubble.vue';
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds';
import { getPriorityMeta } from '../composables/todoHelpers';
import {
  getExternalKey, getExternalProviderName, getExternalUrl, isWaitingForOthers,
} from '../composables/externalTodoHelpers';
import type { TodoDto, TodoPriority } from '../../api';
import '../../../activity/list/components/activityCardAurora.css';

const props = withDefaults(
  defineProps<{ todo: TodoDto; isOverlay?: boolean; draggableCursor?: boolean }>(),
  { isOverlay: false, draggableCursor: true }
);
const emit = defineEmits<{
  (e: 'open' | 'start-timer' | 'stop-timer' | 'complete', todo: TodoDto): void;
}>();

const PRIORITY_ICONS: Record<TodoPriority, Component> = { low: ArrowDown, medium: Minus, high: ArrowUp, urgent: AlertCircle };
const priorityMeta = computed(() => getPriorityMeta(props.todo.priority));
const priorityIcon = computed(() => (props.todo.priority ? PRIORITY_ICONS[props.todo.priority] : null));
const isDone = computed(() => props.todo.status_system_role === 'done');
const completing = ref(false);
let completeTimer: ReturnType<typeof setTimeout> | null = null;
const visuallyDone = computed(() => isDone.value || completing.value);

const externalKey = computed(() => getExternalKey(props.todo));
const externalUrl = computed(() => getExternalUrl(props.todo));
const externalProvider = computed(() => getExternalProviderName(props.todo));
const waitingForOthers = computed(() => isWaitingForOthers(props.todo));
const showHeaderRow = computed(() => Boolean(props.todo.project_name || props.todo.activity_name || priorityMeta.value || props.todo.has_unread_updates));
const cursorClass = computed(() => {
  if (props.isOverlay) return 'cursor-grabbing';
  return props.draggableCursor ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer';
});
const cardStyle = computed(() => ({ '--activity-accent': props.todo.activity_color || 'var(--color-primary)' }));
const cardStateClass = computed(() => {
  if (props.isOverlay) return 'border-primary ring-2 ring-primary/40 shadow-2xl';
  if (completing.value) return 'border-success/50 bg-success/5';
  if (props.todo.is_timer_running) return 'border-transparent';
  if (waitingForOthers.value) return 'border-dashed border-warning/45 bg-surface-variant/25 opacity-70 hover:opacity-95 hover:border-warning/70';
  return 'todo-card-hover';
});
watch(isDone, (done) => { if (done) completing.value = false; });
onBeforeUnmount(() => { if (completeTimer) clearTimeout(completeTimer); });
const { playTodoComplete } = useFeedbackSounds();
const triggerComplete = () => {
  if (isDone.value || completing.value) return;
  completing.value = true;
  playTodoComplete();
  const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;
  completeTimer = setTimeout(() => emit('complete', props.todo), delay);
};
const openExternal = (url: string) => { void openUrl(url); };
</script>
