import type { ComputedRef, Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  createTodoStatus,
  updateTodoStatus,
  reorderTodoStatuses,
  deleteTodoStatus,
  type StatusMappingRule,
  type TodoStatus,
} from '../../api';
import { formatAppError } from './todoHelpers';

interface StatusColumnsDeps {
  statuses: Ref<TodoStatus[]>;
  sortedStatuses: ComputedRef<TodoStatus[]>;
  errorMessage: Ref<string>;
  reloadTodos: () => Promise<void>;
}

const reorderColumnIds = (
  ordered: string[],
  statusId: string,
  direction: 'left' | 'right'
): string[] | null => {
  const idx = ordered.indexOf(statusId);
  if (idx === -1) return null;
  const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return null;

  const next = [...ordered];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
};

const moveIdToTarget = (
  ordered: string[],
  sourceId: string,
  targetId: string
): string[] | null => {
  const fromIdx = ordered.indexOf(sourceId);
  const toIdx = ordered.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return null;

  const next = [...ordered];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
};

const updateStatusAndReload = async (
  deps: StatusColumnsDeps,
  payload: Parameters<typeof updateTodoStatus>[0]
): Promise<boolean> => {
  const trimmed = payload.name?.trim();
  if (!trimmed) return false;
  const res = await updateTodoStatus({ ...payload, name: trimmed })();
  if (E.isRight(res)) {
    await deps.reloadTodos();
    return true;
  }
  deps.errorMessage.value = formatAppError(res.left);
  return false;
};

export function useTodoStatusColumns(deps: StatusColumnsDeps) {
  const createColumn = async (name: string, color: string | null): Promise<boolean> => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    const res = await createTodoStatus(trimmed, color)();
    if (E.isRight(res)) {
      await deps.reloadTodos();
      return true;
    }
    deps.errorMessage.value = formatAppError(res.left);
    return false;
  };

  const renameColumn = (
    id: string,
    payload: { name: string; color: string | null; gitlabLabels?: string[]; jiraStatuses?: string[] }
  ): Promise<boolean> =>
    updateStatusAndReload(deps, {
      id,
      name: payload.name,
      color: payload.color,
      gitlabLabels: payload.gitlabLabels ?? [],
      jiraStatuses: payload.jiraStatuses ?? [],
    });

  const updateColumnConfig = (payload: {
    id: string;
    name: string;
    color: string | null;
    gitlabLabelRules: StatusMappingRule[];
    jiraStatusRules: StatusMappingRule[];
  }): Promise<boolean> => updateStatusAndReload(deps, payload);

  const moveColumn = async (statusId: string, direction: 'left' | 'right') => {
    const ordered = deps.sortedStatuses.value.map((s) => s.id);
    const reordered = reorderColumnIds(ordered, statusId, direction);
    if (!reordered) return;
    const res = await reorderTodoStatuses(reordered)();
    if (E.isRight(res)) deps.statuses.value = res.right;
    else deps.errorMessage.value = formatAppError(res.left);
  };

  const reorderColumns = async (sourceStatusId: string, targetStatusId: string) => {
    const ordered = deps.sortedStatuses.value.map((s) => s.id);
    const reordered = moveIdToTarget(ordered, sourceStatusId, targetStatusId);
    if (!reordered) return;
    const res = await reorderTodoStatuses(reordered)();
    if (E.isRight(res)) deps.statuses.value = res.right;
    else deps.errorMessage.value = formatAppError(res.left);
  };

  const removeColumn = async (statusId: string) => {
    const res = await deleteTodoStatus(statusId)();
    if (E.isRight(res)) await deps.reloadTodos();
    else deps.errorMessage.value = formatAppError(res.left);
  };

  return { createColumn, renameColumn, updateColumnConfig, moveColumn, reorderColumns, removeColumn };
}
