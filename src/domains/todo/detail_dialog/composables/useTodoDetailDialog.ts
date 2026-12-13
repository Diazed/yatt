import { ref, computed, watch, onUnmounted } from 'vue';
import * as E from 'fp-ts/Either';
import { deleteTodo, type TodoDto, type TodoStatus, type TodoPriority } from '../../api';
import type { Project } from '../../../project/api';
import type { Activity } from '../../../activity/api';
import { useSettings } from '../../../setting/composables/useSettings';
import {
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from '../../board/composables/todoHelpers';
import { useTodoChecklist } from './useTodoChecklist';
import { useTodoLookups } from './useTodoLookups';
import { applyTodoFormValues, saveTodoForm, type DetailFormRefs } from './todoFormHelpers';

interface DetailDialogOptions {
  getModelValue: () => boolean;
  getTodoProp: () => TodoDto | null;
  getDefaultStatusId: () => string | null | undefined;
  getDefaultProjectId: () => string | null | undefined;
  getProjectsProp: () => Project[] | undefined;
  getActivitiesProp: () => Activity[] | undefined;
  getStatusesProp: () => TodoStatus[] | undefined;
  onSaved: () => void;
  onDeleted: () => void;
  onClose: () => void;
}

const createInitialFormRefs = (): DetailFormRefs => ({
  title: ref(''),
  description: ref(''),
  projectId: ref(''),
  activityId: ref(''),
  statusId: ref(''),
  priority: ref<TodoPriority | ''>(''),
  dueDate: ref(''),
  estimateInput: ref(''),
  tagIds: ref<string[]>([]),
  saving: ref(false),
  errorMessage: ref(''),
});

const useSavedFeedback = (form: DetailFormRefs) => {
  const savedFeedback = ref(false);
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clear = () => {
    savedFeedback.value = false;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const trigger = () => {
    clear();
    savedFeedback.value = true;
    timer = setTimeout(clear, 2500);
  };

  watch(
    [form.title, form.description, form.projectId, form.activityId, form.statusId, form.priority, form.dueDate, form.estimateInput, form.tagIds],
    () => { if (savedFeedback.value) clear(); },
    { deep: true }
  );
  onUnmounted(clear);

  return { savedFeedback, clearSavedFeedback: clear, triggerSavedFeedback: trigger };
};

export function useTodoDetailDialog(options: DetailDialogOptions) {
  const form = createInitialFormRefs();
  const currentTodo = ref<TodoDto | null>(null);
  const { savedFeedback, clearSavedFeedback, triggerSavedFeedback } = useSavedFeedback(form);
  const { settings, loadSettings } = useSettings();
  const lookups = useTodoLookups(options, form.projectId);
  const checklist = useTodoChecklist({ getTodoProp: () => currentTodo.value, errorMessage: form.errorMessage });
  const isEditMode = computed(() => currentTodo.value !== null);

  watch(
    () => [options.getModelValue(), options.getTodoProp()] as const,
    async ([isOpen]) => {
      clearSavedFeedback();
      if (!isOpen) return;
      const tasks: Promise<unknown>[] = [lookups.ensureLookupsLoaded()];
      if (!options.getTodoProp() && !options.getDefaultStatusId() && Object.keys(settings.value).length === 0) {
        tasks.push(loadSettings());
      }
      await Promise.all(tasks);
      const todo = options.getTodoProp();
      currentTodo.value = todo;
      const configuredDefaultStatus = settings.value.todo_default_status_id?.trim() || null;
      applyTodoFormValues({
        form, todo,
        defaultProjectId: options.getDefaultProjectId(),
        defaultStatusId: options.getDefaultStatusId() || configuredDefaultStatus,
        statuses: lookups.availableStatuses.value,
      });
      checklist.resetChecklist(todo);
    },
    { immediate: true }
  );

  watch(form.projectId, (nextProj, prevProj) => {
    if (nextProj !== prevProj && !lookups.filteredActivities.value.some((a) => a.id === form.activityId.value)) {
      form.activityId.value = '';
    }
  });

  const handleSave = () => {
    clearSavedFeedback();
    return saveTodoForm({
      form, todo: currentTodo.value, statuses: lookups.availableStatuses.value,
      checklistTitles: checklist.localChecklist.value.map((c) => c.title),
      onSaved: options.onSaved,
      onUpdated: (updated) => { currentTodo.value = updated; triggerSavedFeedback(); },
      onClose: options.onClose,
    });
  };

  const handleDelete = async () => {
    const todo = currentTodo.value;
    if (!todo) return;
    form.saving.value = true;
    const res = await deleteTodo(todo.id)();
    form.saving.value = false;
    if (E.isLeft(res)) {
      form.errorMessage.value = formatAppError(res.left);
      return;
    }
    dispatchAppEvents([EVENT_TODOS_UPDATED, EVENT_TIMER_UPDATED]);
    options.onDeleted();
    options.onClose();
  };

  return {
    ...form, ...checklist, currentTodo, savedFeedback,
    availableProjects: lookups.availableProjects, availableStatuses: lookups.availableStatuses,
    filteredActivities: lookups.filteredActivities, isEditMode, handleSave, handleDelete,
  };
}
