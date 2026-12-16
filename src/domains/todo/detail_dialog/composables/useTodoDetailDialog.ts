import { ref, computed, watch, type Ref } from 'vue';
import type { TodoDto, TodoStatus, TodoPriority, TodoAttachmentDto } from '../../api';
import type { Project } from '../../../project/api';
import type { Activity } from '../../../activity/api';
import { useSettings } from '../../../setting/composables/useSettings';
import { useTodoChecklist } from './useTodoChecklist';
import { useTodoLookups } from './useTodoLookups';
import { useTodoAttachments } from './useTodoAttachments';
import { useSavedFeedback } from './useSavedFeedback';
import { applyTodoFormValues, saveTodoForm, type DetailFormRefs } from './todoFormHelpers';
import {
  applyQuickTodoUpdateState,
  deleteTodoItem,
  flushCreatedAttachments,
  performQuickStatusChange,
  syncDialogOnOpen,
} from './todoDetailQuickActions';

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
    ([isOpen]) => {
      clearSavedFeedback();
      if (!isOpen) return;
      void syncDialogOnOpen({
        options, currentTodo, isEditing, settings,
        ensureLookupsLoaded: lookups.ensureLookupsLoaded, loadSettings,
        resetFormToTodo, resetChecklist: checklist.resetChecklist,
        loadAttachments: attachmentsState.loadAttachments, resetAttachments: attachmentsState.resetAttachments,
      });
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

  const quickChangeStatus = (targetStatusId: string) => performQuickStatusChange({
    targetStatusId, currentTodo, form, statuses: lookups.availableStatuses.value, onSaved: options.onSaved,
  });

  const applyQuickTodoUpdate = (updated: TodoDto) =>
    applyQuickTodoUpdateState({ updated, currentTodo, form, onSaved: options.onSaved });

  const handleDelete = () => deleteTodoItem(currentTodo.value, form, options.onDeleted, options.onClose);

  return {
    ...form, ...checklist, ...attachmentsState, currentTodo, savedFeedback,
    availableProjects: lookups.availableProjects, availableStatuses: lookups.availableStatuses,
    filteredActivities: lookups.filteredActivities, isEditMode, isEditing,
    enterEditMode, cancelEditMode, insertAttachmentIntoDescription, uploadFiles,
    quickChangeStatus, applyQuickTodoUpdate, handleSave, handleDelete,
  };
}
