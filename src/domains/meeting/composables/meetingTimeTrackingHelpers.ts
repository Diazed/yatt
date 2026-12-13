import * as E from 'fp-ts/Either'
import {
  getActiveTimelineEntry,
  updateTimeEntry,
  startTimeEntry,
  updatePause,
  deletePause,
  addTimeEntryTag,
  type Pause,
} from '../../time_tracking/api'

export interface PreviousActivity {
  activityId: string | null
  todoId: string | null
  label: string | null
}

export const toLocalIsoSeconds = (date: Date): string =>
  date.toISOString().slice(0, 19)

const toUtcMs = (iso: string): number =>
  new Date(iso.endsWith('Z') ? iso : `${iso}Z`).getTime()

const closeOpenPauseAtCutoff = async (
  pauses: Pause[],
  cutoff: Date
): Promise<void> => {
  const openPause = pauses.find((p) => p.end_time === null)
  if (!openPause) return
  if (toUtcMs(openPause.start_time) >= cutoff.getTime()) {
    await deletePause(openPause.id)()
  } else {
    await updatePause(
      openPause.id,
      openPause.start_time,
      toLocalIsoSeconds(cutoff),
      openPause.counts_as_work
    )()
  }
}

export const captureAndCloseActiveEntry = async (
  cutoff?: Date
): Promise<PreviousActivity> => {
  const activeRes = await getActiveTimelineEntry()()
  if (E.isLeft(activeRes) || !activeRes.right) {
    return { activityId: null, todoId: null, label: null }
  }

  const entry = activeRes.right
  const label = entry.todo_title || entry.activity_name || null

  if (cutoff && toUtcMs(entry.start_time) < cutoff.getTime()) {
    await closeOpenPauseAtCutoff(entry.pauses, cutoff)

    await updateTimeEntry({
      id: entry.id,
      activityId: entry.activity_id,
      startTime: entry.start_time,
      endTime: toLocalIsoSeconds(cutoff),
      note: entry.note,
      todoId: entry.todo_id,
    })()
  }

  return { activityId: entry.activity_id, todoId: entry.todo_id, label }
}

export const attachDefaultTags = async (
  timeEntryId: string,
  tags?: { id: string }[]
): Promise<void> => {
  if (!tags) return
  for (const tag of tags) {
    await addTimeEntryTag(timeEntryId, tag.id)()
  }
}

export const resumePreviousActivity = async (
  previousActivityId: string | null,
  previousTodoId: string | null,
  resumeAt: Date
): Promise<boolean> => {
  if (!previousActivityId || resumeAt > new Date()) return false

  const resumeRes = await startTimeEntry(previousActivityId, previousTodoId)()
  if (E.isLeft(resumeRes)) return false

  await updateTimeEntry({
    id: resumeRes.right.id,
    activityId: previousActivityId,
    startTime: toLocalIsoSeconds(resumeAt),
    endTime: null,
    note: null,
    todoId: previousTodoId,
  })()
  return true
}

export const stopActiveMeetingEntry = async (
  meetingActivityId: string | null,
  endDate: Date
): Promise<void> => {
  const activeRes = await getActiveTimelineEntry()()
  if (E.isLeft(activeRes) || !activeRes.right) return

  const active = activeRes.right
  if (active.activity_id !== meetingActivityId) return

  await closeOpenPauseAtCutoff(active.pauses, endDate)

  await updateTimeEntry({
    id: active.id,
    activityId: active.activity_id,
    startTime: active.start_time,
    endTime: toLocalIsoSeconds(endDate),
    note: active.note,
    todoId: active.todo_id,
  })()
}
