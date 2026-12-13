import { ref, computed, onMounted, onUnmounted } from 'vue'
import * as E from 'fp-ts/Either'
import {
  getActiveTimelineEntry, stopActiveTimeEntry, startPause, stopPause, updatePause,
  type TimelineEntryDto, type Pause,
} from '../api'
import { useActiveNoteState } from './useActiveNoteState'
import { useActiveTimerState } from './useActiveTimerState'
import { useMeetingStore } from '../../meeting/store'
import { computeNetWorkedSeconds, formatClockSeconds, parseUtcMs } from './timeDurationHelpers'

const TIMER_EVENTS = ['timer-started', 'timer-updated', 'timer-stopped'] as const
const TIMER_UPDATED_EVENT = 'timer-updated'
const TIMER_STOPPED_EVENT = 'timer-stopped'

const computeDurations = (entry: TimelineEntryDto, nowMs: number) => {
  const activePause = entry.pauses.find((p) => p.end_time === null)
  const pauseDurationSeconds = activePause
    ? Math.max(0, Math.floor((nowMs - parseUtcMs(activePause.start_time)) / 1000))
    : 0
  return {
    durationSeconds: computeNetWorkedSeconds(entry, nowMs),
    pauseDurationSeconds,
  }
}

const bindWindowPairs = (pairs: [string, () => void][], add: boolean) => {
  for (const [ev, handler] of pairs) {
    if (add) window.addEventListener(ev, handler)
    else window.removeEventListener(ev, handler)
  }
}

const clearMatchingMeetings = (activityId: string | null) => {
  if (!activityId) return
  const meetingStore = useMeetingStore()
  for (const ongoing of meetingStore.ongoingMeetings.value) {
    if (ongoing.meeting.activity_id === activityId) {
      meetingStore.finishOngoingMeeting(ongoing.meeting.id)
      meetingStore.removeOvertimeMeeting(ongoing.meeting.id)
    }
  }
}

const finalizeStop = async (
  action: () => Promise<E.Either<unknown, unknown>>,
  clearState: () => void,
  activityId: string | null
) => {
  if (E.isLeft(await action())) return false
  clearState()
  clearMatchingMeetings(activityId)
  window.dispatchEvent(new Event(TIMER_STOPPED_EVENT))
  return true
}

const setupTimerLifecycle = (
  init: () => Promise<void>,
  tick: () => void,
  pairs: [string, () => void][]
) => {
  let intervalId: number | undefined
  onMounted(() => {
    void init()
    intervalId = window.setInterval(tick, 1000)
    bindWindowPairs(pairs, true)
  })
  onUnmounted(() => {
    if (intervalId) window.clearInterval(intervalId)
    bindWindowPairs(pairs, false)
  })
}

export function useActiveTimerController() {
  const { isNoteMinimized } = useActiveNoteState()
  const { hasActiveTimer } = useActiveTimerState()
  const activeEntry = ref<TimelineEntryDto | null>(null)
  const activePause = ref<Pause | null>(null)
  const durationSeconds = ref(0)
  const pauseDurationSeconds = ref(0)

  const isPaused = computed(() => activePause.value !== null)
  const activePauseCountsAsWork = computed(() => Boolean(activePause.value?.counts_as_work))
  const formattedDuration = computed(() => formatClockSeconds(durationSeconds.value))
  const formattedPauseDuration = computed(() => formatClockSeconds(pauseDurationSeconds.value))

  const updateDuration = () => {
    if (!activeEntry.value) return
    const next = computeDurations(activeEntry.value, Date.now())
    durationSeconds.value = next.durationSeconds
    pauseDurationSeconds.value = next.pauseDurationSeconds
  }

  const clearActiveState = () => {
    activeEntry.value = null
    activePause.value = null
    hasActiveTimer.value = false
  }

  const loadActiveTimer = async () => {
    const result = await getActiveTimelineEntry()()
    const entry = E.isRight(result) && result.right ? result.right : null
    if (!entry) return clearActiveState()
    activeEntry.value = entry
    hasActiveTimer.value = true
    activePause.value = entry.pauses.find((p) => p.end_time === null) || null
    updateDuration()
  }

  let isTogglingPause = false

  const runPauseMutation = async (action: () => Promise<E.Either<unknown, unknown>>) => {
    if (isTogglingPause) return
    isTogglingPause = true
    try {
      if (E.isRight(await action())) {
        await loadActiveTimer()
        window.dispatchEvent(new Event(TIMER_UPDATED_EVENT))
      }
    } finally {
      isTogglingPause = false
    }
  }

  const togglePause = async () => {
    if (!activeEntry.value) return
    const pause = activePause.value
    const entryId = activeEntry.value.id
    await runPauseMutation(() => (pause ? stopPause(pause.id)() : startPause(entryId)()))
  }

  const toggleActivePauseType = async () => {
    const pause = activePause.value
    if (!pause) return
    await runPauseMutation(() =>
      updatePause(pause.id, pause.start_time, null, !pause.counts_as_work)()
    )
  }

  const stopTimer = async () => {
    if (!activeEntry.value) return
    await finalizeStop(() => stopActiveTimeEntry()(), clearActiveState, activeEntry.value.activity_id)
  }

  setupTimerLifecycle(loadActiveTimer, updateDuration, [
    ...TIMER_EVENTS.map((ev): [string, () => void] => [ev, loadActiveTimer]),
    ['timer-toggle-pause', () => { if (activeEntry.value) void togglePause() }],
    ['timer-stop-request', () => { if (activeEntry.value) void stopTimer() }],
  ])

  return {
    isNoteMinimized, activeEntry, isPaused, activePauseCountsAsWork, durationSeconds,
    formattedDuration, formattedPauseDuration, togglePause, toggleActivePauseType, stopTimer,
  }
}
