<template>
  <PageContainer>
    <div class="relative w-full">
      <AppStack gap="lg">
        <!-- Unified Activities & Todos Card -->
        <AppCard padding="none">
          <DashboardTabBar
            :active-tab="activeTab"
            :projects="projects"
            :open-todos-count="openTodos.length"
            :has-active-todo="activeTodo !== null"
            :is-focusing-active-todo="isFocusingActiveTodo"
            @select-tab="selectTab"
            @focus-active-todo="openActiveTodoFocus"
          />

          <!-- Tab Content -->
          <div class="px-5 pt-2.5 pb-4">
            <DashboardActiveTodoFocus
              v-if="isFocusingActiveTodo && activeTodo"
              :todo="activeTodo"
              @back="focusDismissed = true"
              @open="openEditDialog"
              @complete="completeTodo"
              @stop-timer="stopTimer"
              @toggle-checklist="toggleChecklistItem"
            />

            <dashboard-todos-widget
              v-else-if="activeTab === 'todos' || openedActivity"
              :todos="openedActivity ? openedActivityTodos : openTodos"
              :statuses="statuses"
              :completed-today-count="openedActivity ? openedActivityCompletedTodayCount : completedTodayTodos.length"
              :loading="loading"
              :error-message="errorMessage"
              :activity="openedActivity"
              @open="openEditDialog"
              @complete="completeTodo"
              @move-todo="moveTodoToStatus"
              @assign-to-me="assignTodoToMe"
              @delete="removeTodo"
              @start-timer="onStartTodo"
              @stop-timer="stopTimer"
              @click-active="openActiveTodoFocus"
              @create="openCreateDialog"
              @back="openedActivity = null"
              @start-activity="onStartActivityDirect"
            />

            <activity-list
              v-else-if="activeTab === 'recent'"
              is-recent
              :todo-counts="todoCountsByActivity"
              @open-activity="openedActivity = $event"
            />

            <template v-else>
              <activity-list
                v-for="project in projects"
                v-show="activeTab === project.id"
                :key="project.id"
                :project-id="project.id"
                :todo-counts="todoCountsByActivity"
                @open-activity="openedActivity = $event"
              />
            </template>
          </div>
        </AppCard>

        <!-- Entry Timeline -->
        <entry-timeline />
      </AppStack>

      <TodoDetailDialog
        v-model="detailOpen"
        :todo="selectedTodo"
        :default-project-id="openedActivity?.project_id ?? (activeTab !== 'recent' && activeTab !== 'todos' ? activeTab : null)"
        :projects="projects"
        :activities="activities"
        :statuses="statuses"
        @saved="reloadTodos"
        @deleted="reloadTodos"
      />

      <TodoActivityPickerDialog
        v-model="pickerOpen"
        :todo="pickerTodo"
        :projects="projects"
        :activities="activities"
        @started="reloadTodos"
      />

      <ExternalCompleteDialog
        v-model="externalCompleteOpen"
        :todo="externalCompleteTodoTarget"
        @completed="handleExternalCompleted"
      />
    </div>
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import * as E from 'fp-ts/Either';
import type { Activity } from '../domains/activity/api';
import type { TodoDto } from '../domains/todo/api';
import { startTimeEntry } from '../domains/time_tracking/api';
import DashboardTabBar from '../domains/todo/dashboard_widget/components/DashboardTabBar.vue';
import DashboardActiveTodoFocus from '../domains/todo/dashboard_widget/components/DashboardActiveTodoFocus.vue';
import DashboardTodosWidget from '../domains/todo/dashboard_widget/components/DashboardTodosWidget.vue';
import { useDashboardTodos } from '../domains/todo/dashboard_widget/composables/useDashboardTodos';
import TodoDetailDialog from '../domains/todo/detail_dialog/components/TodoDetailDialog.vue';
import TodoActivityPickerDialog from '../domains/todo/activity_picker/components/TodoActivityPickerDialog.vue';
import ExternalCompleteDialog from '../domains/todo/components/ExternalCompleteDialog.vue';
import ActivityList from '../domains/activity/list/components/ActivityList.vue';
import EntryTimeline from '../domains/time_tracking/components/EntryTimeline.vue';
import PageContainer from '../shared/layout/PageContainer.vue';
import AppStack from '../shared/layout/AppStack.vue';
import AppCard from '../shared/ui/AppCard.vue';

const {
  openTodos, completedTodayTodos, statuses, projects, activities,
  loading, errorMessage, reloadTodos, startTodo, stopTimer,
  completeTodo, moveTodoToStatus, removeTodo, assignTodoToMe,
  externalCompleteOpen, externalCompleteTodoTarget, handleExternalCompleted,
  toggleChecklistItem,
} = useDashboardTodos();

const route = useRoute();
const router = useRouter();
const activeTab = ref('recent');
const openedActivity = ref<Activity | null>(null);
const focusDismissed = ref(false);
const activeTodo = computed(() => openTodos.value.find((t) => t.is_timer_running) ?? null);
const isFocusingActiveTodo = computed(() => activeTodo.value !== null && !focusDismissed.value);

const openActiveTodoFocus = () => {
  focusDismissed.value = false;
  openedActivity.value = null;
};

watch(() => activeTodo.value?.id, (nextId, prevId) => {
  if (nextId && nextId !== prevId) focusDismissed.value = false;
});

onMounted(() => {
  if (route.query.focusTodo === '1') {
    focusDismissed.value = false;
    void router.replace({ path: '/' });
  }
  window.addEventListener('focus-active-todo', openActiveTodoFocus);
});

onUnmounted(() => {
  window.removeEventListener('focus-active-todo', openActiveTodoFocus);
});

const detailOpen = ref(false);
const selectedTodo = ref<TodoDto | null>(null);

const pickerOpen = ref(false);
const pickerTodo = ref<TodoDto | null>(null);

const todoCountsByActivity = computed<Record<string, number>>(() => {
  const counts: Record<string, number> = {};
  for (const todo of openTodos.value) {
    if (todo.activity_id) {
      counts[todo.activity_id] = (counts[todo.activity_id] ?? 0) + 1;
    }
  }
  return counts;
});

const openedActivityTodos = computed<TodoDto[]>(() =>
  openedActivity.value ? openTodos.value.filter((t) => t.activity_id === openedActivity.value?.id) : []
);
const openedActivityCompletedTodayCount = computed(() =>
  openedActivity.value
    ? completedTodayTodos.value.filter((t) => t.activity_id === openedActivity.value?.id).length
    : 0
);

const selectTab = (tabId: string) => {
  focusDismissed.value = true;
  activeTab.value = tabId;
  openedActivity.value = null;
};

const openCreateDialog = () => {
  selectedTodo.value = null;
  detailOpen.value = true;
};

const openEditDialog = (todo: TodoDto) => {
  selectedTodo.value = todo;
  detailOpen.value = true;
};

const onStartTodo = (todo: TodoDto) => {
  void startTodo(todo, (target) => {
    pickerTodo.value = target;
    pickerOpen.value = true;
  });
};

const onStartActivityDirect = async (activity: Activity) => {
  const res = await startTimeEntry(activity.id)();
  if (E.isRight(res)) {
    window.dispatchEvent(new Event('timer-started'));
    window.dispatchEvent(new Event('timer-updated'));
    await reloadTodos();
  }
};
</script>
