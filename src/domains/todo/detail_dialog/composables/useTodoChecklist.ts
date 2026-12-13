import { ref, computed, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  addTodoChecklistItem,
  updateTodoChecklistItem,
  deleteTodoChecklistItem,
  type TodoDto,
  type TodoChecklistItem,
} from '../../api';
import {
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from '../../board/composables/todoHelpers';

interface LocalChecklistEntry {
  id: string;
  title: string;
  is_checked: boolean;
}

interface ChecklistState {
  checklistItems: Ref<TodoChecklistItem[]>;
  localChecklist: Ref<LocalChecklistEntry[]>;
  newChecklistTitle: Ref<string>;
  checklistBusy: Ref<boolean>;
  errorMessage: Ref<string>;
}

const addServerItem = async (todoId: string, title: string, state: ChecklistState) => {
  state.checklistBusy.value = true;
  const res = await addTodoChecklistItem(todoId, title)();
  state.checklistBusy.value = false;
  if (E.isLeft(res)) {
    state.errorMessage.value = formatAppError(res.left);
    return;
  }
  state.checklistItems.value.push(res.right);
  state.newChecklistTitle.value = '';
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
};

const toggleServerItem = async (itemId: string, nextChecked: boolean, state: ChecklistState) => {
  const target = state.checklistItems.value.find((i) => i.id === itemId);
  if (!target) return;
  target.is_checked = nextChecked;
  const res = await updateTodoChecklistItem(itemId, { isChecked: nextChecked })();
  if (E.isLeft(res)) {
    target.is_checked = !nextChecked;
    state.errorMessage.value = formatAppError(res.left);
    return;
  }
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
};

const deleteServerItem = async (itemId: string, state: ChecklistState) => {
  const res = await deleteTodoChecklistItem(itemId)();
  if (E.isLeft(res)) {
    state.errorMessage.value = formatAppError(res.left);
    return;
  }
  state.checklistItems.value = state.checklistItems.value.filter((i) => i.id !== itemId);
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
};

export function useTodoChecklist(options: {
  getTodoProp: () => TodoDto | null;
  errorMessage: Ref<string>;
}) {
  const state: ChecklistState = {
    checklistItems: ref<TodoChecklistItem[]>([]),
    localChecklist: ref<LocalChecklistEntry[]>([]),
    newChecklistTitle: ref(''),
    checklistBusy: ref(false),
    errorMessage: options.errorMessage,
  };

  const displayedChecklist = computed(() =>
    options.getTodoProp() !== null ? state.checklistItems.value : state.localChecklist.value
  );

  const resetChecklist = (todo: TodoDto | null) => {
    state.newChecklistTitle.value = '';
    state.checklistItems.value = todo
      ? [...todo.checklist_items].sort((a, b) => a.sort_order - b.sort_order)
      : [];
    state.localChecklist.value = [];
  };

  const handleAddChecklistItem = async () => {
    const trimmed = state.newChecklistTitle.value.trim();
    if (!trimmed) return;
    const todo = options.getTodoProp();
    if (todo) {
      await addServerItem(todo.id, trimmed, state);
      return;
    }
    state.localChecklist.value.push({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      is_checked: false,
    });
    state.newChecklistTitle.value = '';
  };

  const handleToggleChecklistItem = async (itemId: string, nextChecked: boolean) => {
    if (options.getTodoProp()) {
      await toggleServerItem(itemId, nextChecked, state);
      return;
    }
    const target = state.localChecklist.value.find((i) => i.id === itemId);
    if (target) target.is_checked = nextChecked;
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    if (options.getTodoProp()) {
      await deleteServerItem(itemId, state);
      return;
    }
    state.localChecklist.value = state.localChecklist.value.filter((i) => i.id !== itemId);
  };

  return {
    ...state,
    displayedChecklist,
    resetChecklist,
    handleAddChecklistItem,
    handleToggleChecklistItem,
    handleDeleteChecklistItem,
  };
}
