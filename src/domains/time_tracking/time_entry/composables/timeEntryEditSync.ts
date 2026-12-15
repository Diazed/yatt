import {
  addTimeEntryTag,
  createPause,
  deletePause,
  removeTimeEntryTag,
  updatePause,
  type Pause,
  type TimelineEntryDto,
} from '../../api'
import { parseUtcMs } from '../../composables/timeDurationHelpers'
import { toUtcIsoNoZ } from './timeDragMath'

export const buildNewPause = (entry: TimelineEntryDto): Pause => {
  const startMs = parseUtcMs(entry.start_time)
  const endMs = entry.end_time ? parseUtcMs(entry.end_time) : Date.now()
  const midMs = Math.round((startMs + endMs) / 2 / 60000) * 60000
  return {
    id: `new-pause-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time_entry_id: entry.id,
    start_time: toUtcIsoNoZ(midMs),
    end_time: toUtcIsoNoZ(Math.min(endMs, midMs + 5 * 60000)),
    counts_as_work: false,
  }
}

export const syncPauses = async (
  entryId: string,
  pauses: Pause[],
  deletedIds: string[],
  newIds: Set<string>
) => {
  for (const pid of deletedIds) await deletePause(pid)()
  for (const p of pauses) {
    if (newIds.has(p.id)) {
      await createPause({
        timeEntryId: entryId,
        startTime: p.start_time,
        endTime: p.end_time,
        countsAsWork: Boolean(p.counts_as_work),
      })()
    } else {
      await updatePause(p.id, p.start_time, p.end_time, p.counts_as_work)()
    }
  }
}

export const syncTags = async (
  entryId: string,
  nextTagIds: string[],
  originalTagIds: string[]
) => {
  for (const tid of nextTagIds) {
    if (!originalTagIds.includes(tid)) await addTimeEntryTag(entryId, tid)()
  }
  for (const tid of originalTagIds) {
    if (!nextTagIds.includes(tid)) await removeTimeEntryTag(entryId, tid)()
  }
}
