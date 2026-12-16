<template>
  <!-- Meta Badges: Due Date, Checklist, Tracked Time -->
  <div
    v-if="todo.due_date || checklistTotal > 0 || formattedTime || formattedEstimate"
    class="flex flex-wrap items-center gap-1.5 text-[11px]"
  >
    <AppTooltip
      v-if="todo.due_date"
      :text="formatFullDueDate(todo.due_date)"
    >
      <span
        :class="[
          'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border',
          overdue
            ? 'bg-danger/10 text-danger border-danger/30 font-medium'
            : 'bg-surface-variant/40 text-text-muted border-border',
        ]"
      >
        <Calendar class="w-3 h-3" />
        {{ formatDueDate(todo.due_date) }}
      </span>
    </AppTooltip>

    <span
      v-if="checklistTotal > 0"
      :class="[
        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors duration-200',
        checklistComplete
          ? 'bg-success/15 border-success/30 text-success font-medium'
          : 'bg-surface-variant/40 border-border text-text-muted',
      ]"
    >
      <CheckSquare class="w-3 h-3" />
      {{ checklistChecked }}/{{ checklistTotal }}
    </span>

    <span
      v-if="formattedTime || formattedEstimate"
      :class="[
        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono',
        overEstimate
          ? 'bg-danger/10 border-danger/30 text-danger font-medium'
          : 'bg-surface-variant/40 border-border text-text-muted',
      ]"
    >
      <Clock class="w-3 h-3" />
      <template v-if="formattedTime && formattedEstimate">{{ formattedTime }} / {{ formattedEstimate }}</template>
      <template v-else-if="formattedTime">{{ formattedTime }}</template>
      <template v-else>{{ formattedEstimate }}</template>
    </span>
  </div>

  <!-- Tags, External Labels & Assignee Wait State -->
  <div
    v-if="!readonly || todo.tags.length > 0 || externalLabels.length > 0 || waitingBadgeText"
    class="flex flex-wrap items-center gap-1"
  >
    <AppTooltip
      v-if="waitingBadgeText"
      :text="waitingTooltipText"
    >
      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-warning/15 text-warning border border-warning/30">
        <UserCheck
          v-if="todo.external_assignee_name"
          class="w-2.5 h-2.5"
        />
        <UserX
          v-else
          class="w-2.5 h-2.5"
        />
        {{ waitingBadgeText }}
      </span>
    </AppTooltip>
    <span
      v-for="tag in todo.tags"
      :key="tag.id"
      class="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-surface-variant/60 text-text-main border border-border"
      :style="tag.color ? { borderColor: tag.color, color: tag.color } : undefined"
    >
      {{ tag.name }}
    </span>
    <span
      v-for="label in externalLabels"
      :key="label"
      class="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-primary/10 text-primary"
    >
      {{ label }}
    </span>
    <TodoLabelsPopover
      v-if="!readonly"
      :todo="todo"
      compact
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Calendar, CheckSquare, Clock, UserCheck, UserX } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import TodoLabelsPopover from '../../components/TodoLabelsPopover.vue';
import type { TodoDto } from '../../api';
import {
  formatTrackedDuration,
  formatDueDate,
  formatFullDueDate,
  isDueOverdue,
} from '../composables/todoHelpers';
import { formatEstimateDuration } from '../composables/estimateHelpers';
import {
  getExternalLabels,
  isWaitingForOthers,
} from '../composables/externalTodoHelpers';

const props = defineProps<{
  todo: TodoDto;
  isDone: boolean;
  readonly?: boolean;
}>();

const formattedTime = computed(() => formatTrackedDuration(props.todo.tracked_seconds));
const formattedEstimate = computed(() => formatEstimateDuration(props.todo.estimated_seconds));
const overEstimate = computed(
  () => Boolean(props.todo.estimated_seconds && props.todo.tracked_seconds > props.todo.estimated_seconds)
);
const overdue = computed(() => isDueOverdue(props.todo.due_date, props.isDone));
const checklistTotal = computed(() => props.todo.checklist_items.length);
const checklistChecked = computed(
  () => props.todo.checklist_items.filter((i) => i.is_checked).length
);
const checklistComplete = computed(
  () => checklistTotal.value > 0 && checklistChecked.value >= checklistTotal.value
);
const externalLabels = computed(() => getExternalLabels(props.todo));
const waitingBadgeText = computed(() => {
  if (!isWaitingForOthers(props.todo)) return '';
  return props.todo.external_assignee_name
    ? `Bei ${props.todo.external_assignee_name}`
    : 'Nicht zugewiesen';
});
const waitingTooltipText = computed(() =>
  props.todo.external_assignee_name
    ? `Ticket ist aktuell ${props.todo.external_assignee_name} zugewiesen`
    : 'Ticket ist aktuell niemandem zugewiesen'
);
</script>
