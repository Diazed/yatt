<template>
  <AppContextMenu :items="menuItems">
    <tr
      :class="[
        'transition-colors hover:bg-surface-hover/50',
        todo.is_timer_running && 'bg-primary/5',
        waitingForOthers && 'opacity-55 grayscale-[35%] hover:opacity-85',
      ]"
    >
      <td class="py-1.5 px-2.5 w-32">
        <AppSelect
          :model-value="todo.status_id"
          size="sm"
          class="w-full"
          :options="statuses.map((st) => ({ value: st.id, label: st.name }))"
          @update:model-value="$emit('move-todo', $event)"
        />
      </td>

      <TodoListRowTitleCell
        :todo="todo"
        :is-done="isDone"
        @open-todo="$emit('open-todo')"
      />

      <td class="py-1.5 px-2.5 text-xs text-text-muted whitespace-nowrap">
        <div
          v-if="todo.project_name || todo.activity_name"
          class="flex items-center gap-1.5"
        >
          <span
            v-if="todo.activity_color"
            class="w-2 h-2 rounded-full shrink-0"
            :style="{ backgroundColor: todo.activity_color }"
          />
          <span class="truncate max-w-[160px]">
            {{ [todo.project_name, todo.activity_name].filter(Boolean).join(' / ') }}
          </span>
        </div>
        <span
          v-else
          class="text-text-muted/60"
        >
          Inbox
        </span>
      </td>

      <td class="py-1.5 px-2.5 text-xs whitespace-nowrap">
        <span
          v-if="priorityMeta"
          :class="['px-1.5 py-0.5 rounded border text-[11px] font-medium', priorityMeta.badgeClass]"
        >
          {{ priorityMeta.label }}
        </span>
        <span
          v-else
          class="text-text-muted/50"
        >
          —
        </span>
      </td>

      <td class="py-1.5 px-2.5 text-xs whitespace-nowrap">
        <AppTooltip
          v-if="todo.due_date"
          :text="formatFullDueDate(todo.due_date)"
        >
          <span :class="overdue ? 'text-danger font-semibold' : 'text-text-muted'">
            {{ formatDueDate(todo.due_date) }}
          </span>
        </AppTooltip>
        <span
          v-else
          class="text-text-muted/50"
        >
          —
        </span>
      </td>

      <td class="hidden lg:table-cell py-1.5 px-2.5 text-xs text-text-muted whitespace-nowrap">
        <span
          v-if="todo.checklist_items.length > 0"
          :class="['inline-flex items-center gap-1 transition-colors duration-200', checklistComplete && 'text-success font-medium']"
        >
          <CheckSquare class="w-3 h-3" />
          {{ checkedCount }}/{{ todo.checklist_items.length }}
        </span>
        <span
          v-else
          class="text-text-muted/50"
        >
          —
        </span>
      </td>

      <td class="py-1.5 px-2.5 text-xs font-mono text-text-muted whitespace-nowrap">
        <span
          v-if="todo.tracked_seconds > 0"
          class="inline-flex items-center gap-1"
        >
          <Clock class="w-3 h-3" />
          {{ formatTrackedDuration(todo.tracked_seconds) }}
        </span>
        <span
          v-else
          class="text-text-muted/50"
        >
          —
        </span>
      </td>

      <TodoListRowActions
        :todo="todo"
        :is-done="isDone"
        @start-timer="$emit('start-timer')"
        @stop-timer="$emit('stop-timer')"
        @complete-todo="$emit('complete-todo')"
        @open-todo="$emit('open-todo')"
        @delete-todo="$emit('delete-todo')"
      />
    </tr>
  </AppContextMenu>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CheckSquare, Clock } from 'lucide-vue-next';
import TodoListRowActions from './TodoListRowActions.vue';
import TodoListRowTitleCell from './TodoListRowTitleCell.vue';
import AppContextMenu from '../../../../shared/ui/AppContextMenu.vue';
import AppSelect from '../../../../shared/ui/AppSelect.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import { buildTodoMenuItems } from '../../composables/buildTodoMenuItems';
import type { TodoDto, TodoStatus } from '../../api';
import { getPriorityMeta, formatTrackedDuration, formatDueDate, formatFullDueDate, isDueOverdue } from '../../board/composables/todoHelpers';
import { isWaitingForOthers } from '../../board/composables/externalTodoHelpers';

const props = defineProps<{ todo: TodoDto; statuses: TodoStatus[] }>();
const emit = defineEmits<{
  (e: 'open-todo'): void; (e: 'move-todo', targetStatusId: string): void;
  (e: 'start-timer'): void; (e: 'stop-timer'): void;
  (e: 'complete-todo'): void; (e: 'assign-to-me'): void;
  (e: 'mark-read'): void; (e: 'delete-todo'): void;
}>();

const menuItems = computed(() =>
  buildTodoMenuItems(props.todo, props.statuses, {
    onOpen: () => emit('open-todo'),
    onStartTimer: () => emit('start-timer'),
    onStopTimer: () => emit('stop-timer'),
    onComplete: () => emit('complete-todo'),
    onMoveToStatus: (statusId) => emit('move-todo', statusId),
    onAssignToMe: () => emit('assign-to-me'),
    onMarkRead: () => emit('mark-read'),
    onDelete: () => emit('delete-todo'),
  })
);

const isDone = computed(() => props.todo.status_system_role === 'done');
const waitingForOthers = computed(() => isWaitingForOthers(props.todo));
const priorityMeta = computed(() => getPriorityMeta(props.todo.priority));
const overdue = computed(() => isDueOverdue(props.todo.due_date, isDone.value));
const checkedCount = computed(() => props.todo.checklist_items.filter((i) => i.is_checked).length);
const checklistComplete = computed(() => props.todo.checklist_items.length > 0 && checkedCount.value >= props.todo.checklist_items.length);
</script>
