import { ref, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import * as api from './api'

export type { Meeting } from './api'

interface OngoingMeeting {
  meeting: api.Meeting
  previousActivityId: string | null
  previousTodoId: string | null
  previousLabel: string | null
  startedAt: string // ISO string of when it actually started
}

const meetings = ref<api.Meeting[]>([])
const loading = ref(false)
const triggeredMeetings = ref<api.Meeting[]>([])
const ongoingMeetings = ref<OngoingMeeting[]>([])
const overtimeMeetings = ref<api.Meeting[]>([])
const handledMeetingsToday = ref<string[]>([]) // Format: "meetingId-YYYY-MM-DD"

const formatTodayKey = (id: string): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = (now.getMonth() + 1).toString().padStart(2, '0')
  const day = now.getDate().toString().padStart(2, '0')
  return `${id}-${year}-${month}-${day}`
}

const addUniqueMeeting = (
  list: Ref<api.Meeting[]>,
  meeting: api.Meeting
): void => {
  if (!list.value.find((m) => m.id === meeting.id)) {
    list.value.push(meeting)
  }
}

const removeMeetingById = (list: Ref<api.Meeting[]>, id: string): void => {
  list.value = list.value.filter((m) => m.id !== id)
}

const loadMeetings = async () => {
  loading.value = true
  try {
    const result = await api.getMeetings()()
    if (E.isRight(result)) {
      meetings.value = result.right
    } else {
      console.error('Failed to load meetings', result.left)
    }
  } finally {
    loading.value = false
  }
}

const createMeeting = async (payload: Parameters<typeof api.createMeeting>[0]) => {
  const result = await api.createMeeting(payload)()
  if (E.isLeft(result)) {
    throw result.left
  }
  meetings.value = [...meetings.value, result.right]
  return result.right
}

const updateMeeting = async (payload: Parameters<typeof api.updateMeeting>[0]) => {
  const result = await api.updateMeeting(payload)()
  if (E.isLeft(result)) {
    throw result.left
  }
  const index = meetings.value.findIndex((m) => m.id === payload.id)
  if (index !== -1) {
    meetings.value[index] = result.right
  }
  return result.right
}

const deleteMeeting = async (id: string) => {
  const result = await api.deleteMeeting(id)()
  if (E.isLeft(result)) {
    throw result.left
  }
  removeMeetingById(meetings, id)
}

const addTriggeredMeeting = (meeting: api.Meeting) => {
  addUniqueMeeting(triggeredMeetings, meeting)
}

const removeTriggeredMeeting = (id: string) => {
  removeMeetingById(triggeredMeetings, id)
}

interface PreviousActivityRef {
  activityId: string | null
  todoId?: string | null
  label?: string | null
}

const startOngoingMeeting = (
  meeting: api.Meeting,
  startedAt: string,
  previous: PreviousActivityRef = { activityId: null }
) => {
  if (!ongoingMeetings.value.find((m) => m.meeting.id === meeting.id)) {
    ongoingMeetings.value.push({
      meeting,
      previousActivityId: previous.activityId,
      previousTodoId: previous.todoId ?? null,
      previousLabel: previous.label ?? null,
      startedAt,
    })
  }
}

const finishOngoingMeeting = (id: string) => {
  ongoingMeetings.value = ongoingMeetings.value.filter(
    (m) => m.meeting.id !== id
  )
}

const addOvertimeMeeting = (meeting: api.Meeting) => {
  addUniqueMeeting(overtimeMeetings, meeting)
}

const removeOvertimeMeeting = (id: string) => {
  removeMeetingById(overtimeMeetings, id)
}

const markMeetingHandledToday = (id: string) => {
  const key = formatTodayKey(id)
  if (!handledMeetingsToday.value.includes(key)) {
    handledMeetingsToday.value.push(key)
  }
}

const isMeetingHandledToday = (id: string) => {
  return handledMeetingsToday.value.includes(formatTodayKey(id))
}

export const useMeetingStore = () => {
  return {
    meetings,
    loading,
    triggeredMeetings,
    ongoingMeetings,
    overtimeMeetings,
    loadMeetings,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    addTriggeredMeeting,
    removeTriggeredMeeting,
    startOngoingMeeting,
    finishOngoingMeeting,
    addOvertimeMeeting,
    removeOvertimeMeeting,
    markMeetingHandledToday,
    isMeetingHandledToday,
  }
}
