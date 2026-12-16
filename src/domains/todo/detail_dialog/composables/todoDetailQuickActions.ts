import type { Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  deleteTodo,
  markTodoRead,
  moveTodo,
  syncTodoStatusToExternal,
  updateTodo,
  type TodoDto,
  type TodoStatus,
} from '../../api';
import { loadBidirectionalSyncSnapshot } from '../../../setting/composables/useBidirectionalSyncSettings';
import { isExternalTodo, isJiraTodo } from '../../board/composables/externalTodoHelpers';
import {
  EVENT_TIMER_STARTED,
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from '../../board/composables/todoHelpers';
import type { DetailFormRefs } from './todoFormHelpers';

const markOpenedTodoRead = async (
  todoId: string,
  currentTodo: Ref<TodoDto | null>
): Promise<void> => {
  const res = await markTodoRead(todoId)();
  if (E.isLeft(res)) return;
  if (currentTodo.value?.id === todoId) {
    currentTodo.value = res.right;
  }
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
};

export const applyQuickTodoUpdateState = (params: {
  updated: TodoDto;
  currentTodo: Ref<TodoDto | null>;
  form: DetailFormRefs;
  onSaved: () => void;
}): void => {
  const { updated, currentTodo, form, onSaved } = params;
  currentTodo.value = updated;
  form.statusId.value = updated.status_id;
  form.tagIds.value = updated.tags.map((t) => t.id);
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
  onSaved();
};

const syncExternalStatusIfEnabled = async (
  todo: TodoDto,
  targetStatusId: string,
  form: DetailFormRefs
): Promise<TodoDto | null> => {
  if (!isExternalTodo(todo)) return null;
  const bidi = await loadBidirectionalSyncSnapshot(isJiraTodo(todo) ? 'jira' : 'gitlab');
  if (!bidi.syncStatus) return null;
  const extRes = await syncTodoStatusToExternal(todo.id, todo.status_id, targetStatusId)();
  if (E.isRight(extRes)) return extRes.right;
  form.errorMessage.value = formatAppError(extRes.left, 'Externer Status-Sync fehlgeschlagen');
  return null;
};

export const performQuickStatusChange = async (params: {
  targetStatusId: string;
  currentTodo: Ref<TodoDto | null>;
  form: DetailFormRefs;
  statuses: TodoStatus[];
  onSaved: () => void;
}): Promise<void> => {
  const { targetStatusId, currentTodo, form, statuses, onSaved } = params;
  const todo = currentTodo.value;
  if (!todo || todo.status_id === targetStatusId) return;

  form.errorMessage.value = '';
  const moveRes = await moveTodo(todo.id, targetStatusId, 0)();
  if (E.isLeft(moveRes)) {
    form.errorMessage.value = formatAppError(moveRes.left);
    return;
  }

  const syncedTodo = await syncExternalStatusIfEnabled(todo, targetStatusId, form);
  const nextTodo = syncedTodo ?? moveRes.right;

  currentTodo.value = nextTodo;
  form.statusId.value = nextTodo.status_id;
  const targetStatus = statuses.find((s) => s.id === targetStatusId);
  const completedNow = targetStatus?.system_role === 'done' && todo.status_system_role !== 'done';
  dispatchAppEvents(
    completedNow ? [EVENT_TODOS_UPDATED, EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED] : [EVENT_TODOS_UPDATED]
  );
  onSaved();
};

export const flushCreatedAttachments = async (
  created: TodoDto,
  description: Ref<string>,
  flushFn: (id: string, desc: string) => Promise<string>
): Promise<void> => {
  const updatedDesc = await flushFn(created.id, description.value);
  if (updatedDesc !== description.value) {
    await updateTodo({
      id: created.id, title: created.title, description: updatedDesc || null, statusId: created.status_id,
      projectId: created.project_id, activityId: created.activity_id, priority: created.priority,
      dueDate: created.due_date, estimatedSeconds: created.estimated_seconds, tagIds: created.tags.map((t) => t.id),
    })();
  }
};

export const deleteTodoItem = async (
  todo: TodoDto | null,
  form: DetailFormRefs,
  onDeleted: () => void,
  onClose: () => void
): Promise<void> => {
  if (!todo) return;
  form.saving.value = true;
  const res = await deleteTodo(todo.id)();
  form.saving.value = false;
  if (E.isLeft(res)) { form.errorMessage.value = formatAppError(res.left); return; }
  dispatchAppEvents([EVENT_TODOS_UPDATED, EVENT_TIMER_UPDATED]);
  onDeleted();
  onClose();
};

export const syncDialogOnOpen = async (params: {
  options: {
    getTodoProp: () => TodoDto | null;
    getInitialEditMode?: () => boolean | undefined;
    getDefaultStatusId: () => string | null | undefined;
  };
  currentTodo: Ref<TodoDto | null>;
  isEditing: Ref<boolean>;
  settings: Ref<Record<string, string | undefined>>;
  ensureLookupsLoaded: () => Promise<unknown>;
  loadSettings: () => Promise<unknown>;
  resetFormToTodo: (todo: TodoDto | null) => void;
  resetChecklist: (todo: TodoDto | null) => void;
  loadAttachments: (todoId: string) => Promise<unknown>;
  resetAttachments: () => void;
}): Promise<void> => {
  const { options, currentTodo, isEditing, settings } = params;
  const tasks: Promise<unknown>[] = [params.ensureLookupsLoaded()];
  if (!options.getTodoProp() && !options.getDefaultStatusId() && Object.keys(settings.value).length === 0) {
    tasks.push(params.loadSettings());
  }
  await Promise.all(tasks);
  const todo = options.getTodoProp();
  currentTodo.value = todo;
  isEditing.value = todo === null ? true : Boolean(options.getInitialEditMode?.());
  params.resetFormToTodo(todo);
  params.resetChecklist(todo);
  if (todo) {
    void params.loadAttachments(todo.id);
    if (todo.has_unread_updates) void markOpenedTodoRead(todo.id, currentTodo);
  } else {
    params.resetAttachments();
  }
};
