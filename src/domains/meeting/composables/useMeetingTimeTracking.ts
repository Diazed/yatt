import * as E from 'fp-ts/Either'
import {
  updateTimeEntry,
  startTimeEntry,
  createManualTimeEntry,
} from '../../time_tracking/api'
import type { Meeting } from '../api'
import { useMeetingStore } from '../store'
import {
  toLocalIsoSeconds,
  captureAndCloseActiveEntry,
  attachDefaultTags,
  resumePreviousActivity,
  stopActiveMeetingEntry,
} from './meetingTimeTrackingHelpers'

const TIMER_STARTED_EVENT = 'timer-started'
const TIMER_UPDATED_EVENT = 'timer-updated'
const TIMER_STOPPED_EVENT = 'timer-stopped'

const logMeetingRetroactively = async (
  meeting: Meeting,
  startTime: Date,
  durationMinutes: number
) => {
  if (!meeting.activity_id || durationMinutes <= 0) return

  const endTime = new Date(startTime.getTime() + durationMinutes * 60000)
  const previous = await captureAndCloseActiveEntry(startTime)

  const result = await createManualTimeEntry({
    activityId: meeting.activity_id,
    startTime: toLocalIsoSeconds(startTime),
    endTime: toLocalIsoSeconds(endTime),
    note: null,
    meetingId: meeting.id,
  })()
  if (E.isLeft(result)) return

  await attachDefaultTags(result.right.id, meeting.default_tags)
  await resumePreviousActivity(previous.activityId, previous.todoId, endTime)
  window.dispatchEvent(new Event(TIMER_UPDATED_EVENT))
  window.dispatchEvent(new Event(TIMER_STARTED_EVENT))
}

export function useMeetingTimeTracking() {
  const meetingStore = useMeetingStore()

  const startMeetingEntry = async (meeting: Meeting, startTime?: Date) => {
    if (!meeting.activity_id) return
    const previous = await captureAndCloseActiveEntry(startTime)

    const result = await startTimeEntry(meeting.activity_id, null, meeting.id)()
    if (E.isLeft(result)) return

    if (startTime) {
      await updateTimeEntry({
        id: result.right.id,
        activityId: meeting.activity_id,
        startTime: toLocalIsoSeconds(startTime),
        endTime: null,
        note: null,
      })()
    }
    await attachDefaultTags(result.right.id, meeting.default_tags)
    meetingStore.startOngoingMeeting(
      meeting,
      startTime ? startTime.toISOString() : new Date().toISOString(),
      previous
    )
    window.dispatchEvent(new Event(TIMER_STARTED_EVENT))
  }

  const stopMeetingAndResumePrevious = async (
    meetingId: string,
    meetingActivityId: string | null,
    endDate: Date
  ) => {
    const ongoing = meetingStore.ongoingMeetings.value.find(
      (m) => m.meeting.id === meetingId
    )
    await stopActiveMeetingEntry(meetingActivityId, endDate)

    const resumed = ongoing
      ? await resumePreviousActivity(
          ongoing.previousActivityId,
          ongoing.previousTodoId,
          endDate
        )
      : false

    meetingStore.removeOvertimeMeeting(meetingId)
    meetingStore.finishOngoingMeeting(meetingId)
    window.dispatchEvent(new Event(TIMER_UPDATED_EVENT))
    window.dispatchEvent(
      new Event(resumed ? TIMER_STARTED_EVENT : TIMER_STOPPED_EVENT)
    )
  }

  return {
    startMeetingEntry,
    stopMeetingAndResumePrevious,
    logMeetingRetroactively,
  }
}
