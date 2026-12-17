import type { TimelineEntryDto } from '../../api/types'
import {
  computeNetWorkedSeconds,
  computePauseSeconds,
  parseUtcMs,
} from '../../composables/timeDurationHelpers'

export interface TimelineEntryGroup {
  date: string
  dateKey: string
  dateObj: Date
  entries: TimelineEntryDto[]
  totalWorkedSeconds: number
  totalPauseSeconds: number
}

const formatDayLabel = (d: Date, todayStr: string, yesterdayStr: string): string => {
  const ds = d.toDateString()
  if (ds === todayStr) return 'Heute'
  if (ds === yesterdayStr) return 'Gestern'
  return d.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

const toLocalDateKey = (d: Date): string => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const compareEntries = (a: TimelineEntryDto, b: TimelineEntryDto, sortOrder: 'asc' | 'desc'): number => {
  const diff = parseUtcMs(a.start_time) - parseUtcMs(b.start_time)
  if (diff !== 0) return sortOrder === 'asc' ? diff : -diff
  const aEnd = a.end_time ? parseUtcMs(a.end_time) : Date.now()
  const bEnd = b.end_time ? parseUtcMs(b.end_time) : Date.now()
  return sortOrder === 'asc' ? aEnd - bEnd : bEnd - aEnd
}

export const buildTimelineGroups = (
  entries: TimelineEntryDto[],
  nowMs = Date.now(),
  sortOrder: 'asc' | 'desc' = 'desc'
): TimelineEntryGroup[] => {
  const today = new Date(nowMs)
  const yesterday = new Date(nowMs)
  yesterday.setDate(yesterday.getDate() - 1)
  const todayStr = today.toDateString()
  const yesterdayStr = yesterday.toDateString()

  const map = new Map<string, TimelineEntryGroup>()

  for (const entry of entries) {
    const d = new Date(parseUtcMs(entry.start_time))
    const dateKey = toLocalDateKey(d)
    let group = map.get(dateKey)
    if (!group) {
      group = {
        date: formatDayLabel(d, todayStr, yesterdayStr),
        dateKey,
        dateObj: d,
        entries: [],
        totalWorkedSeconds: 0,
        totalPauseSeconds: 0,
      }
      map.set(dateKey, group)
    }

    group.entries.push(entry)
    group.totalWorkedSeconds += computeNetWorkedSeconds(entry, nowMs)
    const clampEnd = entry.end_time ? parseUtcMs(entry.end_time) : nowMs
    group.totalPauseSeconds += computePauseSeconds(
      entry.pauses,
      nowMs,
      clampEnd
    ).unpaidSeconds
  }

  const groups = Array.from(map.values()).sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey)
  )

  for (const group of groups) {
    group.entries.sort((a, b) => compareEntries(a, b, sortOrder))
  }

  return groups
}

export const hasTimelineGapBetween = (
  topEntry: TimelineEntryDto,
  bottomEntry: TimelineEntryDto,
  sortOrder: 'asc' | 'desc'
): boolean => {
  const earlier = sortOrder === 'asc' ? topEntry : bottomEntry
  const later = sortOrder === 'asc' ? bottomEntry : topEntry
  if (!earlier.end_time) return false
  return parseUtcMs(later.start_time) - parseUtcMs(earlier.end_time) >= 60_000
}
