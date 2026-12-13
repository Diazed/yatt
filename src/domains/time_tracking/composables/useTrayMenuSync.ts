import { onMounted, onUnmounted, watch } from 'vue'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import * as E from 'fp-ts/Either'
import {
  isTauriRuntime,
  updateTrayMenu,
  type TrayMenuState,
  type TrayRecentActivity,
  type TrayUpcomingMeeting,
} from '../../../core/api'
import { getActiveTimelineEntry, startTimeEntry, type TimelineEntryDto } from '../api'
import { getRecentlyUsedActivities } from '../../activity/api'
import { getProjects } from '../../project/api'
import { useUpcomingMeetings } from '../../meeting/composables/useUpcomingMeetings'
import { useMeetingTimeTracking } from '../../meeting/composables/useMeetingTimeTracking'
import { useMeetingStore } from '../../meeting/store'
import { useSettings } from '../../setting/composables/useSettings'
import { useFeedbackSounds } from '../../setting/composables/useFeedbackSounds'
import { computeNetWorkedSeconds, formatDurationDisplay } from './timeDurationHelpers'

const UPCOMING_WINDOW_MS = 15 * 60 * 1000
const REFRESH_EVENTS = [
  'timer-started',
  'timer-updated',
  'timer-stopped',
  'activities-updated',
  'projects-updated',
] as const

const formatActiveLabel = (e: TimelineEntryDto): string => {
  if (e.todo_title) return `${e.todo_title} · ${e.activity_name}`
  return e.project_name ? `${e.activity_name} · ${e.project_name}` : e.activity_name
}

const buildUpcomingMeeting = (
  meeting: { id: string; name: string } | null,
  remainingMs: number
): TrayUpcomingMeeting | null => {
  if (!meeting || remainingMs > UPCOMING_WINDOW_MS) return null
  const mins = Math.floor(remainingMs / 60000)
  return { id: meeting.id, name: meeting.name, remaining_text: mins < 1 ? 'in < 1 Min.' : `in ${mins} Min.` }
}

const buildTrayMenuState = (
  entry: TimelineEntryDto | null,
  recentActivities: TrayRecentActivity[],
  upcomingMeeting: TrayUpcomingMeeting | null,
  showSeconds: boolean
): TrayMenuState => ({
  active_label: entry ? formatActiveLabel(entry) : null,
  elapsed_text: entry ? formatDurationDisplay(computeNetWorkedSeconds(entry), showSeconds) : null,
  is_paused: entry ? entry.pauses.some((p) => !p.end_time) : false,
  recent_activities: recentActivities,
  upcoming_meeting: upcomingMeeting,
})

const fetchTrayData = async () => {
  const [entryRes, recentRes, projectsRes] = await Promise.all([
    getActiveTimelineEntry()(),
    getRecentlyUsedActivities(5)(),
    getProjects()(),
  ])
  const projectMap = new Map((E.isRight(projectsRes) ? projectsRes.right : []).map((p) => [p.id, p.name]))
  const activities = E.isRight(recentRes) ? recentRes.right.slice(0, 5) : []
  return {
    entry: E.isRight(entryRes) ? entryRes.right : null,
    recentActivities: activities.map((act) => {
      const pName = projectMap.get(act.project_id)
      return { id: act.id, label: pName ? `${act.name} · ${pName}` : act.name }
    }),
  }
}

const registerTrayListeners = async (
  playTimerStart: () => void,
  unlisteners: UnlistenFn[],
  isDisposed: () => boolean
) => {
  const { startMeetingEntry } = useMeetingTimeTracking()
  const meetingStore = useMeetingStore()
  const handlers: [string, (payload: string) => void | Promise<void>][] = [
    ['tray-toggle-pause', () => window.dispatchEvent(new Event('timer-toggle-pause'))],
    ['tray-stop-timer', () => window.dispatchEvent(new Event('timer-stop-request'))],
    ['tray-start-activity', async (id) => {
      if (!E.isRight(await startTimeEntry(id)())) return
      playTimerStart()
      window.dispatchEvent(new Event('timer-started'))
      window.dispatchEvent(new Event('timer-updated'))
    }],
    ['tray-meeting-start', async (id) => {
      const meeting = meetingStore.meetings.value.find((m) => m.id === id)
      if (!meeting) return
      await startMeetingEntry(meeting)
      meetingStore.markMeetingHandledToday(meeting.id)
    }],
    ['tray-meeting-dismiss', (id) => meetingStore.markMeetingHandledToday(id)],
  ]
  for (const [evName, handler] of handlers) {
    const unlisten = await listen<string>(evName, (ev) => { void handler(ev.payload) })
    if (isDisposed()) unlisten()
    else unlisteners.push(unlisten)
  }
}

/**
 * Keeps the native system tray menu and tooltip synchronized with the active
 * timer, recent activities, and upcoming meetings, and handles tray actions.
 */
export function useTrayMenuSync() {
  if (!isTauriRuntime()) return
  const { visibleMeeting, remainingMs } = useUpcomingMeetings()
  const { settings } = useSettings()
  const { playTimerStart } = useFeedbackSounds()

  let cachedEntry: TimelineEntryDto | null = null
  let cachedRecent: TrayRecentActivity[] = []
  let lastPayloadJson = ''
  let tickTimer: number | null = null
  let disposed = false
  const unlisteners: UnlistenFn[] = []

  const pushTrayState = async () => {
    const upcoming = buildUpcomingMeeting(visibleMeeting.value, remainingMs.value)
    const state = buildTrayMenuState(cachedEntry, cachedRecent, upcoming, settings.value.show_seconds === 'true')
    const json = JSON.stringify(state)
    if (json === lastPayloadJson) return
    lastPayloadJson = json
    await updateTrayMenu(state)()
  }

  const fetchAndSync = async () => {
    const data = await fetchTrayData()
    cachedEntry = data.entry
    cachedRecent = data.recentActivities
    await pushTrayState()
  }

  const restartTick = () => {
    if (tickTimer !== null) window.clearInterval(tickTimer)
    tickTimer = window.setInterval(() => { void pushTrayState() }, settings.value.show_seconds === 'true' ? 1000 : 15000)
  }

  const handleRefresh = () => { void fetchAndSync() }
  watch(visibleMeeting, () => { void pushTrayState() })
  watch(() => settings.value.show_seconds, () => { restartTick(); void pushTrayState() })

  onMounted(() => {
    for (const ev of REFRESH_EVENTS) window.addEventListener(ev, handleRefresh)
    restartTick()
    void fetchAndSync()
    void registerTrayListeners(playTimerStart, unlisteners, () => disposed)
  })

  onUnmounted(() => {
    disposed = true
    if (tickTimer !== null) window.clearInterval(tickTimer)
    for (const ev of REFRESH_EVENTS) window.removeEventListener(ev, handleRefresh)
    for (const unlisten of unlisteners) unlisten()
  })
}
