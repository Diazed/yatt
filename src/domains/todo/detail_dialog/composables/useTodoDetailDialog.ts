import { ref, computed, watch, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import { deleteTodo, updateTodo, type TodoDto, type TodoStatus, type TodoPriority, type TodoAttachmentDto } from '../../api';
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
import { useTodoAttachments } from './useTodoAttachments';
import { useSavedFeedback } from './useSavedFeedback';
import { applyTodoFormValues, saveTodoForm, type DetailFormRefs } from './todoFormHelpers';

interface DetailDialogOptions {
  getModelValue: () => boolean;
  getTodoProp: () => TodoDto | null;
  getInitialEditMode?: () => boolean | undefined;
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



const insertAttachmentMd = (desc: Ref<string>, att: TodoAttachmentDto) => {
  const md = `![${att.file_name}](yatt-attachment://${att.id})`;
  desc.value = desc.value.trim() ? `${desc.value.trimEnd()}\n\n${md}` : md;
};

const flushCreatedAttachments = async (
  created: TodoDto,
  description: Ref<string>,
  flushFn: (id: string, desc: string) => Promise<string>
) => {
  const updatedDesc = await flushFn(created.id, description.value);
  if (updatedDesc !== description.value) {
    await updateTodo({
      id: created.id, title: created.title, description: updatedDesc || null, statusId: created.status_id,
      projectId: created.project_id, activityId: created.activity_id, priority: created.priority,
      dueDate: created.due_date, estimatedSeconds: created.estimated_seconds, tagIds: created.tags.map((t) => t.id),
    })();
  }
};

const deleteTodoItem = async (
  todo: TodoDto | null,
  form: DetailFormRefs,
  onDeleted: () => void,
  onClose: () => void
) => {
  if (!todo) return;
  form.saving.value = true;
  const res = await deleteTodo(todo.id)();
  form.saving.value = false;
  if (E.isLeft(res)) { form.errorMessage.value = formatAppError(res.left); return; }
  dispatchAppEvents([EVENT_TODOS_UPDATED, EVENT_TIMER_UPDATED]);
  onDeleted();
  onClose();
};

export function useTodoDetailDialog(options: DetailDialogOptions) {
  const form = createInitialFormRefs();
  const currentTodo = ref<TodoDto | null>(null);
  const { savedFeedback, clearSavedFeedback, triggerSavedFeedback } = useSavedFeedback(form);
  const { settings, loadSettings } = useSettings();
  const lookups = useTodoLookups(options, form.projectId);
  const checklist = useTodoChecklist({ getTodoProp: () => currentTodo.value, errorMessage: form.errorMessage });
  const attachmentsState = useTodoAttachments({
    getTodoId: () => currentTodo.value?.id ?? null,
    setError: (msg) => { form.errorMessage.value = msg; },
  });
  const isEditing = ref(false);
  const isEditMode = computed(() => currentTodo.value !== null);

  const resetFormToTodo = (todo: TodoDto | null) => applyTodoFormValues({
    form, todo, defaultProjectId: options.getDefaultProjectId(),
    defaultStatusId: options.getDefaultStatusId() || settings.value.todo_default_status_id?.trim() || null,
    statuses: lookups.availableStatuses.value,
  });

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
      isEditing.value = todo === null ? true : Boolean(options.getInitialEditMode?.());
      resetFormToTodo(todo);
      checklist.resetChecklist(todo);
      if (todo) void attachmentsState.loadAttachments(todo.id);
      else attachmentsState.resetAttachments();
    },
    { immediate: true }
  );

  watch(form.projectId, (nextProj, prevProj) => {
    if (nextProj !== prevProj && !lookups.filteredActivities.value.some((a) => a.id === form.activityId.value)) {
      form.activityId.value = '';
    }
  });

  const insertAttachmentIntoDescription = (att: TodoAttachmentDto) => insertAttachmentMd(form.description, att);
  const uploadFiles = async (files: File[]) => { for (const f of files) await attachmentsState.uploadImageFile(f); };
  const enterEditMode = () => { isEditing.value = true; };
  const cancelEditMode = () => {
    if (!currentTodo.value) return options.onClose();
    resetFormToTodo(currentTodo.value);
    isEditing.value = false;
  };

  const handleSave = () => {
    clearSavedFeedback();
    return saveTodoForm({
      form, todo: currentTodo.value, statuses: lookups.availableStatuses.value,
      checklistTitles: checklist.localChecklist.value.map((c) => c.title),
      onSaved: options.onSaved,
      onUpdated: (updated) => { currentTodo.value = updated; triggerSavedFeedback(); isEditing.value = false; },
      onCreated: (created) => flushCreatedAttachments(created, form.description, attachmentsState.flushPendingAttachments),
      onClose: options.onClose,
    });
  };

  const handleDelete = () => deleteTodoItem(currentTodo.value, form, options.onDeleted, options.onClose);

  return {
    ...form, ...checklist, ...attachmentsState, currentTodo, savedFeedback,
    availableProjects: lookups.availableProjects, availableStatuses: lookups.availableStatuses,
    filteredActivities: lookups.filteredActivities, isEditMode, isEditing,
    enterEditMode, cancelEditMode, insertAttachmentIntoDescription, uploadFiles,
    handleSave, handleDelete,
  };
}
