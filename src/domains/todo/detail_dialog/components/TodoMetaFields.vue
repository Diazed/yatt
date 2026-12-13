<template>
  <div class="space-y-3.5">
    <div class="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-1 gap-3">
      <AppSelect
        :model-value="statusId"
        label="Status"
        size="sm"
        class="w-full"
        :options="statuses.map((st) => ({ value: st.id, label: st.name }))"
        @update:model-value="$emit('update:statusId', $event)"
      />

      <AppSelect
        :model-value="priority"
        label="Priorität"
        size="sm"
        class="w-full"
        :options="[{ value: '', label: 'Keine' }, ...PRIORITY_OPTIONS]"
        @update:model-value="$emit('update:priority', $event as TodoPriority | '')"
      />

      <div>
        <label class="block text-xs font-medium text-text-muted mb-1 select-none">
          Fälligkeitsdatum
        </label>
        <AppDatePicker
          :model-value="dueDate"
          size="sm"
          clearable
          @update:model-value="$emit('update:dueDate', $event)"
        />
      </div>
    </div>

    <div class="pt-3 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-3">
      <AppSelect
        :model-value="projectId"
        label="Projekt"
        size="sm"
        class="w-full"
        :options="[
          { value: '', label: 'Ohne Projekt' },
          ...projects.map((p) => ({ value: p.id, label: p.name })),
        ]"
        @update:model-value="$emit('update:projectId', $event)"
      />

      <AppSelect
        :model-value="activityId"
        label="Tätigkeit"
        size="sm"
        class="w-full"
        :disabled="!projectId"
        :options="[
          { value: '', label: projectId ? 'Keine Tätigkeit' : 'Zuerst Projekt wählen' },
          ...activities.map((a) => ({ value: a.id, label: a.name })),
        ]"
        @update:model-value="$emit('update:activityId', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TodoPriority, TodoStatus } from '../../api';
import type { Project } from '../../../project/api';
import type { Activity } from '../../../activity/api';
import { PRIORITY_OPTIONS } from '../../board/composables/todoHelpers';
import AppDatePicker from '../../../../shared/ui/AppDatePicker.vue';
import AppSelect from '../../../../shared/ui/AppSelect.vue';

defineProps<{
  projectId: string;
  activityId: string;
  statusId: string;
  priority: TodoPriority | '';
  dueDate: string;
  projects: Project[];
  activities: Activity[];
  statuses: TodoStatus[];
}>();

defineEmits<{
  (e: 'update:projectId', value: string): void;
  (e: 'update:activityId', value: string): void;
  (e: 'update:statusId', value: string): void;
  (e: 'update:priority', value: TodoPriority | ''): void;
  (e: 'update:dueDate', value: string): void;
}>();
</script>
