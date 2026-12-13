import { ref, type ComputedRef, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  moveTodo,
  startTodoTimer,
  syncTodoStatusToExternal,
  type TodoDto,
  type TodoStatus,
} from '../../api';
import { stopActiveTimeEntry } from '../../../time_tracking/api';
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds';
import { useBidirectionalSyncSettings } from '../../../setting/composables/useBidirectionalSyncSettings';
import {
  EVENT_TIMER_STARTED,
  EVENT_TIMER_STOPPED,
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from './todoHelpers';
import { isExternalTodo, isJiraTodo, isOpenExternally } from './externalTodoHelpers';
import { applyOptimisticTodoMove } from './boardDragHelpers';

interface TimerAndMoveDeps {
  statuses: Ref<TodoStatus[]>;
  todos: Ref<TodoDto[]>;
  doneStatus: ComputedRef<TodoStatus | null>;
  errorMessage: Ref<string>;
  reloadTodos: () => Promise<void>;
}

const notifyAfterMove = (isDone: boolean) => {
  if (isDone) {
    dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
  } else {
    dispatchAppEvents([EVENT_TODOS_UPDATED]);
  }
};

const shouldPromptExternalComplete = (todo: TodoDto | undefined): boolean =>
  Boolean(todo && isExternalTodo(todo) && isOpenExternally(todo) && todo.status_system_role !== 'done');

async function executeMove(
  deps: TimerAndMoveDeps,
  moveArgs: { todoId: string; targetStatusId: string; newSortOrder: number; playDone: () => void; syncStatus: boolean }
) {
  const existing = deps.todos.value.find((t) => t.id === moveArgs.todoId);
  const targetStatus = deps.statuses.value.find((s) => s.id === moveArgs.targetStatusId);
  const previousTodos = deps.todos.value;
  const previousStatusId = existing?.status_id;

  if (targetStatus) {
    deps.todos.value = applyOptimisticTodoMove(deps.todos.value, moveArgs.todoId, targetStatus, moveArgs.newSortOrder);
  }
  const res = await moveTodo(moveArgs.todoId, moveArgs.targetStatusId, moveArgs.newSortOrder)();
  if (E.isLeft(res)) {
    deps.todos.value = previousTodos;
    deps.errorMessage.value = formatAppError(res.left);
    return;
  }

  const isDone = targetStatus?.system_role === 'done';
  if (isDone) moveArgs.playDone();

  if (moveArgs.syncStatus && existing && isExternalTodo(existing) && previousStatusId && previousStatusId !== moveArgs.targetStatusId) {
    const extRes = await syncTodoStatusToExternal(moveArgs.todoId, previousStatusId, moveArgs.targetStatusId)();
    if (E.isLeft(extRes)) {
      deps.errorMessage.value = formatAppError(extRes.left, 'Externer Status-Sync fehlgeschlagen');
    }
  }
  await deps.reloadTodos();
  notifyAfterMove(isDone);
}

export function useTodoTimerAndMove(deps: TimerAndMoveDeps) {
  const activityPickerOpen = ref(false);
  const activityPickerTodo = ref<TodoDto | null>(null);
  const externalCompleteOpen = ref(false);
  const externalCompleteTodoTarget = ref<TodoDto | null>(null);
  const { playTodoComplete, playTimerStart } = useFeedbackSounds();
  const { config: gitlabBidi } = useBidirectionalSyncSettings('gitlab');
  const { config: jiraBidi } = useBidirectionalSyncSettings('jira');

  const bidiFor = (todo: TodoDto | undefined) =>
    todo && isJiraTodo(todo) ? jiraBidi : gitlabBidi;

  const openExternalComplete = (todo: TodoDto | undefined) => {
    externalCompleteTodoTarget.value = todo ?? null;
    externalCompleteOpen.value = true;
  };

  const moveTodoToStatus = async (todoId: string, targetStatusId: string, newSortOrder: number) => {
    const existing = deps.todos.value.find((t) => t.id === todoId);
    const targetStatus = deps.statuses.value.find((s) => s.id === targetStatusId);
    const bidi = bidiFor(existing);
    if (targetStatus?.system_role === 'done' && bidi.closeOnComplete && shouldPromptExternalComplete(existing)) {
      openExternalComplete(existing);
      return;
    }
    await executeMove(deps, {
      todoId,
      targetStatusId,
      newSortOrder,
      playDone: playTodoComplete,
      syncStatus: bidi.syncStatus,
    });
  };

  const completeTodo = async (todo: TodoDto) => {
    if (bidiFor(todo).closeOnComplete && shouldPromptExternalComplete(todo)) {
      openExternalComplete(todo);
      return;
    }
    if (!deps.doneStatus.value) return;
    const res = await moveTodo(todo.id, deps.doneStatus.value.id, 0)();
    if (E.isLeft(res)) { deps.errorMessage.value = formatAppError(res.left); return; }
    await deps.reloadTodos();
    notifyAfterMove(true);
  };

  const handleExternalCompleted = async () => { playTodoComplete(); await deps.reloadTodos(); notifyAfterMove(true); };

  const startTimerForTodo = async (todo: TodoDto) => {
    if (!todo.activity_id) { activityPickerTodo.value = todo; activityPickerOpen.value = true; return; }
    const res = await startTodoTimer(todo.id)();
    if (E.isLeft(res)) { deps.errorMessage.value = formatAppError(res.left); return; }
    playTimerStart();
    await deps.reloadTodos();
    dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
  };

  const stopTimer = async () => {
    const res = await stopActiveTimeEntry()();
    if (E.isLeft(res)) { deps.errorMessage.value = formatAppError(res.left); return; }
    await deps.reloadTodos();
    dispatchAppEvents([EVENT_TIMER_STOPPED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
  };

  return {
    activityPickerOpen, activityPickerTodo, externalCompleteOpen, externalCompleteTodoTarget,
    handleExternalCompleted, moveTodoToStatus, completeTodo, startTimerForTodo, stopTimer,
  };
}
