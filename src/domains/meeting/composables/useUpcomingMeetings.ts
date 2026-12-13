import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useMeetingStore } from '../store'
import type { Meeting } from '../api'
import { useSettings } from '../../setting/composables/useSettings'

const parseMinutes = (startTime: string): number => {
  const [h, min] = startTime.split(':').map(Number)
  return h * 60 + min
}

const buildMeetingDate = (startTime: string, baseDate: Date): Date => {
  const [h, min] = startTime.split(':').map(Number)
  const meetingDate = new Date(baseDate)
  meetingDate.setHours(h, min, 0, 0)
  return meetingDate
}

const isMeetingUpcomingToday = (
  meeting: Meeting,
  now: Date,
  isHandledToday: (id: string) => boolean
): boolean => {
  if (!meeting.days_of_week || !meeting.start_time) return false
  const currentDayIndex = (now.getDay() + 6) % 7
  const scheduledDays = meeting.days_of_week.split(',').map(Number)
  if (!scheduledDays.includes(currentDayIndex)) return false
  if (isHandledToday(meeting.id)) return false

  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  return parseMinutes(meeting.start_time) > currentMinutes
}

const formatCountdown = (remainingMs: number): string => {
  const totalSeconds = Math.floor(remainingMs / 1000)
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60

  if (m >= 60) {
    const h = Math.floor(m / 60)
    const minStr = (m % 60).toString().padStart(2, '0')
    return `${h}:${minStr} Std.`
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

export function useUpcomingMeetings() {
  const meetingStore = useMeetingStore()
  const { settings } = useSettings()
  const now = ref(new Date())
  let timerId: number | null = null

  const visibilitySetting = computed(
    () => settings.value.upcoming_meeting_visibility || 'always'
  )

  const upcomingMeetingsToday = computed(() =>
    meetingStore.meetings.value
      .filter((m) =>
        isMeetingUpcomingToday(m, now.value, meetingStore.isMeetingHandledToday)
      )
      .sort((a, b) => parseMinutes(a.start_time) - parseMinutes(b.start_time))
  )

  const visibleMeeting = computed(() => {
    if (visibilitySetting.value === 'off') return null
    const next = upcomingMeetingsToday.value[0]
    if (!next) return null
    if (visibilitySetting.value === 'always') return next

    const diffMs =
      buildMeetingDate(next.start_time, now.value).getTime() - now.value.getTime()
    const diffMinutes = Math.floor(diffMs / 60000)
    const limit = parseInt(visibilitySetting.value)
    return !isNaN(limit) && diffMinutes <= limit ? next : null
  })

  const remainingMs = computed(() => {
    if (!visibleMeeting.value) return 0
    const meetingDate = buildMeetingDate(visibleMeeting.value.start_time, now.value)
    return Math.max(0, meetingDate.getTime() - now.value.getTime())
  })

  const isUrgent = computed(() => remainingMs.value <= 5 * 60 * 1000)
  const formattedRemaining = computed(() => formatCountdown(remainingMs.value))

  onMounted(() => {
    timerId = window.setInterval(() => {
      now.value = new Date()
    }, 1000)
  })

  onUnmounted(() => {
    if (timerId) window.clearInterval(timerId)
  })

  return { visibleMeeting, remainingMs, isUrgent, formattedRemaining, now }
}
