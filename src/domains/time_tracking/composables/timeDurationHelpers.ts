import type { Pause } from '../api/types'

export interface PauseBreakdown {
  totalSeconds: number
  unpaidSeconds: number
  paidSeconds: number
}

export const parseUtcMs = (iso: string): number => {
  const normalized = iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`
  return new Date(normalized).getTime()
}

const sumMergedIntervalSeconds = (intervals: Array<[number, number]>): number => {
  if (intervals.length === 0) return 0
  const sorted = [...intervals].sort((a, b) => a[0] - b[0])
  let totalMs = 0
  let [curStart, curEnd] = sorted[0]
  for (let i = 1; i < sorted.length; i += 1) {
    const [start, end] = sorted[i]
    if (start <= curEnd) {
      curEnd = Math.max(curEnd, end)
    } else {
      totalMs += curEnd - curStart
      curStart = start
      curEnd = end
    }
  }
  totalMs += curEnd - curStart
  return Math.max(0, Math.floor(totalMs / 1000))
}

export const computePauseSeconds = (
  pauses: Pause[] | undefined,
  nowMs = Date.now(),
  clampEndMs?: number
): PauseBreakdown => {
  if (!pauses || pauses.length === 0) {
    return { totalSeconds: 0, unpaidSeconds: 0, paidSeconds: 0 }
  }

  const limitMs = clampEndMs ?? nowMs
  const allIntervals: Array<[number, number]> = []
  const unpaidIntervals: Array<[number, number]> = []

  for (const pause of pauses) {
    const startMs = parseUtcMs(pause.start_time)
    const rawEndMs = pause.end_time ? parseUtcMs(pause.end_time) : nowMs
    const endMs = Math.min(rawEndMs, limitMs)
    if (endMs <= startMs) continue
    allIntervals.push([startMs, endMs])
    if (!pause.counts_as_work) {
      unpaidIntervals.push([startMs, endMs])
    }
  }

  const totalSeconds = sumMergedIntervalSeconds(allIntervals)
  const unpaidSeconds = sumMergedIntervalSeconds(unpaidIntervals)
  const paidSeconds = Math.max(0, totalSeconds - unpaidSeconds)
  return { totalSeconds, unpaidSeconds, paidSeconds }
}

export const computeNetWorkedSeconds = (
  entry: { start_time: string; end_time: string | null; pauses?: Pause[] },
  nowMs = Date.now()
): number => {
  const startMs = parseUtcMs(entry.start_time)
  const endMs = entry.end_time ? parseUtcMs(entry.end_time) : nowMs
  const grossSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000))
  const { unpaidSeconds } = computePauseSeconds(entry.pauses, nowMs, endMs)
  return Math.max(0, grossSeconds - unpaidSeconds)
}

export const formatClockSeconds = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds))
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const s = safe % 60
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
}

export const formatDurationDisplay = (
  seconds: number,
  showSeconds: boolean
): string => {
  const safe = Math.max(0, Math.floor(seconds))
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const s = safe % 60

  if (showSeconds) {
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
    if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`
    return `${s}s`
  }

  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m`
  if (s > 0) return `${s}s`
  return '0m'
}

export const formatSignedDurationDisplay = (
  seconds: number,
  showSeconds: boolean
): string => {
  const safe = Math.round(seconds)
  const abs = Math.abs(safe)
  const zeroCheck = showSeconds ? abs === 0 : abs < 60 && abs === 0
  if (zeroCheck) return showSeconds ? '± 0s' : '± 0m'
  const prefix = safe > 0 ? '+ ' : '- '
  return `${prefix}${formatDurationDisplay(abs, showSeconds)}`
}
