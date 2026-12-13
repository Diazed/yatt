import { computed, onBeforeUnmount, reactive, ref, type Ref } from 'vue';
import type { TodoStatus } from '../../api';
import { findColumnSlotIndex, isInteractiveTarget } from './boardDragHelpers';
import { useBoardAutoScroll } from './useBoardAutoScroll';

const DRAG_THRESHOLD = 5;

interface ColumnDragOptions {
  boardEl: Ref<HTMLElement | null>;
  statuses: Ref<TodoStatus[]>;
  enabled: Ref<boolean>;
  columnEls: Map<string, HTMLElement>;
  onCommit: (sourceStatusId: string, targetStatusId: string) => void;
}

interface PendingColumnDrag {
  status: TodoStatus;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

const reorderStatuses = (
  list: TodoStatus[],
  draggedId: string | undefined,
  targetIdx: number | null
): TodoStatus[] => {
  if (!draggedId || targetIdx === null) return list;
  const fromIdx = list.findIndex((s) => s.id === draggedId);
  if (fromIdx === -1 || fromIdx === targetIdx) return list;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
};

const captureSlotCenters = (
  statuses: TodoStatus[],
  columnEls: Map<string, HTMLElement>,
  scrollLeft: number
): number[] =>
  statuses.map((st) => {
    const el = columnEls.get(st.id);
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return rect.left + rect.width / 2 + scrollLeft;
  });

const createPendingColumn = (
  status: TodoStatus,
  event: PointerEvent,
  columnEls: Map<string, HTMLElement>
): PendingColumnDrag | null => {
  if (event.button !== 0 || isInteractiveTarget(event.target)) return null;
  const colEl = columnEls.get(status.id);
  if (!colEl) return null;
  const rect = colEl.getBoundingClientRect();
  return {
    status,
    startX: event.clientX,
    startY: event.clientY,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top,
    width: rect.width,
    height: rect.height,
  };
};

export function useBoardColumnDrag(options: ColumnDragOptions) {
  const draggedStatus = ref<TodoStatus | null>(null);
  const targetIndex = ref<number | null>(null);
  const overlay = reactive({ x: 0, y: 0, width: 0, height: 0 });
  let pending: PendingColumnDrag | null = null;
  let slotCenters: number[] = [];
  let lastClientX = 0;

  const autoScroll = useBoardAutoScroll(options.boardEl, () => null);
  const displayStatuses = computed(() =>
    reorderStatuses(options.statuses.value, draggedStatus.value?.id, targetIndex.value)
  );

  const updateTarget = (clientX: number) => {
    const scrollLeft = options.boardEl.value?.scrollLeft ?? 0;
    const idx = findColumnSlotIndex(clientX + scrollLeft, slotCenters);
    if (idx !== null) targetIndex.value = idx;
  };

  const cleanup = () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', cleanup);
    window.removeEventListener('keydown', onKeyDown);
    document.body.style.cursor = '';
    autoScroll.stop();
    pending = null;
    slotCenters = [];
    draggedStatus.value = null;
    targetIndex.value = null;
  };

  function onPointerMove(event: PointerEvent) {
    if (!pending) return;
    lastClientX = event.clientX;
    if (!draggedStatus.value) {
      if (Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY) < DRAG_THRESHOLD) return;
      slotCenters = captureSlotCenters(options.statuses.value, options.columnEls, options.boardEl.value?.scrollLeft ?? 0);
      draggedStatus.value = pending.status;
      overlay.width = pending.width;
      overlay.height = pending.height;
      targetIndex.value = options.statuses.value.findIndex((s) => s.id === pending?.status.id);
      document.body.style.cursor = 'grabbing';
      autoScroll.start(event.clientX, event.clientY, () => updateTarget(lastClientX));
    }
    overlay.x = event.clientX - pending.offsetX;
    overlay.y = event.clientY - pending.offsetY;
    autoScroll.updatePointer(event.clientX, event.clientY);
    updateTarget(event.clientX);
  }

  function onPointerUp() {
    const status = draggedStatus.value;
    const idx = targetIndex.value;
    const list = options.statuses.value;
    cleanup();
    if (!status || idx === null || idx < 0 || idx >= list.length) return;
    const targetStatus = list[idx];
    if (targetStatus && targetStatus.id !== status.id) options.onCommit(status.id, targetStatus.id);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') cleanup();
  }

  const startColumnDrag = (status: TodoStatus, event: PointerEvent) => {
    if (!options.enabled.value) return;
    const next = createPendingColumn(status, event, options.columnEls);
    if (!next) return;
    pending = next;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cleanup);
    window.addEventListener('keydown', onKeyDown);
  };

  onBeforeUnmount(cleanup);

  return { draggedStatus, displayStatuses, overlay, startColumnDrag };
}
