<template>
  <PageContainer
    full-height
    fluid
  >
    <div class="flex-1 flex flex-col min-h-0 gap-3">
      <TodosViewToolbar
        v-model:quick-add-title="quickAddTitle"
        v-model:search-query="searchQuery"
        v-model:project-filter="projectFilter"
        v-model:priority-filter="priorityFilter"
        v-model:editing-columns="editingColumns"
        :view-mode="viewMode"
        :has-git-lab-configured="hasGitLabConfigured"
        :syncing-git-lab="syncingGitLab"
        :projects="projects"
        :statuses="sortedStatuses"
        :hidden-status-ids="hiddenStatusIds"
        :counts-by-status="countsByStatus"
        :completed-today-count="completedTodayCount"
        @update:view-mode="setViewMode"
        @toggle-status="toggleStatus"
        @show-all-statuses="showAll"
        @show-only-open-statuses="showOnlyOpen"
        @quick-add="submitQuickAdd"
        @sync-gitlab="syncGitLab"
        @open-create="openCreateDialog(null)"
      />

      <TodosFeedbackBanners
        :sync-summary="syncSummary"
        :error-message="errorMessage"
        @clear-sync="syncSummary = null"
        @clear-error="errorMessage = ''"
      />

      <div
        v-if="loading && todos.length === 0"
        class="flex-1 flex items-center justify-center text-sm text-text-muted"
      >
        Todos werden geladen...
      </div>

      <TodoBoard
        v-else-if="viewMode === 'board'"
        :statuses="sortedStatuses"
        :todos="filteredTodos"
        :editing-columns="editingColumns"
        :mapping-options="columnMappingOptions"
        @open-todo="openEditDialog"
        @move-todo="moveTodoToStatus"
        @start-timer="startTimerForTodo"
        @stop-timer="stopTimer"
        @complete-todo="completeTodo"
        @assign-to-me="assignTodoToMe"
        @mark-read="markTodoAsRead"
        @delete-todo="removeTodo"
        @create-column="createColumn"
        @update-column-config="updateColumnConfig"
        @move-column="moveColumn"
        @reorder-column="reorderColumns"
        @delete-column="removeColumn"
      />

      <div
        v-else
        class="flex-1 min-h-0 overflow-y-auto"
      >
        <TodoListTable
          :todos="filteredTodos"
          :statuses="sortedStatuses"
          :hidden-status-ids="hiddenStatusIds"
          @open-todo="openEditDialog"
          @move-todo="moveTodoToStatus"
          @start-timer="startTimerForTodo"
          @stop-timer="stopTimer"
          @complete-todo="completeTodo"
          @assign-to-me="assignTodoToMe"
          @mark-read="markTodoAsRead"
          @delete-todo="removeTodo"
          @show-all-statuses="showAll"
        />
      </div>
    </div>

    <TodoDetailDialog
      v-model="detailDialogOpen"
      :todo="selectedTodo"
      :default-status-id="defaultStatusId"
      :default-project-id="defaultProjectId"
      :projects="projects"
      :activities="activities"
      :statuses="sortedStatuses"
      @saved="reloadTodos"
      @deleted="reloadTodos"
    />

    <TodoActivityPickerDialog
      v-model="activityPickerOpen"
      :todo="activityPickerTodo"
      :projects="projects"
      :activities="activities"
      @started="reloadTodos"
    />

    <ExternalCompleteDialog
      v-model="externalCompleteOpen"
      :todo="externalCompleteTodoTarget"
      @completed="handleExternalCompleted"
    />
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import PageContainer from '../shared/layout/PageContainer.vue';
import TodosViewToolbar from '../domains/todo/board/components/TodosViewToolbar.vue';
import TodosFeedbackBanners from '../domains/todo/board/components/TodosFeedbackBanners.vue';
import TodoBoard from '../domains/todo/board/components/TodoBoard.vue';
import TodoListTable from '../domains/todo/list/components/TodoListTable.vue';
import TodoDetailDialog from '../domains/todo/detail_dialog/components/TodoDetailDialog.vue';
import TodoActivityPickerDialog from '../domains/todo/activity_picker/components/TodoActivityPickerDialog.vue';
import ExternalCompleteDialog from '../domains/todo/components/ExternalCompleteDialog.vue';
import { useTodoBoard } from '../domains/todo/board/composables/useTodoBoard';
import { useTodoListStatusFilter } from '../domains/todo/list/composables/useTodoListStatusFilter';
import { filterCompletedToday } from '../domains/todo/dashboard_widget/composables/dashboardTodoHelpers';
import type { TodoDto } from '../domains/todo/api';

type ViewMode = 'board' | 'list';
const VIEW_MODE_KEY = 'yatt_todos_view_mode';

const storedMode = localStorage.getItem(VIEW_MODE_KEY);
const viewMode = ref<ViewMode>(storedMode === 'list' ? 'list' : 'board');
const editingColumns = ref(false);

const setViewMode = (mode: ViewMode) => {
  viewMode.value = mode;
  if (mode !== 'board') {
    editingColumns.value = false;
  }
  localStorage.setItem(VIEW_MODE_KEY, mode);
};

const {
  sortedStatuses, columnMappingOptions, loadExternalMappingOptions, todos, filteredTodos,
  projects, activities, loading, hasGitLabConfigured, syncingGitLab, syncSummary, errorMessage,
  searchQuery, projectFilter, priorityFilter, activityPickerOpen, activityPickerTodo,
  externalCompleteOpen, externalCompleteTodoTarget, handleExternalCompleted, reloadTodos,
  quickAddTodo, moveTodoToStatus, completeTodo, startTimerForTodo, stopTimer, removeTodo,
  assignTodoToMe, markTodoAsRead, createColumn, updateColumnConfig, moveColumn,
  reorderColumns, removeColumn, syncGitLab,
} = useTodoBoard();

const { hiddenStatusIds, countsByStatus, toggleStatus, showAll, showOnlyOpen } =
  useTodoListStatusFilter(sortedStatuses, filteredTodos);

watch(editingColumns, (active) => {
  if (active) void loadExternalMappingOptions();
});

const quickAddTitle = ref('');
const detailDialogOpen = ref(false);
const selectedTodo = ref<TodoDto | null>(null);
const defaultStatusId = ref<string | null>(null);

const completedTodayCount = computed(() => filterCompletedToday(todos.value).length);

const defaultProjectId = computed(() =>
  projectFilter.value !== 'all' && projectFilter.value !== 'inbox'
    ? projectFilter.value
    : null
);

const submitQuickAdd = async () => {
  if (!quickAddTitle.value.trim()) return;
  const ok = await quickAddTodo(quickAddTitle.value);
  if (ok) {
    quickAddTitle.value = '';
  }
};

const openCreateDialog = (statusId: string | null) => {
  selectedTodo.value = null;
  defaultStatusId.value = statusId;
  detailDialogOpen.value = true;
};

const openEditDialog = (todo: TodoDto) => {
  selectedTodo.value = todo;
  defaultStatusId.value = null;
  detailDialogOpen.value = true;
};
</script>
