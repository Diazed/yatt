import { onBeforeUnmount, reactive, ref, type Ref } from 'vue';
import type { TodoDto } from '../../api';
import {
  computeTargetSortOrder,
  findCardDropTarget,
  isInteractiveTarget,
  type CardDropTarget,
} from './boardDragHelpers';
import { useBoardAutoScroll } from './useBoardAutoScroll';

const DRAG_THRESHOLD = 5;

interface CardDragOptions {
  boardEl: Ref<HTMLElement | null>;
  columnEls: Map<string, HTMLElement>;
  columnScrollEls: Map<string, HTMLElement>;
  getTodosByStatus: (statusId: string) => TodoDto[];
  onCommit: (todoId: string, targetStatusId: string, sortOrder: number) => void;
}

interface PendingCardDrag {
  todo: TodoDto;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

const suppressNextClick = () => {
  const handler = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener('click', handler, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', handler, { capture: true }), 50);
};

const findHoveredScrollEl = (
  x: number,
  y: number,
  columnEls: Map<string, HTMLElement>,
  columnScrollEls: Map<string, HTMLElement>
): HTMLElement | null => {
  for (const [statusId, colEl] of columnEls.entries()) {
    const rect = colEl.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      return columnScrollEls.get(statusId) ?? null;
    }
  }
  return null;
};

const createPendingDrag = (todo: TodoDto, event: PointerEvent): PendingCardDrag | null => {
  if (event.button !== 0 || isInteractiveTarget(event.target)) return null;
  const cardEl = event.currentTarget as HTMLElement | null;
  if (!cardEl) return null;
  const rect = cardEl.getBoundingClientRect();
  return {
    todo,
    startX: event.clientX,
    startY: event.clientY,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top,
    width: rect.width,
    height: rect.height,
  };
};

export function useBoardCardDrag(options: CardDragOptions) {
  const draggedTodo = ref<TodoDto | null>(null);
  const dropTarget = ref<CardDropTarget | null>(null);
  const overlay = reactive({ x: 0, y: 0, width: 0, height: 0 });
  let pending: PendingCardDrag | null = null;
  let lastPointer = { x: 0, y: 0 };

  const autoScroll = useBoardAutoScroll(options.boardEl, (x, y) =>
    findHoveredScrollEl(x, y, options.columnEls, options.columnScrollEls)
  );

  const updateDropTarget = (x: number, y: number) => {
    if (!draggedTodo.value) return;
    const hit = findCardDropTarget(x, y, options.columnEls, draggedTodo.value.id);
    if (hit) dropTarget.value = hit;
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('keydown', onKeyDown);
    document.body.style.cursor = '';
    autoScroll.stop();
    pending = null;
    draggedTodo.value = null;
    dropTarget.value = null;
  };

  function onPointerMove(event: PointerEvent) {
    if (!pending) return;
    lastPointer = { x: event.clientX, y: event.clientY };

    if (!draggedTodo.value) {
      if (Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY) < DRAG_THRESHOLD) return;
      draggedTodo.value = pending.todo;
      overlay.width = pending.width;
      overlay.height = pending.height;
      document.body.style.cursor = 'grabbing';
      const idx = options.getTodosByStatus(pending.todo.status_id).findIndex((t) => t.id === pending?.todo.id);
      dropTarget.value = { statusId: pending.todo.status_id, index: Math.max(0, idx) };
      autoScroll.start(event.clientX, event.clientY, () => updateDropTarget(lastPointer.x, lastPointer.y));
    }

    overlay.x = event.clientX - pending.offsetX;
    overlay.y = event.clientY - pending.offsetY;
    autoScroll.updatePointer(event.clientX, event.clientY);
    updateDropTarget(event.clientX, event.clientY);
  }

  function onPointerUp() {
    const todo = draggedTodo.value;
    const target = dropTarget.value;
    cleanup();
    if (!todo || !target) return;
    suppressNextClick();
    const siblings = options.getTodosByStatus(target.statusId).filter((t) => t.id !== todo.id);
    const sortOrder = computeTargetSortOrder(todo, target.statusId, siblings, target.index);
    if (sortOrder !== null) options.onCommit(todo.id, target.statusId, sortOrder);
  }

  function onCancel() {
    if (draggedTodo.value) suppressNextClick();
    cleanup();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') onCancel();
  }

  const startCardDrag = (todo: TodoDto, event: PointerEvent) => {
    const next = createPendingDrag(todo, event);
    if (!next) return;
    pending = next;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKeyDown);
  };

  onBeforeUnmount(cleanup);

  return { draggedTodo, dropTarget, overlay, startCardDrag };
}
