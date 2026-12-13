<template>
  <AppContextMenu :items="menuItems">
    <div
      :class="[
        'py-2 px-2 rounded-lg transition-colors duration-200 hover:bg-surface-hover/50',
        rowStateClass,
      ]"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0 flex-1">
          <TodoCheckButton
            spark
            :checked="completing"
            :disabled="completing"
            title="Als erledigt markieren"
            @toggle="triggerComplete"
          />

          <div
            class="min-w-0 flex-1 cursor-pointer"
            @click="todo.is_timer_running ? $emit('click-active') : $emit('start-timer', todo)"
          >
            <div class="flex items-center gap-1.5">
              <span
                v-if="externalKey"
                class="font-mono text-xs font-normal text-text-muted shrink-0"
              >
                {{ externalKey }}
              </span>
              <span
                :class="[
                  'text-sm font-medium truncate transition-colors duration-200',
                  completing ? 'text-text-muted' : 'text-text-main',
                ]"
              >
                <span :class="['todo-strike', completing && 'todo-strike-active']">
                  {{ todo.title }}
                </span>
              </span>
              <span
                v-if="todo.is_timer_running"
                class="inline-flex items-center gap-1 text-[11px] font-semibold text-primary shrink-0"
              >
                <span class="w-2 h-2 rounded-full bg-primary animate-pulse" />
                Aktiv
              </span>
            </div>

            <div class="flex items-center gap-2 text-[11px] text-text-muted mt-0.5">
              <span
                class="inline-flex items-center gap-1"
                :style="todo.status_color ? { color: todo.status_color } : undefined"
              >
                {{ todo.status_name }}
              </span>
              <span
                v-if="todo.project_name || todo.activity_name"
                class="truncate"
              >
                · {{ [todo.project_name, todo.activity_name].filter(Boolean).join(' / ') }}
              </span>
              <span
                v-if="priorityMeta"
                :class="['px-1.5 py-0 rounded border text-[10px]', priorityMeta.badgeClass]"
              >
                {{ priorityMeta.label }}
              </span>
              <span
                v-if="todo.tracked_seconds > 0"
                class="font-mono"
              >
                · {{ formatTrackedDuration(todo.tracked_seconds) }}
              </span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1 shrink-0">
          <AppTooltip
            v-if="todo.is_timer_running"
            text="Timer stoppen"
          >
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-danger/15 text-danger hover:bg-danger/25 transition cursor-pointer"
              @click="$emit('stop-timer')"
            >
              <Square class="w-3 h-3 fill-current" />
              Stop
            </button>
          </AppTooltip>
          <AppTooltip
            v-else
            text="Timer starten"
          >
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition cursor-pointer"
              @click="$emit('start-timer', todo)"
            >
              <Play class="w-3 h-3 fill-current" />
              Start
            </button>
          </AppTooltip>

          <AppDropdownMenu :items="menuItems">
            <button
              type="button"
              class="btn-icon p-1 text-text-muted hover:text-text-main hover:bg-surface-variant rounded-md transition cursor-pointer"
              aria-label="Aktionen"
            >
              <MoreVertical class="w-4 h-4" />
            </button>
          </AppDropdownMenu>
        </div>
      </div>
    </div>
  </AppContextMenu>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue';
import { Play, Square, MoreVertical } from 'lucide-vue-next';
import AppContextMenu from '../../../../shared/ui/AppContextMenu.vue';
import AppDropdownMenu from '../../../../shared/ui/AppDropdownMenu.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import TodoCheckButton from '../../components/TodoCheckButton.vue';
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds';
import { getPriorityMeta, formatTrackedDuration } from '../../board/composables/todoHelpers';
import { getExternalKey, isWaitingForOthers } from '../../board/composables/externalTodoHelpers';
import { buildTodoMenuItems } from '../../composables/buildTodoMenuItems';
import type { TodoDto, TodoStatus } from '../../api';

const completing = ref(false);
let completeTimer: ReturnType<typeof setTimeout> | null = null;

const props = withDefaults(
  defineProps<{
    todo: TodoDto;
    statuses?: TodoStatus[];
  }>(),
  {
    statuses: () => [],
  }
);

const emit = defineEmits<{
  (e: 'open', todo: TodoDto): void;
  (e: 'complete', todo: TodoDto): void;
  (e: 'move-todo', todo: TodoDto, targetStatusId: string): void;
  (e: 'assign-to-me', todo: TodoDto): void;
  (e: 'delete', todo: TodoDto): void;
  (e: 'start-timer', todo: TodoDto): void;
  (e: 'stop-timer'): void;
  (e: 'click-active'): void;
}>();

const menuItems = computed(() =>
  buildTodoMenuItems(props.todo, props.statuses, {
    onOpen: () => emit('open', props.todo),
    onStartTimer: () => emit('start-timer', props.todo),
    onStopTimer: () => emit('stop-timer'),
    onComplete: () => triggerComplete(),
    onMoveToStatus: (statusId) => emit('move-todo', props.todo, statusId),
    onAssignToMe: () => emit('assign-to-me', props.todo),
    onDelete: () => emit('delete', props.todo),
  })
);

const priorityMeta = computed(() => getPriorityMeta(props.todo.priority));
const externalKey = computed(() => getExternalKey(props.todo));

const rowStateClass = computed(() => {
  if (completing.value) return 'bg-success/5';
  if (props.todo.is_timer_running) return 'bg-primary/5';
  if (isWaitingForOthers(props.todo)) return 'opacity-55 grayscale-[35%]';
  return '';
});

onBeforeUnmount(() => {
  if (completeTimer) clearTimeout(completeTimer);
});

const { playTodoComplete } = useFeedbackSounds();

const triggerComplete = () => {
  if (completing.value) return;
  completing.value = true;
  playTodoComplete();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const delay = reduced ? 0 : 900;
  completeTimer = setTimeout(() => {
    emit('complete', props.todo);
  }, delay);
};
</script>
