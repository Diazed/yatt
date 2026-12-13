import * as E from 'fp-ts/Either';
import type { Ref } from 'vue';
import {
  updateTodoChecklistItem,
  type TodoChecklistItem,
  type TodoDto,
  type TodoPriority,
} from '../../api';
import {
  getActiveTimelineEntry,
  startPause,
  stopActiveTimeEntry,
  stopPause,
  type Pause,
} from '../../../time_tracking/api';
import { getSettings } from '../../../setting/api';
import {
  EVENT_TIMER_STARTED,
  EVENT_TIMER_STOPPED,
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from '../../board/composables/todoHelpers';

const PRIORITY_WEIGHT: Record<TodoPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export const sortOpenTodos = (list: TodoDto[]): TodoDto[] =>
  [...list]
    .filter((t) => t.status_system_role !== 'done')
    .sort((a, b) => {
      if (a.is_timer_running !== b.is_timer_running) {
        return a.is_timer_running ? -1 : 1;
      }
      const aInProg = a.status_system_role === 'in_progress' ? 1 : 0;
      const bInProg = b.status_system_role === 'in_progress' ? 1 : 0;
      if (aInProg !== bInProg) return bInProg - aInProg;

      const pa = a.priority ? PRIORITY_WEIGHT[a.priority] : 0;
      const pb = b.priority ? PRIORITY_WEIGHT[b.priority] : 0;
      if (pa !== pb) return pb - pa;

      return a.sort_order - b.sort_order;
    });

const parseUtcTimestamp = (raw: string): Date => {
  const hasZone = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
  return new Date(hasZone ? raw : `${raw}Z`);
};

export const filterCompletedToday = (list: TodoDto[]): TodoDto[] => {
  const now = new Date();
  return list.filter((t) => {
    if (t.status_system_role !== 'done') return false;
    const updated = parseUtcTimestamp(t.updated_at);
    return (
      !Number.isNaN(updated.getTime()) &&
      updated.getFullYear() === now.getFullYear() &&
      updated.getMonth() === now.getMonth() &&
      updated.getDate() === now.getDate()
    );
  });
};

export const toggleChecklistItemOnServer = async (
  item: TodoChecklistItem,
  errorMessage: Ref<string>
): Promise<void> => {
  const nextChecked = !item.is_checked;
  item.is_checked = nextChecked;
  const res = await updateTodoChecklistItem(item.id, { isChecked: nextChecked })();
  if (E.isLeft(res)) {
    item.is_checked = !nextChecked;
    errorMessage.value = formatAppError(res.left);
    return;
  }
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
};

const resolveDashboardClickBehavior = async (): Promise<string> => {
  const res = await getSettings()();
  if (E.isLeft(res)) return 'pause';
  const entry =
    res.right.find((s) => s.key === 'dashboard_activity_click_behavior') ??
    res.right.find((s) => s.key === 'dashboard_task_click_behavior');
  return entry?.value || 'pause';
};

export const handleActiveTodoClick = async (
  errorMessage: Ref<string>,
  reloadTodos: () => Promise<void>
): Promise<void> => {
  const behavior = await resolveDashboardClickBehavior();
  if (behavior === 'stop') {
    const res = await stopActiveTimeEntry()();
    if (E.isLeft(res)) {
      errorMessage.value = formatAppError(res.left);
      return;
    }
    await reloadTodos();
    dispatchAppEvents([EVENT_TIMER_STOPPED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
    return;
  }

  const activeRes = await getActiveTimelineEntry()();
  if (E.isLeft(activeRes) || !activeRes.right) return;
  const entry = activeRes.right;
  const activePause = entry.pauses.find((p: Pause) => p.end_time === null);
  const pauseRes = activePause
    ? await stopPause(activePause.id)()
    : await startPause(entry.id)();

  if (E.isLeft(pauseRes)) {
    errorMessage.value = formatAppError(pauseRes.left);
    return;
  }
  await reloadTodos();
  dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
};
