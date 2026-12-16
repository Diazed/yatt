<template>
  <div class="rounded-xl border border-border bg-surface px-3 py-2 shadow-xs shrink-0 space-y-2">
    <!-- Row 1: View Switch, Quick Add, Primary Actions -->
    <div class="flex items-center justify-between gap-2 flex-wrap">
      <div class="flex items-center gap-2 flex-1 min-w-[260px]">
        <!-- View Switch -->
        <div class="h-8 inline-flex items-center rounded-lg border border-border bg-surface-variant/40 p-0.5 shrink-0">
          <button
            type="button"
            :class="[
              viewTabBaseClass,
              viewMode === 'board'
                ? 'bg-surface text-primary shadow-xs'
                : 'text-text-muted hover:text-text-main',
            ]"
            @click="$emit('update:viewMode', 'board')"
          >
            <Columns3 class="w-3.5 h-3.5" />
            Board
          </button>
          <button
            type="button"
            :class="[
              viewTabBaseClass,
              viewMode === 'list'
                ? 'bg-surface text-primary shadow-xs'
                : 'text-text-muted hover:text-text-main',
            ]"
            @click="$emit('update:viewMode', 'list')"
          >
            <List class="w-3.5 h-3.5" />
            Liste
          </button>
        </div>

        <!-- Quick Add -->
        <div class="relative flex-1 max-w-sm">
          <Plus class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            :value="quickAddTitle"
            type="text"
            class="h-8 w-full pl-7 pr-7 bg-surface border border-border rounded-lg text-xs text-text-main placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary outline-none transition"
            placeholder="Schnelles Todo + Enter..."
            @input="$emit('update:quickAddTitle', ($event.target as HTMLInputElement).value)"
            @keydown.enter.prevent="$emit('quick-add')"
          >
          <AppTooltip
            v-if="quickAddTitle.trim()"
            text="Hinzufügen"
          >
            <button
              type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-primary hover:opacity-80 cursor-pointer"
              @click="$emit('quick-add')"
            >
              <CornerDownLeft class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-1.5 shrink-0">
        <AppTooltip
          v-if="viewMode === 'board'"
          :text="editingColumns ? 'Board-Konfiguration beenden' : 'Board und Spalten konfigurieren'"
        >
          <button
            type="button"
            :class="[
              'h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition cursor-pointer select-none',
              editingColumns
                ? 'border-primary/40 bg-primary/15 text-primary hover:bg-primary/25'
                : 'border-border bg-surface-variant/50 text-text-muted hover:text-text-main hover:bg-surface-hover',
            ]"
            @click="$emit('update:editingColumns', !editingColumns)"
          >
            <Check
              v-if="editingColumns"
              class="w-3.5 h-3.5"
            />
            <SlidersHorizontal
              v-else
              class="w-3.5 h-3.5"
            />
            {{ editingColumns ? 'Fertig' : 'Board konfigurieren' }}
          </button>
        </AppTooltip>

        <AppTooltip
          v-if="hasGitLabConfigured"
          text="GitLab &amp; Jira synchronisieren"
        >
          <AppButton
            variant="secondary"
            size="sm"
            class="h-8"
            :loading="syncingGitLab"
            @click="$emit('sync-gitlab')"
          >
            <RefreshCw :class="['w-3.5 h-3.5 mr-1', syncingGitLab && 'animate-spin']" />
            Sync
          </AppButton>
        </AppTooltip>

        <AppButton
          variant="primary"
          size="sm"
          class="h-8"
          @click="$emit('open-create')"
        >
          <Plus class="w-3.5 h-3.5 mr-1" />
          Neues Todo
        </AppButton>
      </div>
    </div>

    <!-- Row 2: Filters & Completed Today -->
    <div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-border/50">
      <TodosFilterControls
        :search-query="searchQuery"
        :project-filter="projectFilter"
        :priority-filter="priorityFilter"
        :show-status-filter="viewMode === 'list'"
        :statuses="statuses"
        :hidden-status-ids="hiddenStatusIds"
        :counts-by-status="countsByStatus"
        :projects="projects"
        @update:search-query="$emit('update:searchQuery', $event)"
        @update:project-filter="$emit('update:projectFilter', $event)"
        @update:priority-filter="$emit('update:priorityFilter', $event)"
        @toggle-status="$emit('toggle-status', $event)"
        @show-all-statuses="$emit('show-all-statuses')"
        @show-only-open-statuses="$emit('show-only-open-statuses')"
      />

      <span
        v-if="completedTodayCount > 0"
        :class="[
          'h-7 inline-flex items-center gap-1 px-2 text-[11px] font-medium rounded-md bg-success/10 border border-success/25 text-success shrink-0 select-none',
          bumpingCompleted && 'todo-badge-bump-success',
        ]"
      >
        <Check class="w-3 h-3" />
        {{ completedTodayCount }} heute erledigt
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { Check, Columns3, CornerDownLeft, List, Plus, RefreshCw, SlidersHorizontal } from 'lucide-vue-next';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { Project } from '../../../project/api';
import type { TodoStatus } from '../../api';
import type { TodoPriorityFilter } from '../composables/useTodoFilters';
import TodosFilterControls from './TodosFilterControls.vue';

const viewTabBaseClass =
  'h-full inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-semibold transition cursor-pointer';

const props = withDefaults(
  defineProps<{
    viewMode: 'board' | 'list';
    editingColumns: boolean;
    hasGitLabConfigured: boolean;
    quickAddTitle: string;
    syncingGitLab: boolean;
    searchQuery: string;
    projectFilter: string;
    priorityFilter: TodoPriorityFilter;
    statuses: TodoStatus[];
    hiddenStatusIds: string[];
    countsByStatus: Record<string, number>;
    projects: Project[];
    completedTodayCount?: number;
  }>(),
  {
    completedTodayCount: 0,
  }
);

const bumpingCompleted = ref(false);
let bumpTimer: ReturnType<typeof setTimeout> | null = null;
watch(() => props.completedTodayCount, (next, prev) => {
  if (next <= prev) return;
  bumpingCompleted.value = true;
  if (bumpTimer) clearTimeout(bumpTimer);
  bumpTimer = setTimeout(() => { bumpingCompleted.value = false; }, 620);
});
onBeforeUnmount(() => { if (bumpTimer) clearTimeout(bumpTimer); });

defineEmits<{
  (e: 'update:viewMode', value: 'board' | 'list'): void;
  (e: 'update:editingColumns', value: boolean): void;
  (e: 'update:quickAddTitle', value: string): void;
  (e: 'update:searchQuery', value: string): void;
  (e: 'update:projectFilter', value: string): void;
  (e: 'update:priorityFilter', value: TodoPriorityFilter): void;
  (e: 'toggle-status', statusId: string): void;
  (e: 'show-all-statuses'): void;
  (e: 'show-only-open-statuses'): void;
  (e: 'quick-add'): void;
  (e: 'sync-gitlab'): void;
  (e: 'open-create'): void;
}>();
</script>
