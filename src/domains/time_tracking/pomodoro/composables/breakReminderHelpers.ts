import type { TimelineEntryDto } from '../../api'
import {
  computeNetWorkedSeconds,
  computePauseSeconds,
  formatDurationDisplay,
  parseUtcMs,
} from '../../composables/timeDurationHelpers'

const MIN_GAP_BREAK_SECONDS = 5 * 60
const MIN_RESET_BREAK_SECONDS = 3 * 60

export type BreakReminderKind = 'continuous' | 'low_ratio'

export interface ActiveBreakReminder {
  kind: BreakReminderKind
  title: string
  message: string
}

export interface DailyBreakStats {
  totalWorkedSecondsToday: number
  totalBreakSecondsToday: number
  continuousWorkSeconds: number
}

const parsePositiveInt = (raw: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(raw ?? '', 10)
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback
}

const walkEntryContinuousWork = (
  entry: TimelineEntryDto,
  initialStreak: number,
  nowMs: number
): { streak: number; entryEndMs: number } => {
  const entryStartMs = parseUtcMs(entry.start_time)
  const rawEndMs = entry.end_time ? parseUtcMs(entry.end_time) : nowMs
  const entryEndMs = Math.max(entryStartMs, rawEndMs)
  const sortedPauses = [...entry.pauses].sort(
    (a, b) => parseUtcMs(a.start_time) - parseUtcMs(b.start_time)
  )

  let streak = initialStreak
  let cursor = entryStartMs

  for (const pause of sortedPauses) {
    const pStart = Math.max(cursor, Math.min(entryEndMs, parseUtcMs(pause.start_time)))
    const pEndRaw = pause.end_time ? parseUtcMs(pause.end_time) : nowMs
    const pEnd = Math.max(pStart, Math.min(entryEndMs, pEndRaw))

    streak += Math.floor((pStart - cursor) / 1000)
    if (Math.floor((pEnd - pStart) / 1000) >= MIN_RESET_BREAK_SECONDS) {
      streak = 0
    }
    cursor = pEnd
  }

  streak += Math.floor((entryEndMs - cursor) / 1000)
  return { streak, entryEndMs }
}

const applyEntryGap = (
  prevEndMs: number | null,
  entryStartMs: number
): { gapBreakSecs: number; resetStreak: boolean } => {
  if (prevEndMs === null) return { gapBreakSecs: 0, resetStreak: false }
  const gapSecs = Math.floor((entryStartMs - prevEndMs) / 1000)
  return {
    gapBreakSecs: gapSecs >= MIN_GAP_BREAK_SECONDS ? gapSecs : 0,
    resetStreak: gapSecs >= MIN_RESET_BREAK_SECONDS,
  }
}

export const computeDailyBreakStats = (
  entries: TimelineEntryDto[],
  nowMs = Date.now()
): DailyBreakStats => {
  if (entries.length === 0) {
    return { totalWorkedSecondsToday: 0, totalBreakSecondsToday: 0, continuousWorkSeconds: 0 }
  }

  const sorted = [...entries].sort((a, b) => parseUtcMs(a.start_time) - parseUtcMs(b.start_time))
  let totalWorkedSecondsToday = 0
  let totalBreakSecondsToday = 0
  let streak = 0
  let prevEndMs: number | null = null

  for (const entry of sorted) {
    totalWorkedSecondsToday += computeNetWorkedSeconds(entry, nowMs)
    totalBreakSecondsToday += computePauseSeconds(entry.pauses, nowMs).totalSeconds

    const gap = applyEntryGap(prevEndMs, parseUtcMs(entry.start_time))
    totalBreakSecondsToday += gap.gapBreakSecs
    if (gap.resetStreak) streak = 0

    const walked = walkEntryContinuousWork(entry, streak, nowMs)
    streak = walked.streak
    prevEndMs = prevEndMs === null ? walked.entryEndMs : Math.max(prevEndMs, walked.entryEndMs)
  }

  const last = sorted[sorted.length - 1]
  if (last?.end_time && prevEndMs !== null && Math.floor((nowMs - prevEndMs) / 1000) >= MIN_RESET_BREAK_SECONDS) {
    streak = 0
  }

  return { totalWorkedSecondsToday, totalBreakSecondsToday, continuousWorkSeconds: streak }
}

const shouldWarnLowBreakRatio = (workedSecs: number, breakSecs: number): boolean =>
  (workedSecs >= 6 * 3600 && breakSecs < 30 * 60) ||
  (workedSecs >= 4 * 3600 && breakSecs < 15 * 60)

export const getLocalDateKey = (nowMs = Date.now()): string => {
  const d = new Date(nowMs)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const evaluateBreakReminders = (
  stats: DailyBreakStats,
  settings: Record<string, string>,
  snoozedUntil: Record<BreakReminderKind, number>,
  dismissedDate: Record<BreakReminderKind, string | null>
): ActiveBreakReminder[] => {
  const nowMs = Date.now()
  const todayKey = getLocalDateKey(nowMs)
  const list: ActiveBreakReminder[] = []
  const isSuppressed = (kind: BreakReminderKind) =>
    snoozedUntil[kind] > nowMs || dismissedDate[kind] === todayKey

  const maxMinutes = parsePositiveInt(settings.break_max_continuous_minutes, 90)
  if (
    settings.break_reminders_enabled !== 'false' &&
    !isSuppressed('continuous') &&
    stats.continuousWorkSeconds >= maxMinutes * 60
  ) {
    const mins = Math.floor(stats.continuousWorkSeconds / 60)
    list.push({
      kind: 'continuous',
      title: 'Zeit für eine kurze Ruhephase',
      message: `Du arbeitest seit ${mins} Min am Stück. Du musst nicht durcharbeiten — regelmäßige Pausen halten Fokus und Energie stabil.`,
    })
  }

  if (
    settings.break_low_ratio_warnings_enabled !== 'false' &&
    !isSuppressed('low_ratio') &&
    shouldWarnLowBreakRatio(stats.totalWorkedSecondsToday, stats.totalBreakSecondsToday)
  ) {
    const workedText = formatDurationDisplay(stats.totalWorkedSecondsToday, false)
    const breakMins = Math.floor(stats.totalBreakSecondsToday / 60)
    list.push({
      kind: 'low_ratio',
      title: 'Heute noch wenig Pause gemacht',
      message: `Bei ${workedText} Arbeitszeit hattest du bisher nur ${breakMins} Min Pause — gönn dir bewusst eine Erholungspause.`,
    })
  }

  return list
}
