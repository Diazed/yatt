import type { Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  createTodo,
  updateTodo,
  type TodoDto,
  type TodoStatus,
  type TodoPriority,
} from '../../api';
import { formatEstimateDuration, parseEstimateToSeconds } from '../../board/composables/estimateHelpers';
import { pushExternalUpdatesIfEnabled } from './externalTodoPush';
import {
  EVENT_TIMER_STARTED,
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from '../../board/composables/todoHelpers';

export interface DetailFormRefs {
  title: Ref<string>;
  description: Ref<string>;
  projectId: Ref<string>;
  activityId: Ref<string>;
  statusId: Ref<string>;
  priority: Ref<TodoPriority | ''>;
  dueDate: Ref<string>;
  estimateInput: Ref<string>;
  tagIds: Ref<string[]>;
  saving: Ref<boolean>;
  errorMessage: Ref<string>;
}

interface SaveFormParams {
  form: DetailFormRefs;
  todo: TodoDto | null;
  statuses: TodoStatus[];
  checklistTitles: string[];
  onSaved: () => void;
  onUpdated?: (todo: TodoDto) => void;
  onCreated?: (todo: TodoDto) => Promise<void> | void;
  onClose: () => void;
}

export const applyTodoFormValues = (params: {
  form: DetailFormRefs;
  todo: TodoDto | null;
  defaultProjectId: string | null | undefined;
  defaultStatusId: string | null | undefined;
  statuses: TodoStatus[];
}) => {
  const { form, todo, defaultProjectId, defaultStatusId, statuses } = params;
  form.errorMessage.value = '';
  form.title.value = todo?.title ?? '';
  form.description.value = todo?.description ?? '';
  form.projectId.value = todo ? (todo.project_id ?? '') : (defaultProjectId ?? '');
  form.activityId.value = todo?.activity_id ?? '';
  form.statusId.value =
    todo?.status_id ??
    defaultStatusId ??
    statuses.find((s) => s.system_role === 'todo')?.id ??
    statuses[0]?.id ??
    '';
  form.priority.value = todo?.priority ?? '';
  form.dueDate.value = todo?.due_date ? todo.due_date.slice(0, 10) : '';
  form.estimateInput.value = formatEstimateDuration(todo?.estimated_seconds);
  form.tagIds.value = todo ? todo.tags.map((t) => t.id) : [];
};

export const saveTodoForm = async (params: SaveFormParams) => {
  const { form, todo, statuses, checklistTitles, onSaved, onUpdated, onCreated, onClose } = params;
  const trimmedTitle = form.title.value.trim();
  if (!trimmedTitle) {
    form.errorMessage.value = 'Bitte einen Titel eingeben.';
    return;
  }

  form.saving.value = true;
  form.errorMessage.value = '';
  const estimatedSeconds = parseEstimateToSeconds(form.estimateInput.value);
  const basePayload = {
    title: trimmedTitle,
    description: form.description.value.trim() ? form.description.value : null,
    projectId: form.projectId.value || null,
    activityId: form.activityId.value || null,
    priority: form.priority.value || null,
    dueDate: form.dueDate.value || null,
    estimatedSeconds,
    tagIds: form.tagIds.value,
  };
  const nextStatusId = form.statusId.value || todo?.status_id || '';

  const res = todo
    ? await updateTodo({ ...basePayload, id: todo.id, statusId: nextStatusId })()
    : await createTodo({ ...basePayload, statusId: form.statusId.value || null, checklistTitles })();

  if (E.isLeft(res)) {
    form.saving.value = false;
    form.errorMessage.value = formatAppError(res.left);
    return;
  }

  const extErr = todo
    ? await pushExternalUpdatesIfEnabled(todo, {
        nextStatusId,
        nextDueDate: basePayload.dueDate,
        nextPriority: basePayload.priority,
        nextDescription: basePayload.description,
        nextEstimate: estimatedSeconds,
      })
    : null;
  form.saving.value = false;

  const targetStatus = statuses.find((s) => s.id === form.statusId.value);
  const completedNow = todo && targetStatus?.system_role === 'done' && todo.status_system_role !== 'done';
  dispatchAppEvents(
    completedNow ? [EVENT_TODOS_UPDATED, EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED] : [EVENT_TODOS_UPDATED]
  );
  onSaved();
  if (extErr) {
    form.errorMessage.value = extErr;
    return;
  }
  if (todo) {
    onUpdated?.(res.right);
    return;
  }
  await onCreated?.(res.right);
  onClose();
};
