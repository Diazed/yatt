import type { TodoDto, TodoStatus } from '../../api';

export interface CardDropTarget {
  statusId: string;
  index: number;
}

const INTERACTIVE_SELECTOR = 'button, a, input, textarea, select, [data-no-drag]';

export const isInteractiveTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof Element)) return false;
  return target.closest(INTERACTIVE_SELECTOR) !== null;
};

export const computeTargetSortOrder = (
  dragged: TodoDto,
  targetStatusId: string,
  siblings: TodoDto[],
  targetIndex: number
): number | null => {
  if (siblings.length === 0) return 0;

  if (dragged.status_id !== targetStatusId) {
    if (targetIndex >= siblings.length) {
      return siblings[siblings.length - 1].sort_order + 1;
    }
    return siblings[Math.max(0, targetIndex)].sort_order;
  }

  if (targetIndex <= 0) {
    return dragged.sort_order > siblings[0].sort_order ? siblings[0].sort_order : null;
  }
  if (targetIndex >= siblings.length) {
    const last = siblings[siblings.length - 1];
    return dragged.sort_order < last.sort_order ? last.sort_order : null;
  }

  const prev = siblings[targetIndex - 1];
  const next = siblings[targetIndex];
  if (dragged.sort_order > next.sort_order) return next.sort_order;
  if (dragged.sort_order < prev.sort_order) return prev.sort_order;
  return null;
};

export const findCardDropTarget = (
  clientX: number,
  clientY: number,
  columnEls: Map<string, HTMLElement>,
  draggedId: string
): CardDropTarget | null => {
  let matchedStatusId: string | null = null;
  let matchedEl: HTMLElement | null = null;

  for (const [statusId, el] of columnEls.entries()) {
    const rect = el.getBoundingClientRect();
    if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
      matchedStatusId = statusId;
      matchedEl = el;
      break;
    }
  }

  if (!matchedStatusId || !matchedEl) return null;

  const cardNodes = matchedEl.querySelectorAll<HTMLElement>('[data-todo-card-id]');
  let index = 0;
  for (const cardEl of cardNodes) {
    if (cardEl.dataset.todoCardId === draggedId) continue;
    const rect = cardEl.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      break;
    }
    index += 1;
  }

  return { statusId: matchedStatusId, index };
};

export const findColumnSlotIndex = (
  contentX: number,
  slotCenters: number[]
): number | null => {
  if (slotCenters.length === 0) return null;
  for (let i = 0; i < slotCenters.length; i += 1) {
    if (contentX < slotCenters[i]) {
      return i;
    }
  }
  return slotCenters.length - 1;
};

export const applyOptimisticTodoMove = (
  todos: TodoDto[],
  todoId: string,
  targetStatus: TodoStatus,
  newSortOrder: number
): TodoDto[] => {
  const existing = todos.find((t) => t.id === todoId);
  if (!existing) return todos;

  const sameStatus = existing.status_id === targetStatus.id;
  const oldOrder = existing.sort_order;

  return todos.map((t) => {
    if (t.id === todoId) {
      return {
        ...t,
        status_id: targetStatus.id,
        status_name: targetStatus.name,
        status_color: targetStatus.color,
        status_system_role: targetStatus.system_role,
        sort_order: newSortOrder,
      };
    }
    if (t.status_id !== targetStatus.id) return t;

    if (!sameStatus) {
      return t.sort_order >= newSortOrder ? { ...t, sort_order: t.sort_order + 1 } : t;
    }
    if (newSortOrder < oldOrder && t.sort_order >= newSortOrder && t.sort_order < oldOrder) {
      return { ...t, sort_order: t.sort_order + 1 };
    }
    if (newSortOrder > oldOrder && t.sort_order > oldOrder && t.sort_order <= newSortOrder) {
      return { ...t, sort_order: t.sort_order - 1 };
    }
    return t;
  });
};
