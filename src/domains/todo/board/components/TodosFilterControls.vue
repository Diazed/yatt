<template>
  <div class="flex flex-wrap items-center gap-2">
    <div class="relative w-44 xl:w-56 shrink-0">
      <Search class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        :value="searchQuery"
        type="text"
        class="h-8 w-full pl-7 pr-6 bg-surface border border-border rounded-lg text-xs text-text-main placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary outline-none transition"
        placeholder="Suchen..."
        @input="$emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
      >
      <AppTooltip
        v-if="searchQuery"
        text="Suche zurücksetzen"
      >
        <button
          type="button"
          class="absolute right-1.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main cursor-pointer"
          @click="$emit('update:searchQuery', '')"
        >
          <X class="w-3 h-3" />
        </button>
      </AppTooltip>
    </div>

    <AppSelect
      :model-value="projectFilter"
      :options="projectOptions"
      size="sm"
      trigger-class="min-w-[130px] max-w-[175px]"
      @update:model-value="$emit('update:projectFilter', $event)"
    />

    <AppSelect
      :model-value="priorityFilter"
      :options="priorityOptions"
      size="sm"
      trigger-class="min-w-[130px] max-w-[155px]"
      @update:model-value="$emit('update:priorityFilter', $event as TodoPriorityFilter)"
    />

    <TodoListStatusFilter
      v-if="showStatusFilter"
      :statuses="statuses"
      :hidden-status-ids="hiddenStatusIds"
      :counts-by-status="countsByStatus"
      @toggle-status="$emit('toggle-status', $event)"
      @show-all="$emit('show-all-statuses')"
      @show-only-open="$emit('show-only-open-statuses')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Search, X } from 'lucide-vue-next';
import AppSelect, { type AppSelectOption } from '../../../../shared/ui/AppSelect.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import TodoListStatusFilter from '../../list/components/TodoListStatusFilter.vue';
import type { Project } from '../../../project/api';
import type { TodoStatus } from '../../api';
import { PRIORITY_OPTIONS } from '../composables/todoHelpers';
import type { TodoPriorityFilter } from '../composables/useTodoFilters';

const props = defineProps<{
  searchQuery: string;
  projectFilter: string;
  priorityFilter: TodoPriorityFilter;
  showStatusFilter: boolean;
  statuses: TodoStatus[];
  hiddenStatusIds: string[];
  countsByStatus: Record<string, number>;
  projects: Project[];
}>();

defineEmits<{
  (e: 'update:searchQuery', value: string): void;
  (e: 'update:projectFilter', value: string): void;
  (e: 'update:priorityFilter', value: TodoPriorityFilter): void;
  (e: 'toggle-status', statusId: string): void;
  (e: 'show-all-statuses'): void;
  (e: 'show-only-open-statuses'): void;
}>();

const projectOptions = computed<AppSelectOption[]>(() => [
  { value: 'all', label: 'Alle Projekte' },
  { value: 'inbox', label: 'Ohne Projekt', description: 'Inbox' },
  ...props.projects.map((proj) => ({ value: proj.id, label: proj.name })),
]);

const priorityOptions: AppSelectOption[] = [
  { value: 'all', label: 'Alle Prioritäten' },
  { value: 'none', label: 'Keine Priorität' },
  ...PRIORITY_OPTIONS.map((opt) => ({
    value: opt.value,
    label: opt.label,
    icon: opt.icon,
    iconClass: opt.iconClass,
  })),
];
</script>
