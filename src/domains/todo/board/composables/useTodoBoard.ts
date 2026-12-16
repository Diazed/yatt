import { computed, ref, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import { getGitLabConnections } from '../../../gitlab/api';
import { getJiraConnections } from '../../../jira/api';
import {
  assignExternalTodoToMe,
  createTodo,
  deleteTodo,
  getExternalMappingOptions,
  markTodoRead,
  type TodoDto,
  type TodoStatus,
} from '../../api';
import {
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from './todoHelpers';
import { collectBoardMappingOptions } from './externalTodoHelpers';
import { useTodoSync } from './useTodoSync';
import { useTodoFilters } from './useTodoFilters';
import { useTodoStatusColumns } from './useTodoStatusColumns';
import { useTodoTimerAndMove } from './useTodoTimerAndMove';

function useColumnMappingOptions(todos: Ref<TodoDto[]>, statuses: Ref<TodoStatus[]>) {
  const remoteOptions = ref<{ gitlabLabels: string[]; jiraStatuses: string[]; hasGitLab: boolean; hasJira: boolean }>({
    gitlabLabels: [],
    jiraStatuses: [],
    hasGitLab: false,
    hasJira: false,
  });
  const loading = ref(false);

  const loadExternalMappingOptions = async () => {
    if (loading.value) return;
    loading.value = true;
    const [res, glRes, jiraRes] = await Promise.all([
      getExternalMappingOptions()(),
      getGitLabConnections()(),
      getJiraConnections()(),
    ]);
    loading.value = false;
    remoteOptions.value = {
      gitlabLabels: E.isRight(res) ? res.right.gitlab_labels : remoteOptions.value.gitlabLabels,
      jiraStatuses: E.isRight(res) ? res.right.jira_statuses : remoteOptions.value.jiraStatuses,
      hasGitLab: E.isRight(glRes) && glRes.right.length > 0,
      hasJira: E.isRight(jiraRes) && jiraRes.right.length > 0,
    };
  };

  const columnMappingOptions = computed(() =>
    collectBoardMappingOptions(todos.value, statuses.value, remoteOptions.value, loading.value)
  );

  return { columnMappingOptions, loadExternalMappingOptions };
}

function createTodoCrudActions(
  sync: ReturnType<typeof useTodoSync>,
  projectFilter: Ref<string>
) {
  const quickAddTodo = async (rawTitle: string): Promise<boolean> => {
    const trimmed = rawTitle.trim();
    if (!trimmed) return false;
    const pf = projectFilter.value;
    const res = await createTodo({
      title: trimmed,
      projectId: pf !== 'all' && pf !== 'inbox' ? pf : null,
      statusId: null,
    })();
    if (E.isLeft(res)) {
      sync.errorMessage.value = formatAppError(res.left);
      return false;
    }
    await sync.reloadTodos();
    dispatchAppEvents([EVENT_TODOS_UPDATED]);
    return true;
  };

  const removeTodo = async (todoId: string) => {
    const res = await deleteTodo(todoId)();
    if (E.isLeft(res)) {
      sync.errorMessage.value = formatAppError(res.left);
      return;
    }
    await sync.reloadTodos();
    dispatchAppEvents([EVENT_TODOS_UPDATED, EVENT_TIMER_UPDATED]);
  };

  const assignTodoToMe = async (todo: TodoDto) => {
    const res = await assignExternalTodoToMe(todo.id)();
    if (E.isLeft(res)) {
      sync.errorMessage.value = formatAppError(res.left, 'Zuweisen fehlgeschlagen');
      return;
    }
    await sync.reloadTodos();
    dispatchAppEvents([EVENT_TODOS_UPDATED]);
  };

  const markTodoAsRead = async (todo: TodoDto) => {
    const res = await markTodoRead(todo.id)();
    if (E.isLeft(res)) {
      sync.errorMessage.value = formatAppError(res.left);
      return;
    }
    await sync.reloadTodos();
    dispatchAppEvents([EVENT_TODOS_UPDATED]);
  };

  return { quickAddTodo, removeTodo, assignTodoToMe, markTodoAsRead };
}

export function useTodoBoard() {
  const sync = useTodoSync();

  const sortedStatuses = computed(() =>
    [...sync.statuses.value].sort((a, b) => a.sort_order - b.sort_order)
  );
  const doneStatus = computed(
    () => sync.statuses.value.find((s) => s.system_role === 'done') ?? null
  );
  const { columnMappingOptions, loadExternalMappingOptions } = useColumnMappingOptions(
    sync.todos,
    sync.statuses
  );

  const filters = useTodoFilters(sync.todos);
  const columns = useTodoStatusColumns({
    statuses: sync.statuses,
    sortedStatuses,
    errorMessage: sync.errorMessage,
    reloadTodos: sync.reloadTodos,
  });
  const timerAndMove = useTodoTimerAndMove({
    statuses: sync.statuses,
    todos: sync.todos,
    doneStatus,
    errorMessage: sync.errorMessage,
    reloadTodos: sync.reloadTodos,
  });
  const actions = createTodoCrudActions(sync, filters.projectFilter);

  return {
    ...sync,
    sortedStatuses,
    columnMappingOptions,
    loadExternalMappingOptions,
    ...filters,
    ...actions,
    ...columns,
    ...timerAndMove,
  };
}
