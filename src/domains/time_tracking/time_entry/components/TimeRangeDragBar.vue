<template>
  <div class="space-y-1.5 select-none">
    <div class="flex items-center justify-between text-[11px] font-medium text-text-muted">
      <span>{{ formatTime(startMs) }} – {{ isRunning ? 'Läuft' : formatTime(endMs) }}</span>
      <span class="font-semibold text-text-main">{{ formatDuration(durationSeconds) }}</span>
    </div>

    <div
      ref="trackRef"
      class="relative h-11 rounded-lg bg-surface-hover/70 border border-border overflow-hidden"
    >
      <!-- Ghost: Previous Entry -->
      <div
        v-if="prevStyle"
        :style="prevStyle"
        class="absolute top-1.5 bottom-1.5 rounded bg-text-muted/15 border border-dashed border-text-muted/40 pointer-events-none"
        :title="previousEntry?.activity_name"
      />

      <!-- Ghost: Next Entry -->
      <div
        v-if="nextStyle"
        :style="nextStyle"
        class="absolute top-1.5 bottom-1.5 rounded bg-text-muted/15 border border-dashed border-text-muted/40 pointer-events-none"
        :title="nextEntry?.activity_name"
      />

      <!-- Editable Block -->
      <div
        :style="blockStyle"
        :class="[
          'absolute top-1 bottom-1 rounded-md flex items-center transition-shadow',
          hasOverlap
            ? 'ring-2 ring-danger border border-danger'
            : 'ring-1 ring-black/10 dark:ring-white/15 shadow-sm',
        ]"
      >
        <!-- Pause stripes -->
        <div
          v-for="stripe in pauseStripes"
          :key="stripe.id"
          :style="{ left: `${stripe.left}%`, width: `${stripe.width}%` }"
          :class="[
            'absolute top-0 bottom-0 pointer-events-none opacity-80',
            stripe.paid ? 'bg-success' : 'bg-warning',
          ]"
        />

        <!-- Start handle -->
        <div
          data-drag-handle="start"
          tabindex="0"
          role="slider"
          aria-label="Startzeit verschieben"
          :aria-valuenow="startMs"
          class="relative z-10 w-2.5 h-full flex items-center justify-center cursor-ew-resize hover:bg-black/20 rounded-l-md focus:outline-none focus:ring-2 focus:ring-white"
          @pointerdown="onPointerDown($event, 'start')"
          @keydown="onKeyDown($event, 'start')"
        >
          <span class="w-0.5 h-4 rounded-full bg-white/80" />
        </div>

        <!-- Center move grip -->
        <div
          data-drag-handle="move"
          tabindex="0"
          role="slider"
          aria-label="Zeitblock verschieben"
          :aria-valuenow="startMs"
          class="relative z-10 flex-1 h-full cursor-grab active:cursor-grabbing focus:outline-none"
          @pointerdown="onPointerDown($event, 'move')"
          @keydown="onKeyDown($event, 'move')"
        />

        <!-- End handle -->
        <div
          v-if="!isRunning"
          data-drag-handle="end"
          tabindex="0"
          role="slider"
          aria-label="Endzeit verschieben"
          :aria-valuenow="endMs"
          class="relative z-10 w-2.5 h-full flex items-center justify-center cursor-ew-resize hover:bg-black/20 rounded-r-md focus:outline-none focus:ring-2 focus:ring-white"
          @pointerdown="onPointerDown($event, 'end')"
          @keydown="onKeyDown($event, 'end')"
        >
          <span class="w-0.5 h-4 rounded-full bg-white/80" />
        </div>
      </div>
    </div>

    <!-- Axis Ticks -->
    <div class="relative h-4 text-[10px] text-text-muted font-mono">
      <span
        v-for="tick in trackWindow.ticks"
        :key="tick.ms"
        :style="{ left: `${tick.percent}%` }"
        class="absolute -translate-x-1/2 whitespace-nowrap"
      >{{ tick.label }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Pause, TimelineEntryDto } from '../../api/types'
import { formatDurationDisplay, parseUtcMs } from '../../composables/timeDurationHelpers'
import {
  computeDraggedRange,
  computeGhostStyle,
  computePauseStripes,
  computeTrackWindow,
  msToPercent,
  type DragMode,
  toUtcIsoNoZ,
} from '../composables/timeDragMath'

const props = withDefaults(defineProps<{
  startTime: string; endTime: string | null; color?: string | null; pauses?: Pause[];
  previousEntry?: TimelineEntryDto | null; nextEntry?: TimelineEntryDto | null;
  hasOverlap?: boolean; isRunning?: boolean;
}>(), { color: '#6366f1', pauses: () => [], previousEntry: null, nextEntry: null, hasOverlap: false, isRunning: false })

const emit = defineEmits<{ 'update:range': [payload: { startTime: string; endTime: string | null; deltaMs: number; mode: DragMode }] }>()

const trackRef = ref<HTMLElement | null>(null)
const dragState = ref<{
  mode: DragMode
  originX: number
  originStartMs: number
  originEndMs: number
} | null>(null)

const startMs = computed(() => parseUtcMs(props.startTime))
const endMs = computed(() =>
  props.endTime ? parseUtcMs(props.endTime) : Date.now()
)
const durationSeconds = computed(() =>
  Math.max(0, Math.floor((endMs.value - startMs.value) / 1000))
)

const trackWindow = computed(() =>
  computeTrackWindow({
    startMs: startMs.value,
    endMs: endMs.value,
    prevEntry: props.previousEntry,
    nextEntry: props.nextEntry,
  })
)

const blockStyle = computed(() => {
  const { windowStartMs, windowEndMs } = trackWindow.value
  const left = msToPercent(startMs.value, windowStartMs, windowEndMs)
  const right = msToPercent(endMs.value, windowStartMs, windowEndMs)
  return {
    left: `${left}%`,
    width: `${Math.max(2, right - left)}%`,
    backgroundColor: props.color || '#6366f1',
  }
})

const prevStyle = computed(() =>
  computeGhostStyle(props.previousEntry, trackWindow.value.windowStartMs, trackWindow.value.windowEndMs)
)
const nextStyle = computed(() =>
  computeGhostStyle(props.nextEntry, trackWindow.value.windowStartMs, trackWindow.value.windowEndMs)
)
const pauseStripes = computed(() =>
  computePauseStripes(props.pauses, startMs.value, endMs.value)
)

const snapTargets = computed(() => {
  const targets: number[] = []
  if (props.previousEntry?.end_time) targets.push(parseUtcMs(props.previousEntry.end_time))
  if (props.nextEntry?.start_time) targets.push(parseUtcMs(props.nextEntry.start_time))
  return targets
})

const emitRange = (mode: DragMode, originStartMs: number, originEndMs: number, deltaMs: number) => {
  const res = computeDraggedRange({
    mode,
    originStartMs,
    originEndMs,
    deltaMs,
    snapTargetsMs: snapTargets.value,
    snapThresholdMs: 2 * 60000,
    minDurationMs: 60000,
  })
  emit('update:range', { startTime: toUtcIsoNoZ(res.startMs), endTime: props.isRunning ? null : toUtcIsoNoZ(res.endMs), deltaMs: res.deltaMs, mode })
}

const onPointerDown = (e: PointerEvent, mode: DragMode) => {
  if (props.isRunning && mode === 'end') return
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)
  dragState.value = { mode, originX: e.clientX, originStartMs: startMs.value, originEndMs: endMs.value }
  const onMove = (ev: PointerEvent) => {
    if (!dragState.value || !trackRef.value) return
    const width = trackRef.value.clientWidth || 1
    const span = trackWindow.value.windowEndMs - trackWindow.value.windowStartMs
    const deltaMs = Math.round(((ev.clientX - dragState.value.originX) / width) * span / 60000) * 60000
    emitRange(dragState.value.mode, dragState.value.originStartMs, dragState.value.originEndMs, deltaMs)
  }
  const onUp = () => { dragState.value = null; target.removeEventListener('pointermove', onMove); target.removeEventListener('pointerup', onUp) }
  target.addEventListener('pointermove', onMove); target.addEventListener('pointerup', onUp)
}

const onKeyDown = (e: KeyboardEvent, mode: DragMode) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  emitRange(mode, startMs.value, endMs.value, (e.shiftKey ? 5 : 1) * 60000 * (e.key === 'ArrowLeft' ? -1 : 1))
}

const formatTime = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
const formatDuration = (secs: number) => formatDurationDisplay(secs, false)
</script>
