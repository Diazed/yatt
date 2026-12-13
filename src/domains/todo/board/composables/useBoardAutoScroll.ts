import { onBeforeUnmount, type Ref } from 'vue';

const EDGE_THRESHOLD_Y = 56;
const EDGE_THRESHOLD_X = 64;
const MAX_SPEED = 14;

const computeEdgeVelocity = (pos: number, start: number, end: number, threshold: number): number => {
  if (pos < start + threshold) {
    const ratio = Math.min(1, Math.max(0, (start + threshold - pos) / threshold));
    return -Math.ceil(ratio * MAX_SPEED);
  }
  if (pos > end - threshold) {
    const ratio = Math.min(1, Math.max(0, (pos - (end - threshold)) / threshold));
    return Math.ceil(ratio * MAX_SPEED);
  }
  return 0;
};

export function useBoardAutoScroll(
  boardEl: Ref<HTMLElement | null>,
  getScrollableColumnEl: (clientX: number, clientY: number) => HTMLElement | null
) {
  let rafId: number | null = null;
  let pointerX = 0;
  let pointerY = 0;
  let onTick: (() => void) | null = null;

  const step = () => {
    let scrolled = false;

    const board = boardEl.value;
    if (board) {
      const rect = board.getBoundingClientRect();
      const vx = computeEdgeVelocity(pointerX, rect.left, rect.right, EDGE_THRESHOLD_X);
      if (vx !== 0) {
        board.scrollLeft += vx;
        scrolled = true;
      }
    }

    const colScroll = getScrollableColumnEl(pointerX, pointerY);
    if (colScroll) {
      const rect = colScroll.getBoundingClientRect();
      const vy = computeEdgeVelocity(pointerY, rect.top, rect.bottom, EDGE_THRESHOLD_Y);
      if (vy !== 0) {
        colScroll.scrollTop += vy;
        scrolled = true;
      }
    }

    if (scrolled && onTick) {
      onTick();
    }

    rafId = requestAnimationFrame(step);
  };

  const start = (x: number, y: number, tickCallback?: () => void) => {
    pointerX = x;
    pointerY = y;
    onTick = tickCallback ?? null;
    if (rafId === null) {
      rafId = requestAnimationFrame(step);
    }
  };

  const updatePointer = (x: number, y: number) => {
    pointerX = x;
    pointerY = y;
  };

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    onTick = null;
  };

  onBeforeUnmount(stop);

  return {
    start,
    updatePointer,
    stop,
  };
}
