<template>
  <div class="rounded-xl border border-border/80 bg-surface-variant/30 p-3 space-y-2 select-none">
    <div class="flex items-center justify-between text-[11px] font-medium text-text-muted">
      <span>Zeitachse</span>
      <span class="font-mono tabular-nums">
        {{ formatMs(bounds.windowStartMs) }} – {{ formatMs(bounds.windowEndMs) }}
      </span>
    </div>

    <div
      ref="trackRef"
      class="relative h-11 rounded-lg bg-surface border border-border/70 overflow-hidden"
    >
      <div
        v-if="prevRect"
        class="absolute top-1.5 bottom-1.5 rounded bg-surface-variant/60 border border-border/60 pointer-events-none flex items-center px-1.5 overflow-hidden"
        :style="prevRect"
      >
        <span class="text-[10px] text-text-muted truncate">{{ previousEntry?.activity_name }}</span>
      </div>
      <div
        v-if="nextRect"
        class="absolute top-1.5 bottom-1.5 rounded bg-surface-variant/60 border border-border/60 pointer-events-none flex items-center px-1.5 overflow-hidden"
        :style="nextRect"
      >
        <span class="text-[10px] text-text-muted truncate">{{ nextEntry?.activity_name }}</span>
      </div>

      <!-- Segments -->
      <div
        v-for="(seg, idx) in segments"
        :key="seg.id"
        :data-split-segment="idx"
        tabindex="0"
        aria-label="Abschnitt verschieben"
        class="absolute top-1 bottom-1 rounded-md border cursor-grab active:cursor-grabbing flex items-center justify-center overflow-hidden transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/50"
        :class="segmentColorClass(idx)"
        :style="segmentRect(idx)"
        @pointerdown="startSegmentDrag($event, idx)"
      >
        <span
          data-split-edge="start"
          class="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-white/30"
          @pointerdown.stop="startEdgeDrag($event, idx, 'start')"
        />
        <span class="text-[11px] font-semibold truncate px-2 pointer-events-none">
          #{{ idx + 1 }}
        </span>
        <span
          data-split-edge="end"
          class="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-white/30"
          @pointerdown.stop="startEdgeDrag($event, idx, 'end')"
        />
      </div>

      <!-- Dividers between adjacent segments -->
      <div
        v-for="idx in dividerIndices"
        :key="`div-${idx}`"
        :data-split-divider="idx"
        tabindex="0"
        role="separator"
        aria-label="Trennlinie verschieben"
        class="absolute top-0 bottom-0 w-2 -ml-1 z-10 cursor-col-resize flex items-center justify-center group focus:outline-none"
        :style="{ left: `${dividerLeftPercent(idx)}%` }"
        @pointerdown.stop="startDividerDrag($event, idx)"
        @keydown="onDividerKeydown($event, idx)"
      >
        <div class="w-0.5 h-full bg-primary/80 group-hover:bg-primary group-focus:bg-primary" />
      </div>
    </div>

    <div class="relative h-4 text-[10px] font-mono tabular-nums text-text-muted">
      <span
        v-for="tick in bounds.ticks"
        :key="tick.ms"
        class="absolute -translate-x-1/2"
        :style="{ left: `${tick.leftPercent}%` }"
      >{{ tick.label }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import moment from 'moment'
import type { TimelineEntryDto } from '../../api'
import type { UISegment } from '../composables/useSplitEntry'
import { computeDividerTime, computeSegmentTimestamps, computeShiftedSegment, resolveTimelineBounds } from '../composables/splitDragMath'

const props = defineProps<{
  segments: UISegment[]; originalDate: string; origSpansMidnight: boolean
  previousEntry: TimelineEntryDto | null; nextEntry: TimelineEntryDto | null
}>()

const emit = defineEmits<{
  'move-divider': [idx: number, newTimeStr: string]
  'shift-segment': [idx: number, newStart: string, newEnd: string, deltaSeconds: number]
  'update-edge': [idx: number, edge: 'start' | 'end', newTimeStr: string]
}>()

const trackRef = ref<HTMLElement | null>(null)
const SEGMENT_COLORS = [
  'bg-primary/20 border-primary/50 text-primary',
  'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300',
  'bg-amber-500/20 border-amber-500/50 text-amber-700 dark:text-amber-300',
  'bg-violet-500/20 border-violet-500/50 text-violet-700 dark:text-violet-300',
]

const segmentColorClass = (idx: number) => SEGMENT_COLORS[idx % SEGMENT_COLORS.length]
const formatMs = (ms: number) => moment(ms).format('HH:mm')

const bounds = computed(() =>
  resolveTimelineBounds({
    segments: props.segments,
    originalDate: props.originalDate,
    origSpansMidnight: props.origSpansMidnight,
    prevEntry: props.previousEntry,
    nextEntry: props.nextEntry,
  })
)

const segTimes = computed(() =>
  computeSegmentTimestamps(props.segments, props.originalDate, props.origSpansMidnight)
)

const spanMs = computed(() => Math.max(60_000, bounds.value.windowEndMs - bounds.value.windowStartMs))

const toRect = (startMs: number, endMs: number) => {
  const left = ((startMs - bounds.value.windowStartMs) / spanMs.value) * 100
  const width = Math.max(0.5, ((endMs - startMs) / spanMs.value) * 100)
  return { left: `${left}%`, width: `${width}%` }
}

const prevRect = computed(() =>
  props.previousEntry?.end_time
    ? toRect(moment(`${props.previousEntry.start_time}Z`).valueOf(), moment(`${props.previousEntry.end_time}Z`).valueOf())
    : null
)
const nextRect = computed(() =>
  props.nextEntry?.end_time
    ? toRect(moment(`${props.nextEntry.start_time}Z`).valueOf(), moment(`${props.nextEntry.end_time}Z`).valueOf())
    : null
)

const segmentRect = (idx: number) => {
  const t = segTimes.value[idx]
  return t ? toRect(t.startMs, t.endMs) : { left: '0%', width: '0%' }
}

const dividerIndices = computed(() => props.segments.slice(0, -1).map((_, idx) => idx))
const dividerLeftPercent = (idx: number) => {
  const t = segTimes.value[idx]
  return t ? ((t.endMs - bounds.value.windowStartMs) / spanMs.value) * 100 : 0
}

const attachDrag = (onMove: (deltaMs: number) => void, startX: number) => {
  const trackWidth = trackRef.value?.clientWidth || 1
  const handleMove = (ev: PointerEvent) => {
    const deltaMs = ((ev.clientX - startX) / trackWidth) * spanMs.value
    onMove(deltaMs)
  }
  const handleUp = () => {
    window.removeEventListener('pointermove', handleMove)
    window.removeEventListener('pointerup', handleUp)
  }
  window.addEventListener('pointermove', handleMove)
  window.addEventListener('pointerup', handleUp)
}

const startDividerDrag = (e: PointerEvent, idx: number) => {
  const left = segTimes.value[idx]
  const right = segTimes.value[idx + 1]
  if (!left || !right) return
  const originMs = left.endMs
  attachDrag((deltaMs) => {
    const nextTime = computeDividerTime(originMs, deltaMs, left.startMs + 60_000, right.endMs - 60_000)
    emit('move-divider', idx, nextTime)
  }, e.clientX)
}

const startSegmentDrag = (e: PointerEvent, idx: number) => {
  const t = segTimes.value[idx]
  if (!t) return
  const targets: number[] = []
  if (props.previousEntry?.end_time) targets.push(moment(`${props.previousEntry.end_time}Z`).valueOf())
  if (props.nextEntry?.start_time) targets.push(moment(`${props.nextEntry.start_time}Z`).valueOf())
  attachDrag((deltaMs) => {
    const shifted = computeShiftedSegment({
      segStartMs: t.startMs,
      segEndMs: t.endMs,
      deltaMs,
      snapTargetsMs: targets,
    })
    emit('shift-segment', idx, shifted.start, shifted.end, shifted.deltaSeconds)
  }, e.clientX)
}

const startEdgeDrag = (e: PointerEvent, idx: number, edge: 'start' | 'end') => {
  const t = segTimes.value[idx]
  if (!t) return
  const originMs = edge === 'start' ? t.startMs : t.endMs
  const minMs = edge === 'start' ? bounds.value.windowStartMs : t.startMs + 60_000
  const maxMs = edge === 'start' ? t.endMs - 60_000 : bounds.value.windowEndMs
  attachDrag((deltaMs) => {
    emit('update-edge', idx, edge, computeDividerTime(originMs, deltaMs, minMs, maxMs))
  }, e.clientX)
}

const onDividerKeydown = (e: KeyboardEvent, idx: number) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  const left = segTimes.value[idx]
  const right = segTimes.value[idx + 1]
  if (!left || !right) return
  const stepMs = (e.shiftKey ? 5 : 1) * 60_000 * (e.key === 'ArrowLeft' ? -1 : 1)
  emit('move-divider', idx, computeDividerTime(left.endMs, stepMs, left.startMs + 60_000, right.endMs - 60_000))
}
</script>
