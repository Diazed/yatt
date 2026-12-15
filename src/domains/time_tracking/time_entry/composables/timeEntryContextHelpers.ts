import type { TimelineEntryDto } from '../../api/types'
import { parseUtcMs } from '../../composables/timeDurationHelpers'

export interface AdjacentEntries {
  previous: TimelineEntryDto | null
  next: TimelineEntryDto | null
}

const getEntryEndMs = (entry: TimelineEntryDto, nowMs = Date.now()): number =>
  entry.end_time ? parseUtcMs(entry.end_time) : nowMs

export const findAdjacentEntries = (
  entryId: string,
  startIso: string,
  allEntries: TimelineEntryDto[]
): AdjacentEntries => {
  const targetStartMs = parseUtcMs(startIso)
  let previous: TimelineEntryDto | null = null
  let prevStartMs = -Infinity
  let next: TimelineEntryDto | null = null
  let nextStartMs = Infinity

  for (const entry of allEntries) {
    if (entry.id === entryId) continue
    const entryStartMs = parseUtcMs(entry.start_time)
    if (entryStartMs <= targetStartMs && entryStartMs > prevStartMs) {
      prevStartMs = entryStartMs
      previous = entry
    } else if (entryStartMs > targetStartMs && entryStartMs < nextStartMs) {
      nextStartMs = entryStartMs
      next = entry
    }
  }

  return { previous, next }
}

export const findNeighborsForWindow = (
  startIso: string,
  endIso: string,
  allEntries: TimelineEntryDto[],
  excludeId?: string
): AdjacentEntries => {
  const windowStartMs = parseUtcMs(startIso)
  const windowEndMs = parseUtcMs(endIso)
  let previous: TimelineEntryDto | null = null
  let prevEndMs = -Infinity
  let next: TimelineEntryDto | null = null
  let nextStartMs = Infinity

  for (const entry of allEntries) {
    if (excludeId && entry.id === excludeId) continue
    const eStartMs = parseUtcMs(entry.start_time)
    const eEndMs = getEntryEndMs(entry)

    if (eStartMs < windowStartMs && eEndMs > prevEndMs) {
      prevEndMs = eEndMs
      previous = entry
    }
    if (eEndMs > windowEndMs && eStartMs >= windowStartMs && eStartMs < nextStartMs) {
      nextStartMs = eStartMs
      next = entry
    }
  }

  return { previous, next }
}

export const findOverlappingEntry = (
  startIso: string,
  endIso: string,
  allEntries: TimelineEntryDto[],
  excludeId?: string
): TimelineEntryDto | null => {
  const startMs = parseUtcMs(startIso)
  const endMs = parseUtcMs(endIso)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return null
  }

  for (const entry of allEntries) {
    if (excludeId && entry.id === excludeId) continue
    const eStartMs = parseUtcMs(entry.start_time)
    const eEndMs = getEntryEndMs(entry)
    if (startMs < eEndMs && endMs > eStartMs) {
      return entry
    }
  }

  return null
}

export const computeBoundaryGapSeconds = (
  earlierEndIso: string,
  laterStartIso: string
): number => {
  const endMs = parseUtcMs(earlierEndIso)
  const startMs = parseUtcMs(laterStartIso)
  return Math.round((startMs - endMs) / 1000)
}

export const getEntryDisplayTitle = (entry: TimelineEntryDto): string =>
  entry.todo_title || entry.meeting_name || entry.activity_name
