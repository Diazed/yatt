import { onMounted, onUnmounted } from 'vue'
import * as E from 'fp-ts/Either'
import { useMeetingStore } from '../store'
import type { Meeting } from '../api'
import { getActiveTimeEntry, type TimeEntry } from '../../time_tracking/api'
import { getSettings } from '../../setting/api'

interface TimeSnapshot {
  nowMs: number
  currentTime: string
  currentTimestamp: string
  currentDayIndex: number
}

const getTimeSnapshot = (now: Date): TimeSnapshot => {
  const hours = now.getHours().toString().padStart(2, '0')
  const minutes = now.getMinutes().toString().padStart(2, '0')
  const currentTime = `${hours}:${minutes}`
  const year = now.getFullYear()
  const month = (now.getMonth() + 1).toString().padStart(2, '0')
  const day = now.getDate().toString().padStart(2, '0')

  return {
    nowMs: now.getTime(),
    currentTime,
    currentTimestamp: `${year}-${month}-${day} ${currentTime}`,
    // JS Date.getDay(): 0 = Sunday -> 0 = Mo .. 6 = So
    currentDayIndex: (now.getDay() + 6) % 7,
  }
}

const isMeetingDue = (
  meeting: Meeting,
  snapshot: TimeSnapshot,
  isHandledToday: (id: string) => boolean
): boolean => {
  if (!meeting.days_of_week || !meeting.start_time) return false
  if (meeting.start_time !== snapshot.currentTime) return false
  if (isHandledToday(meeting.id)) return false

  const scheduledDays = meeting.days_of_week.split(',').map(Number)
  return scheduledDays.includes(snapshot.currentDayIndex)
}

const checkDueMeetings = (
  store: ReturnType<typeof useMeetingStore>,
  lastTriggered: Map<string, string>,
  snapshot: TimeSnapshot
): void => {
  for (const meeting of store.meetings.value) {
    if (!isMeetingDue(meeting, snapshot, store.isMeetingHandledToday)) continue
    if (lastTriggered.get(meeting.id) === snapshot.currentTimestamp) continue

    lastTriggered.set(meeting.id, snapshot.currentTimestamp)
    store.addTriggeredMeeting(meeting)
  }
}

const isOvertimePopupEnabled = async (): Promise<boolean> => {
  const settingsRes = await getSettings()()
  if (E.isLeft(settingsRes)) return true

  const disableOvertime = settingsRes.right.find(
    (s) => s.key === 'disable_meeting_overtime_popup'
  )
  return disableOvertime?.value !== 'true'
}

const isOngoingOvertimeReached = (
  meeting: Meeting,
  startedAt: string,
  activeEntry: TimeEntry | null,
  nowMs: number
): boolean => {
  if (!meeting.estimated_duration) return false
  if (!activeEntry || activeEntry.activity_id !== meeting.activity_id) {
    return false
  }
  const endMs = new Date(startedAt).getTime() + meeting.estimated_duration * 60000
  return nowMs >= endMs
}

const checkOngoingOvertime = async (
  store: ReturnType<typeof useMeetingStore>,
  lastTriggered: Map<string, string>,
  snapshot: TimeSnapshot
): Promise<void> => {
  if (store.ongoingMeetings.value.length === 0) return
  if (!(await isOvertimePopupEnabled())) return

  const activeRes = await getActiveTimeEntry()()
  const activeEntry = E.isRight(activeRes) ? activeRes.right : null

  for (const ongoing of store.ongoingMeetings.value) {
    const reached = isOngoingOvertimeReached(
      ongoing.meeting,
      ongoing.startedAt,
      activeEntry,
      snapshot.nowMs
    )
    if (!reached) continue

    const key = `overtime-${ongoing.meeting.id}`
    if (lastTriggered.get(key) === snapshot.currentTimestamp) continue

    lastTriggered.set(key, snapshot.currentTimestamp)
    store.addOvertimeMeeting(ongoing.meeting)
  }
}

export const useMeetingScheduler = () => {
  const meetingStore = useMeetingStore()
  let intervalId: number | null = null
  const lastTriggered = new Map<string, string>()

  const checkMeetings = async () => {
    const snapshot = getTimeSnapshot(new Date())
    checkDueMeetings(meetingStore, lastTriggered, snapshot)
    await checkOngoingOvertime(meetingStore, lastTriggered, snapshot)
  }

  onMounted(() => {
    checkMeetings()
    intervalId = window.setInterval(checkMeetings, 10000)
  })

  onUnmounted(() => {
    if (intervalId) window.clearInterval(intervalId)
  })
}
