<template>
  <div class="px-3 py-2.5 border-b border-border bg-surface-variant/30 rounded-t-xl shrink-0">
    <div class="space-y-1.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <GripVertical
            v-if="editMode"
            class="w-3.5 h-3.5 text-text-muted shrink-0 cursor-grab active:cursor-grabbing"
          />
          <span
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: status.color || '#64748b' }"
          />
          <h3 class="text-xs font-bold uppercase tracking-wide text-text-main truncate">
            {{ status.name }}
          </h3>
          <span
            :class="[
              'px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-surface border border-border text-text-muted shrink-0 transition-colors',
              badgeBumpClass,
            ]"
          >
            {{ count }}
          </span>
        </div>

        <div
          v-if="editMode"
          class="flex items-center gap-0.5 shrink-0"
        >
          <AppTooltip text="Spalte nach links">
            <button
              type="button"
              aria-label="Spalte nach links"
              class="btn-icon p-1 text-text-muted hover:text-text-main disabled:opacity-30"
              :disabled="isFirst"
              @click="$emit('move', 'left')"
            >
              <ChevronLeft class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
          <AppTooltip text="Spalte nach rechts">
            <button
              type="button"
              aria-label="Spalte nach rechts"
              class="btn-icon p-1 text-text-muted hover:text-text-main disabled:opacity-30"
              :disabled="isLast"
              @click="$emit('move', 'right')"
            >
              <ChevronRight class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
          <AppTooltip text="Spalte konfigurieren">
            <button
              type="button"
              aria-label="Spalte bearbeiten"
              class="btn-icon p-1 text-text-muted hover:text-primary"
              @click="emit('open-config')"
            >
              <Pencil class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
          <AppTooltip
            v-if="status.system_role === null"
            text="Benutzerdefinierte Spalte löschen"
          >
            <button
              type="button"
              aria-label="Spalte löschen"
              class="btn-icon p-1 text-text-muted hover:text-danger"
              @click="confirmDelete"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </div>
      </div>

      <div
        v-if="editMode && mappingBadges.length > 0"
        class="flex flex-wrap gap-1 pt-0.5"
      >
        <button
          v-for="badge in mappingBadges"
          :key="badge.key"
          type="button"
          :title="badge.auto_apply ? undefined : 'Nur Zuordnung (wird nicht automatisch angewendet)'"
          :class="[
            'inline-flex items-center gap-1 px-1.5 py-0.25 rounded text-[10px] font-medium cursor-pointer transition hover:opacity-85',
            badge.badgeClass,
          ]"
          @click="emit('open-config')"
        >
          <Eye
            v-if="!badge.auto_apply"
            class="w-2.5 h-2.5 shrink-0"
          />
          {{ badge.prefix }}: {{ badge.value }}
        </button>
      </div>
    </div>

    <ConfirmDialog ref="confirmRef" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, Eye, GripVertical, Pencil, Trash2 } from 'lucide-vue-next';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { ColumnMappingOptions } from '../composables/externalTodoHelpers';
import type { StatusMappingRule, TodoStatus } from '../../api';

const props = withDefaults(
  defineProps<{
    status: TodoStatus;
    count: number;
    isFirst: boolean;
    isLast: boolean;
    editMode?: boolean;
    mappingOptions?: ColumnMappingOptions;
  }>(),
  {
    editMode: false,
    mappingOptions: () => ({ gitlabLabels: [], jiraStatuses: [] }),
  }
);

const emit = defineEmits<{
  (e: 'move', direction: 'left' | 'right'): void;
  (e: 'delete'): void;
  (e: 'open-config'): void;
}>();

const buildBadges = (
  rules: StatusMappingRule[] | undefined,
  fallback: string[] | undefined,
  prefix: 'GL' | 'Jira'
) => {
  const list = rules && rules.length > 0 ? rules : (fallback ?? []).map((value) => ({ value, auto_apply: true }));
  const isGl = prefix === 'GL';
  const solid = isGl ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400' : 'bg-blue-500/15 text-blue-600 dark:text-blue-400';
  const dashed = isGl ? 'border border-dashed border-orange-500/50 text-orange-600 dark:text-orange-400 bg-orange-500/5' : 'border border-dashed border-blue-500/50 text-blue-600 dark:text-blue-400 bg-blue-500/5';
  return list.map((r) => ({ key: `${prefix}-${r.value}`, prefix, value: r.value, auto_apply: r.auto_apply, badgeClass: r.auto_apply ? solid : dashed }));
};

const mappingBadges = computed(() => [
  ...(props.mappingOptions.hasGitLab ? buildBadges(props.status.gitlab_label_rules, props.status.gitlab_labels, 'GL') : []),
  ...(props.mappingOptions.hasJira ? buildBadges(props.status.jira_status_rules, props.status.jira_statuses, 'Jira') : []),
]);

const confirmRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const bumping = ref(false);
let bumpTimer: ReturnType<typeof setTimeout> | null = null;

const badgeBumpClass = computed(() => {
  if (!bumping.value) return '';
  return props.status.system_role === 'done'
    ? 'todo-badge-bump-success border-success/50 text-success'
    : 'todo-badge-bump';
});

watch(() => props.count, (next, prev) => {
  if (next > prev) {
    bumping.value = true;
    if (bumpTimer) clearTimeout(bumpTimer);
    bumpTimer = setTimeout(() => { bumping.value = false; }, 620);
  }
});
onBeforeUnmount(() => { if (bumpTimer) clearTimeout(bumpTimer); });

const confirmDelete = async () => {
  const ok = await confirmRef.value?.open(
    `Spalte „${props.status.name}“ löschen? Enthaltene Todos werden automatisch in „Todo“ verschoben.`
  );
  if (ok) emit('delete');
};
</script>
