import { ref, computed, onMounted, onUnmounted, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  assignExternalTodoToMe, deleteTodo, getTodos, getTodoStatuses, moveTodo,
  startTodoTimer, syncTodoStatusToExternal,
  type TodoChecklistItem, type TodoDto, type TodoStatus,
} from '../../api';
import { getProjects, type Project } from '../../../project/api';
import { getAllActivities, type Activity } from '../../../activity/api';
import { stopActiveTimeEntry } from '../../../time_tracking/api';
import {
  EVENT_TIMER_STARTED, EVENT_TIMER_STOPPED, EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED, TODO_SYNC_EVENTS, dispatchAppEvents, formatAppError,
} from '../../board/composables/todoHelpers';
import { isExternalTodo, isJiraTodo, isOpenExternally } from '../../board/composables/externalTodoHelpers';
import {
  filterCompletedToday, handleActiveTodoClick, sortOpenTodos, toggleChecklistItemOnServer,
} from './dashboardTodoHelpers';
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds';
import { useBidirectionalSyncSettings } from '../../../setting/composables/useBidirectionalSyncSettings';

interface DashboardRefs {
  todos: Ref<TodoDto[]>;
  statuses: Ref<TodoStatus[]>;
  projects: Ref<Project[]>;
  activities: Ref<Activity[]>;
  loading: Ref<boolean>;
  errorMessage: Ref<string>;
}

const fetchDashboardTodos = async (refs: DashboardRefs) => {
  const [todoRes, statusRes] = await Promise.all([getTodos(null, true)(), getTodoStatuses()()]);
  if (E.isRight(todoRes)) refs.todos.value = todoRes.right;
  if (E.isRight(statusRes)) refs.statuses.value = statusRes.right;
};

const fetchInitialDashboardData = async (refs: DashboardRefs) => {
  refs.loading.value = true;
  const [todoRes, statusRes, projRes, actRes] = await Promise.all([
    getTodos(null, true)(), getTodoStatuses()(), getProjects()(), getAllActivities()(),
  ]);
  refs.loading.value = false;
  if (E.isRight(todoRes)) refs.todos.value = todoRes.right;
  if (E.isRight(statusRes)) refs.statuses.value = statusRes.right;
  if (E.isRight(projRes)) refs.projects.value = projRes.right;
  if (E.isRight(actRes)) refs.activities.value = actRes.right;
};

const stopDashboardTimer = async (refs: DashboardRefs) => {
  const res = await stopActiveTimeEntry()();
  if (E.isLeft(res)) { refs.errorMessage.value = formatAppError(res.left); return; }
  await fetchDashboardTodos(refs);
  dispatchAppEvents([EVENT_TIMER_STOPPED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
};

const assignDashboardTodoToMe = async (refs: DashboardRefs, todo: TodoDto) => {
  const res = await assignExternalTodoToMe(todo.id)();
  if (E.isLeft(res)) { refs.errorMessage.value = formatAppError(res.left, 'Zuweisen fehlgeschlagen'); return; }
  await fetchDashboardTodos(refs);
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
};

const moveAndSyncDashboardTodo = async (
  refs: DashboardRefs,
  todo: TodoDto,
  targetStatusId: string,
  syncStatus: boolean
): Promise<boolean> => {
  const previousStatusId = todo.status_id;
  const res = await moveTodo(todo.id, targetStatusId, 0)();
  if (E.isLeft(res)) { refs.errorMessage.value = formatAppError(res.left); return false; }
  if (syncStatus && isExternalTodo(todo) && previousStatusId !== targetStatusId) {
    const extRes = await syncTodoStatusToExternal(todo.id, previousStatusId, targetStatusId)();
    if (E.isLeft(extRes)) {
      refs.errorMessage.value = formatAppError(extRes.left, 'Externer Status-Sync fehlgeschlagen');
    }
  }
  await fetchDashboardTodos(refs);
  return true;
};

export function useDashboardTodos() {
  const refs: DashboardRefs = {
    todos: ref<TodoDto[]>([]), statuses: ref<TodoStatus[]>([]),
    projects: ref<Project[]>([]), activities: ref<Activity[]>([]),
    loading: ref(false), errorMessage: ref(''),
  };
  const externalCompleteOpen = ref(false);
  const externalCompleteTodoTarget = ref<TodoDto | null>(null);
  const doneStatus = computed(() => refs.statuses.value.find((s) => s.system_role === 'done') ?? null);
  const openTodos = computed(() => sortOpenTodos(refs.todos.value));
  const completedTodayTodos = computed(() => filterCompletedToday(refs.todos.value));
  const reloadTodos = () => fetchDashboardTodos(refs);
  const { playTimerStart } = useFeedbackSounds();
  const { config: gitlabBidi } = useBidirectionalSyncSettings('gitlab');
  const { config: jiraBidi } = useBidirectionalSyncSettings('jira');
  const bidiFor = (todo: TodoDto) => (isJiraTodo(todo) ? jiraBidi : gitlabBidi);

  const startTodo = async (todo: TodoDto, onNeedActivityPicker: (target: TodoDto) => void) => {
    if (!todo.activity_id) { onNeedActivityPicker(todo); return; }
    const res = await startTodoTimer(todo.id)();
    if (E.isLeft(res)) { refs.errorMessage.value = formatAppError(res.left); return; }
    playTimerStart();
    await reloadTodos();
    dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
  };

  const completeTodo = async (todo: TodoDto) => {
    const bidi = bidiFor(todo);
    if (bidi.closeOnComplete && isExternalTodo(todo) && isOpenExternally(todo)) {
      externalCompleteTodoTarget.value = todo; externalCompleteOpen.value = true; return;
    }
    if (!doneStatus.value) return;
    const moved = await moveAndSyncDashboardTodo(refs, todo, doneStatus.value.id, bidi.syncStatus);
    if (moved) dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
  };

  const handleExternalCompleted = async () => {
    await reloadTodos();
    dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
  };

  const moveTodoToStatus = async (todo: TodoDto, targetStatusId: string) => {
    const target = refs.statuses.value.find((s) => s.id === targetStatusId);
    if (target?.system_role === 'done') {
      await completeTodo(todo);
      return;
    }
    const moved = await moveAndSyncDashboardTodo(refs, todo, targetStatusId, bidiFor(todo).syncStatus);
    if (moved) dispatchAppEvents([EVENT_TODOS_UPDATED]);
  };

  const removeTodo = async (todoId: string) => {
    const res = await deleteTodo(todoId)();
    if (E.isLeft(res)) { refs.errorMessage.value = formatAppError(res.left); return; }
    await reloadTodos();
    dispatchAppEvents([EVENT_TODOS_UPDATED, EVENT_TIMER_UPDATED]);
  };

  const handleGlobalSync = () => void reloadTodos();

  onMounted(() => {
    void fetchInitialDashboardData(refs);
    for (const ev of TODO_SYNC_EVENTS) window.addEventListener(ev, handleGlobalSync);
  });
  onUnmounted(() => {
    for (const ev of TODO_SYNC_EVENTS) window.removeEventListener(ev, handleGlobalSync);
  });

  return {
    openTodos, completedTodayTodos, statuses: refs.statuses, projects: refs.projects,
    activities: refs.activities, loading: refs.loading, errorMessage: refs.errorMessage,
    reloadTodos, startTodo, stopTimer: () => stopDashboardTimer(refs),
    toggleActiveTodoTimer: () => handleActiveTodoClick(refs.errorMessage, reloadTodos),
    completeTodo, moveTodoToStatus, removeTodo,
    assignTodoToMe: (todo: TodoDto) => assignDashboardTodoToMe(refs, todo),
    externalCompleteOpen, externalCompleteTodoTarget, handleExternalCompleted,
    toggleChecklistItem: (item: TodoChecklistItem) => toggleChecklistItemOnServer(item, refs.errorMessage),
  };
}
