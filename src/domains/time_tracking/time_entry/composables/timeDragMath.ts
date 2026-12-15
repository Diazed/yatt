import type { Pause, TimelineEntryDto } from '../../api/types'
import { parseUtcMs } from '../../composables/timeDurationHelpers'

interface TrackTick {
  ms: number
  label: string
  percent: number
}

export interface TrackWindow {
  windowStartMs: number
  windowEndMs: number
  ticks: TrackTick[]
}

export type DragMode = 'start' | 'end' | 'move'

export const msToPercent = (ms: number, windowStartMs: number, windowEndMs: number): number => {
  const span = windowEndMs - windowStartMs
  return span <= 0 ? 0 : Math.max(0, Math.min(100, ((ms - windowStartMs) / span) * 100))
}

const formatTickLabel = (ms: number): string =>
  new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

const chooseTickStepMs = (spanMs: number): number => {
  const mins = spanMs / 60000
  if (mins <= 90) return 15 * 60000
  if (mins <= 240) return 30 * 60000
  if (mins <= 480) return 60 * 60000
  return 120 * 60000
}

export const computeTrackWindow = (params: {
  startMs: number
  endMs: number
  prevEntry: TimelineEntryDto | null
  nextEntry: TimelineEntryDto | null
}): TrackWindow => {
  const padMs = 15 * 60000
  let minMs = params.startMs - padMs
  let maxMs = params.endMs + padMs

  if (params.prevEntry) {
    const prevEnd = params.prevEntry.end_time
      ? parseUtcMs(params.prevEntry.end_time)
      : parseUtcMs(params.prevEntry.start_time)
    const prevStart = parseUtcMs(params.prevEntry.start_time)
    minMs = Math.min(minMs, Math.max(prevStart, prevEnd - 30 * 60000) - 5 * 60000)
  }

  if (params.nextEntry) {
    const nextStart = parseUtcMs(params.nextEntry.start_time)
    const nextEnd = params.nextEntry.end_time
      ? parseUtcMs(params.nextEntry.end_time)
      : nextStart + 30 * 60000
    maxMs = Math.max(maxMs, Math.min(nextEnd, nextStart + 30 * 60000) + 5 * 60000)
  }

  const windowStartMs = Math.floor(minMs / 60000) * 60000
  const windowEndMs = Math.max(windowStartMs + 30 * 60000, Math.ceil(maxMs / 60000) * 60000)
  const stepMs = chooseTickStepMs(windowEndMs - windowStartMs)
  const firstTick = Math.ceil(windowStartMs / stepMs) * stepMs

  const ticks: TrackTick[] = []
  for (let ms = firstTick; ms <= windowEndMs; ms += stepMs) {
    ticks.push({
      ms,
      label: formatTickLabel(ms),
      percent: msToPercent(ms, windowStartMs, windowEndMs),
    })
  }

  return { windowStartMs, windowEndMs, ticks }
}

const findNearestSnap = (
  valueMs: number,
  targetsMs: number[],
  thresholdMs: number
): number => {
  let best = valueMs
  let bestDist = thresholdMs + 1
  for (const target of targetsMs) {
    const dist = Math.abs(target - valueMs)
    if (dist <= thresholdMs && dist < bestDist) {
      bestDist = dist
      best = target
    }
  }
  return best
}

export const computeDraggedRange = (params: {
  mode: DragMode
  originStartMs: number
  originEndMs: number
  deltaMs: number
  snapTargetsMs: number[]
  snapThresholdMs: number
  minDurationMs: number
}): { startMs: number; endMs: number; deltaMs: number } => {
  const { mode, originStartMs, originEndMs, deltaMs, snapTargetsMs, snapThresholdMs, minDurationMs } = params

  if (mode === 'start') {
    const rawStart = originStartMs + deltaMs
    const snapped = findNearestSnap(rawStart, snapTargetsMs, snapThresholdMs)
    const startMs = Math.min(snapped, originEndMs - minDurationMs)
    return { startMs, endMs: originEndMs, deltaMs: startMs - originStartMs }
  }

  if (mode === 'end') {
    const rawEnd = originEndMs + deltaMs
    const snapped = findNearestSnap(rawEnd, snapTargetsMs, snapThresholdMs)
    const endMs = Math.max(snapped, originStartMs + minDurationMs)
    return { startMs: originStartMs, endMs, deltaMs: endMs - originEndMs }
  }

  const duration = originEndMs - originStartMs
  const rawStart = originStartMs + deltaMs
  const rawEnd = originEndMs + deltaMs
  const snappedStart = findNearestSnap(rawStart, snapTargetsMs, snapThresholdMs)
  const snappedEnd = findNearestSnap(rawEnd, snapTargetsMs, snapThresholdMs)
  const startDiff = Math.abs(snappedStart - rawStart)
  const endDiff = Math.abs(snappedEnd - rawEnd)

  let finalDelta = deltaMs
  if (startDiff <= endDiff && snappedStart !== rawStart) {
    finalDelta = snappedStart - originStartMs
  } else if (snappedEnd !== rawEnd) {
    finalDelta = snappedEnd - originEndMs
  }

  const startMs = originStartMs + finalDelta
  return { startMs, endMs: startMs + duration, deltaMs: finalDelta }
}

export const toUtcIsoNoZ = (ms: number): string => new Date(ms).toISOString().slice(0, 19)

export const shiftPausesByDelta = (pauses: Pause[], deltaMs: number): Pause[] => {
  if (deltaMs === 0) return pauses
  return pauses.map((p) => ({
    ...p,
    start_time: toUtcIsoNoZ(parseUtcMs(p.start_time) + deltaMs),
    end_time: p.end_time ? toUtcIsoNoZ(parseUtcMs(p.end_time) + deltaMs) : null,
  }))
}

export const computeGhostStyle = (entry: TimelineEntryDto | null, windowStartMs: number, windowEndMs: number) => {
  if (!entry) return null
  const s = msToPercent(parseUtcMs(entry.start_time), windowStartMs, windowEndMs)
  const e = msToPercent(entry.end_time ? parseUtcMs(entry.end_time) : Date.now(), windowStartMs, windowEndMs)
  return e > s ? { left: `${s}%`, width: `${Math.max(1, e - s)}%` } : null
}

export const computePauseStripes = (pauses: Pause[], startMs: number, endMs: number) => {
  const span = endMs - startMs
  if (span <= 0) return []
  return pauses
    .map((p) => {
      const ps = Math.max(startMs, parseUtcMs(p.start_time))
      const pe = Math.min(endMs, p.end_time ? parseUtcMs(p.end_time) : endMs)
      return pe <= ps ? null : { id: p.id, left: ((ps - startMs) / span) * 100, width: ((pe - ps) / span) * 100, paid: Boolean(p.counts_as_work) }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
}
