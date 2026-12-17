import { onUnmounted, ref, type ComputedRef, type Ref } from 'vue'
import { computeDraggedRange, toUtcIsoNoZ, type DragMode } from './timeDragMath'

interface PanWindow { windowStartMs: number; windowEndMs: number }
interface RangePayload { startTime: string; endTime: string | null; deltaMs: number; mode: DragMode }

interface UseTimeRangeDragOptions {
  trackRef: Ref<HTMLElement | null>
  startMs: ComputedRef<number>
  endMs: ComputedRef<number>
  isRunning: ComputedRef<boolean>
  baseWindow: ComputedRef<PanWindow>
  snapTargets: ComputedRef<number[]>
  onEmitRange: (payload: RangePayload) => void
}

const EDGE_ZONE_RATIO = 0.12
const PAN_SPAN_PER_SEC = 0.45

const computeEdgePanSpeed = (relX: number, spanMs: number): number => {
  if (relX < EDGE_ZONE_RATIO) {
    return -spanMs * PAN_SPAN_PER_SEC * Math.min(1, (EDGE_ZONE_RATIO - relX) / EDGE_ZONE_RATIO)
  }
  if (relX > 1 - EDGE_ZONE_RATIO) {
    return spanMs * PAN_SPAN_PER_SEC * Math.min(1, (relX - (1 - EDGE_ZONE_RATIO)) / EDGE_ZONE_RATIO)
  }
  return 0
}

const computeQuantizedDelta = (
  trackEl: HTMLElement,
  pan: PanWindow,
  dxPx: number,
  totalPanShiftMs: number
): number => {
  const width = trackEl.clientWidth || 1
  const span = pan.windowEndMs - pan.windowStartMs
  return Math.round(((dxPx / width) * span + totalPanShiftMs) / 60000) * 60000
}

const computeFramePanShift = (trackEl: HTMLElement, pan: PanWindow, clientX: number, dtSec: number): number => {
  const rect = trackEl.getBoundingClientRect()
  const relX = (clientX - rect.left) / (rect.width || 1)
  return computeEdgePanSpeed(relX, pan.windowEndMs - pan.windowStartMs) * dtSec
}

interface SessionSetup {
  e: PointerEvent
  target: HTMLElement
  mode: DragMode
  options: UseTimeRangeDragOptions
  panWindow: Ref<PanWindow | null>
  emitRange: (mode: DragMode, originStartMs: number, originEndMs: number, deltaMs: number) => void
  onEnd: () => void
}

const startDragSession = (setup: SessionSetup): (() => void) => {
  const { e, target, mode, options, panWindow, emitRange, onEnd } = setup
  const state = {
    originX: e.clientX,
    lastClientX: e.clientX,
    originStartMs: options.startMs.value,
    originEndMs: options.endMs.value,
    totalPanShiftMs: 0,
    lastFrameMs: performance.now(),
    lastDeltaMs: Number.NaN,
    rafId: 0,
  }

  const syncDelta = () => {
    const trackEl = options.trackRef.value
    const activePan = panWindow.value
    if (!trackEl || !activePan) return
    const deltaMs = computeQuantizedDelta(trackEl, activePan, state.lastClientX - state.originX, state.totalPanShiftMs)
    if (deltaMs === state.lastDeltaMs) return
    state.lastDeltaMs = deltaMs
    emitRange(mode, state.originStartMs, state.originEndMs, deltaMs)
  }

  const stepFrame = (now: number) => {
    const dtSec = Math.min(0.1, Math.max(0, (now - state.lastFrameMs) / 1000))
    state.lastFrameMs = now
    const trackEl = options.trackRef.value
    const activePan = panWindow.value
    if (trackEl && activePan) {
      const shiftMs = computeFramePanShift(trackEl, activePan, state.lastClientX, dtSec)
      if (shiftMs !== 0) {
        panWindow.value = { windowStartMs: activePan.windowStartMs + shiftMs, windowEndMs: activePan.windowEndMs + shiftMs }
        state.totalPanShiftMs += shiftMs
        syncDelta()
      }
    }
    state.rafId = requestAnimationFrame(stepFrame)
  }

  const onMove = (ev: PointerEvent) => { state.lastClientX = ev.clientX; syncDelta() }
  const cleanup = () => {
    cancelAnimationFrame(state.rafId)
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', cleanup)
    target.removeEventListener('pointercancel', cleanup)
    if (target.hasPointerCapture?.(e.pointerId)) target.releasePointerCapture(e.pointerId)
    onEnd()
  }

  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', cleanup)
  target.addEventListener('pointercancel', cleanup)
  state.rafId = requestAnimationFrame(stepFrame)
  return cleanup
}

export const useTimeRangeDrag = (options: UseTimeRangeDragOptions) => {
  const isDragging = ref(false)
  const dragMode = ref<DragMode | null>(null)
  const panWindow = ref<PanWindow | null>(null)
  let stopActiveDrag: (() => void) | null = null

  const emitRange = (mode: DragMode, originStartMs: number, originEndMs: number, deltaMs: number) => {
    const res = computeDraggedRange({
      mode,
      originStartMs,
      originEndMs,
      deltaMs,
      snapTargetsMs: options.snapTargets.value,
      snapThresholdMs: 2 * 60000,
      minDurationMs: 60000,
    })
    options.onEmitRange({
      startTime: toUtcIsoNoZ(res.startMs),
      endTime: options.isRunning.value ? null : toUtcIsoNoZ(res.endMs),
      deltaMs: res.deltaMs,
      mode,
    })
  }

  const onPointerDown = (e: PointerEvent, mode: DragMode) => {
    if (options.isRunning.value && mode === 'end') return
    const target = e.currentTarget as HTMLElement | null
    if (!target) return
    stopActiveDrag?.()
    target.setPointerCapture(e.pointerId)
    const bw = options.baseWindow.value
    panWindow.value = { windowStartMs: bw.windowStartMs, windowEndMs: bw.windowEndMs }
    isDragging.value = true
    dragMode.value = mode
    stopActiveDrag = startDragSession({
      e,
      target,
      mode,
      options,
      panWindow,
      emitRange,
      onEnd: () => {
        isDragging.value = false
        dragMode.value = null
        panWindow.value = null
        stopActiveDrag = null
      },
    })
  }

  onUnmounted(() => stopActiveDrag?.())
  return { isDragging, dragMode, panWindow, onPointerDown, emitRange }
}
