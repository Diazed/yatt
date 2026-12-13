<template>
  <div
    class="space-y-2"
    @pointerdown.stop
  >
    <div class="flex items-center gap-1.5">
      <input
        v-model="editName"
        type="text"
        class="input-text flex-1 text-xs py-1 px-2"
        placeholder="Spaltenname..."
        @keydown.enter.prevent="submit"
        @keydown.esc.prevent="$emit('cancel')"
      >
      <AppTooltip text="Speichern">
        <button
          type="button"
          class="btn-icon p-1 text-success hover:bg-surface-hover"
          @click="submit"
        >
          <Check class="w-4 h-4" />
        </button>
      </AppTooltip>
      <AppTooltip text="Abbrechen">
        <button
          type="button"
          class="btn-icon p-1 text-text-muted hover:text-danger"
          @click="$emit('cancel')"
        >
          <X class="w-4 h-4" />
        </button>
      </AppTooltip>
    </div>

    <div class="flex items-center gap-1.5 flex-wrap">
      <button
        v-for="swatch in STATUS_COLOR_SWATCHES"
        :key="swatch"
        type="button"
        :class="[
          'w-4 h-4 rounded-full border transition cursor-pointer',
          editColor === swatch ? 'ring-2 ring-primary ring-offset-1 border-white' : 'border-transparent',
        ]"
        :style="{ backgroundColor: swatch }"
        @click="editColor = swatch"
      />
    </div>

    <div class="space-y-1.5 pt-1 border-t border-border/50">
      <AppMultiSelectCombobox
        v-model="editGitLabLabels"
        :options="mappingOptions.gitlabLabels"
        :loading="mappingOptions.loading"
        placeholder="GitLab-Labels wählen..."
        search-placeholder="Label suchen oder eintippen..."
        empty-text="Keine GitLab-Labels gefunden – einfach eintippen"
        aria-label="GitLab-Labels"
        chip-class="bg-orange-500/15 text-orange-600 dark:text-orange-400"
      />
      <AppMultiSelectCombobox
        v-model="editJiraStatuses"
        :options="mappingOptions.jiraStatuses"
        :loading="mappingOptions.loading"
        placeholder="Jira-Status wählen..."
        search-placeholder="Jira-Status suchen oder eintippen..."
        empty-text="Keine Jira-Status gefunden – einfach eintippen"
        aria-label="Jira-Status"
        chip-class="bg-blue-500/15 text-blue-600 dark:text-blue-400"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Check, X } from 'lucide-vue-next';
import AppMultiSelectCombobox from '../../../../shared/ui/AppMultiSelectCombobox.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { TodoStatus } from '../../api';
import { STATUS_COLOR_SWATCHES } from '../composables/todoHelpers';
import type { ColumnMappingOptions } from '../composables/externalTodoHelpers';

export interface ColumnEditPayload {
  name: string;
  color: string | null;
  gitlabLabels: string[];
  jiraStatuses: string[];
}

const props = withDefaults(
  defineProps<{
    status: TodoStatus;
    mappingOptions?: ColumnMappingOptions;
  }>(),
  {
    mappingOptions: () => ({ gitlabLabels: [], jiraStatuses: [] }),
  }
);
const emit = defineEmits<{
  (e: 'save', payload: ColumnEditPayload): void;
  (e: 'cancel'): void;
}>();

const editName = ref(props.status.name);
const editColor = ref<string>(props.status.color || '#64748b');
const editGitLabLabels = ref<string[]>([...(props.status.gitlab_labels ?? [])]);
const editJiraStatuses = ref<string[]>([...(props.status.jira_statuses ?? [])]);

const submit = () => {
  const trimmed = editName.value.trim();
  if (!trimmed) return;
  emit('save', {
    name: trimmed,
    color: editColor.value,
    gitlabLabels: editGitLabLabels.value,
    jiraStatuses: editJiraStatuses.value,
  });
};
</script>
