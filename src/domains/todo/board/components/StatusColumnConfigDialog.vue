<template>
  <AppDialog
    :open="open"
    title="Spalte & Sync-Regeln konfigurieren"
    max-width="xl"
    @update:open="$emit('update:open', $event)"
  >
    <template #header-prefix>
      <SlidersHorizontal class="w-4 h-4 text-primary shrink-0" />
    </template>

    <div
      v-if="status"
      class="space-y-5"
    >
      <!-- Section 1: Column Name, Color, System Role -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <label
            for="column-config-name"
            class="text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            Spaltenname & Farbe
          </label>
          <span
            v-if="systemRoleLabel"
            class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-primary/10 text-primary border border-primary/20"
          >
            Basis-Spalte: {{ systemRoleLabel }}
          </span>
        </div>

        <input
          id="column-config-name"
          v-model="name"
          type="text"
          class="input-text w-full text-sm py-2 px-3"
          placeholder="Spaltenname..."
          @keydown.enter.prevent="submit"
        >

        <AppColorPicker v-model="color" />
      </section>

      <template v-if="mappingOptions.hasGitLab">
        <hr class="border-border/60">
        <StatusMappingRuleList
          v-model="gitlabLabelRules"
          title="GitLab-Labels"
          :suggestions="mappingOptions.gitlabLabels"
          :loading="mappingOptions.loading"
          accent="gitlab"
          placeholder="GitLab-Label suchen oder eingeben..."
        />
      </template>

      <template v-if="mappingOptions.hasJira">
        <hr class="border-border/60">
        <StatusMappingRuleList
          v-model="jiraStatusRules"
          title="Jira-Status"
          :suggestions="mappingOptions.jiraStatuses"
          :loading="mappingOptions.loading"
          accent="jira"
          placeholder="Jira-Status suchen oder eingeben..."
        />
      </template>

      <!-- Summary Note -->
      <p
        v-if="mappingOptions.hasGitLab || mappingOptions.hasJira"
        class="text-xs text-text-muted bg-surface-variant/30 border border-border/70 rounded-lg px-3 py-2.5 leading-relaxed"
      >
        Auto-Sync ordnet Tickets zu und setzt den Status/das Label beim Verschieben automatisch. Nur Lesen ordnet Tickets beim Sync zu, ohne das Label/den Status automatisch anzuwenden.
      </p>
    </div>

    <template #footer>
      <button
        type="button"
        class="btn-secondary text-xs py-1.5 px-3"
        @click="$emit('update:open', false)"
      >
        Abbrechen
      </button>
      <button
        type="button"
        class="btn-primary text-xs py-1.5 px-3"
        :disabled="!name.trim()"
        @click="submit"
      >
        Speichern
      </button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { SlidersHorizontal } from 'lucide-vue-next';
import AppColorPicker from '../../../../shared/ui/AppColorPicker.vue';
import AppDialog from '../../../../shared/ui/AppDialog.vue';
import type { StatusMappingRule, TodoStatus } from '../../api';
import type { ColumnMappingOptions } from '../composables/externalTodoHelpers';
import StatusMappingRuleList from './StatusMappingRuleList.vue';

export interface ColumnConfigSavePayload {
  id: string;
  name: string;
  color: string | null;
  gitlabLabelRules: StatusMappingRule[];
  jiraStatusRules: StatusMappingRule[];
}

const props = withDefaults(
  defineProps<{
    open: boolean;
    status: TodoStatus | null;
    mappingOptions?: ColumnMappingOptions;
  }>(),
  {
    mappingOptions: () => ({ gitlabLabels: [], jiraStatuses: [] }),
  }
);

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
  (e: 'save', payload: ColumnConfigSavePayload): void;
}>();

const name = ref('');
const color = ref<string>('#64748b');
const gitlabLabelRules = ref<StatusMappingRule[]>([]);
const jiraStatusRules = ref<StatusMappingRule[]>([]);

const toRules = (rules: StatusMappingRule[] | undefined, fallback: string[] | undefined): StatusMappingRule[] => {
  if (rules && rules.length > 0) {
    return rules.map((r) => ({ ...r }));
  }
  return (fallback ?? []).map((value) => ({ value, auto_apply: true }));
};

watch(
  () => [props.open, props.status] as const,
  ([isOpen, status]) => {
    if (!isOpen || !status) return;
    name.value = status.name;
    color.value = status.color || '#64748b';
    gitlabLabelRules.value = toRules(status.gitlab_label_rules, status.gitlab_labels);
    jiraStatusRules.value = toRules(status.jira_status_rules, status.jira_statuses);
  },
  { immediate: true }
);

const systemRoleLabel = computed(() => {
  const role = props.status?.system_role;
  if (role === 'todo') return 'Offen';
  if (role === 'in_progress') return 'In Arbeit';
  if (role === 'done') return 'Erledigt';
  return null;
});

const submit = () => {
  if (!props.status) return;
  const trimmed = name.value.trim();
  if (!trimmed) return;
  emit('save', {
    id: props.status.id,
    name: trimmed,
    color: color.value,
    gitlabLabelRules: gitlabLabelRules.value,
    jiraStatusRules: jiraStatusRules.value,
  });
};
</script>
