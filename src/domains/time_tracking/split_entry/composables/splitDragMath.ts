import moment from 'moment'
import type { TimelineEntryDto } from '../../api'
import type { UISegment } from './useSplitEntry'

const TIME_FORMAT = 'HH:mm:ss'
const MINUTE_MS = 60_000

interface TimelineTick {
  ms: number
  label: string
  leftPercent: number
}

export interface TimelineBounds {
  windowStartMs: number
  windowEndMs: number
  ticks: TimelineTick[]
}

export interface ResolveTimelineBoundsParams {
  segments: UISegment[]
  originalDate: string
  origSpansMidnight: boolean
  prevEntry: TimelineEntryDto | null
  nextEntry: TimelineEntryDto | null
}

const toSegmentMs = (
  dateStr: string,
  timeStr: string,
  dayOffset = 0
): number => moment(`${dateStr}T${timeStr}`).add(dayOffset, 'days').valueOf()

export const computeSegmentTimestamps = (
  segments: UISegment[],
  originalDate: string,
  origSpansMidnight: boolean
): Array<{ startMs: number; endMs: number }> => {
  let dayOffset = 0
  let prevEndMs = -Infinity

  return segments.map((seg, idx) => {
    let startMs = toSegmentMs(originalDate, seg.start, dayOffset)
    if (idx > 0 && startMs < prevEndMs && origSpansMidnight) {
      dayOffset += 1
      startMs = toSegmentMs(originalDate, seg.start, dayOffset)
    }
    let endMs = toSegmentMs(originalDate, seg.end, dayOffset)
    if (endMs < startMs) {
      dayOffset += 1
      endMs = toSegmentMs(originalDate, seg.end, dayOffset)
    }
    prevEndMs = endMs
    return { startMs, endMs }
  })
}

const buildTicks = (windowStartMs: number, windowEndMs: number): TimelineTick[] => {
  const spanMs = Math.max(MINUTE_MS, windowEndMs - windowStartMs)
  const stepMinutes = spanMs > 4 * 3_600_000 ? 60 : 30
  const stepMs = stepMinutes * MINUTE_MS
  const firstTickMs = Math.ceil(windowStartMs / stepMs) * stepMs
  const ticks: TimelineTick[] = []

  for (let ms = firstTickMs; ms <= windowEndMs; ms += stepMs) {
    const leftPercent = ((ms - windowStartMs) / spanMs) * 100
    ticks.push({
      ms,
      label: moment(ms).format('HH:mm'),
      leftPercent,
    })
  }
  return ticks
}

export const resolveTimelineBounds = (
  params: ResolveTimelineBoundsParams
): TimelineBounds => {
  const { segments, originalDate, origSpansMidnight, prevEntry, nextEntry } = params
  const times = computeSegmentTimestamps(segments, originalDate, origSpansMidnight)
  const allPoints: number[] = []

  for (const t of times) {
    allPoints.push(t.startMs, t.endMs)
  }
  if (prevEntry?.end_time) {
    allPoints.push(moment(`${prevEntry.end_time}Z`).valueOf())
  }
  if (nextEntry?.start_time) {
    allPoints.push(moment(`${nextEntry.start_time}Z`).valueOf())
  }

  const minMs = allPoints.length > 0 ? Math.min(...allPoints) : moment().valueOf()
  const maxMs = allPoints.length > 0 ? Math.max(...allPoints) : minMs + 3_600_000
  const padMs = 10 * MINUTE_MS
  const windowStartMs = minMs - padMs
  const windowEndMs = Math.max(windowStartMs + 15 * MINUTE_MS, maxMs + padMs)

  return {
    windowStartMs,
    windowEndMs,
    ticks: buildTicks(windowStartMs, windowEndMs),
  }
}

export const computeDividerTime = (
  originMs: number,
  deltaMs: number,
  minMs: number,
  maxMs: number
): string => {
  const rawMs = originMs + deltaMs
  const snappedMs = Math.round(rawMs / MINUTE_MS) * MINUTE_MS
  const clampedMs = Math.min(maxMs, Math.max(minMs, snappedMs))
  return moment(clampedMs).format(TIME_FORMAT)
}

export interface ShiftSegmentParams {
  segStartMs: number
  segEndMs: number
  deltaMs: number
  snapTargetsMs: number[]
  snapThresholdMs?: number
}

export const computeShiftedSegment = (
  params: ShiftSegmentParams
): { start: string; end: string; deltaSeconds: number } => {
  const { segStartMs, segEndMs, deltaMs, snapTargetsMs } = params
  const threshold = params.snapThresholdMs ?? 5 * MINUTE_MS
  const durationMs = Math.max(0, segEndMs - segStartMs)

  let newStartMs = Math.round((segStartMs + deltaMs) / MINUTE_MS) * MINUTE_MS
  let newEndMs = newStartMs + durationMs

  for (const target of snapTargetsMs) {
    if (Math.abs(newStartMs - target) <= threshold) {
      newStartMs = target
      newEndMs = newStartMs + durationMs
      break
    }
    if (Math.abs(newEndMs - target) <= threshold) {
      newEndMs = target
      newStartMs = newEndMs - durationMs
      break
    }
  }

  return {
    start: moment(newStartMs).format(TIME_FORMAT),
    end: moment(newEndMs).format(TIME_FORMAT),
    deltaSeconds: Math.round((newStartMs - segStartMs) / 1000),
  }
}
