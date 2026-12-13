import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import * as E from 'fp-ts/Either'
import {
  getActiveTimelineEntry,
  getTodayTimeEntries,
  startPause,
  type TimelineEntryDto,
} from '../../api'
import { useSettings } from '../../../setting/composables/useSettings'
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds'
import {
  computeDailyBreakStats,
  evaluateBreakReminders,
  getLocalDateKey,
  type ActiveBreakReminder,
  type BreakReminderKind,
  type DailyBreakStats,
} from './breakReminderHelpers'

const POLL_INTERVAL_MS = 30_000
const SNOOZE_DURATION_MS = 15 * 60 * 1000
const TIMER_UPDATED = 'timer-updated'
const TIMER_EVENTS = ['timer-started', TIMER_UPDATED, 'timer-stopped'] as const
const STORAGE_PREFIX = 'yatt_break_dismissed_'

const readDismissedDate = (kind: BreakReminderKind): string | null => {
  try {
    return window.localStorage.getItem(`${STORAGE_PREFIX}${kind}`)
  } catch {
    return null
  }
}

const writeDismissedDate = (kind: BreakReminderKind, dateKey: string) => {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${kind}`, dateKey)
  } catch {
    // Ignore storage errors
  }
}

const bindTimerPolling = (refresh: () => Promise<void>) => {
  let pollId: number | undefined
  onMounted(() => {
    void refresh()
    pollId = window.setInterval(refresh, POLL_INTERVAL_MS)
    for (const ev of TIMER_EVENTS) window.addEventListener(ev, refresh)
  })
  onUnmounted(() => {
    if (pollId) window.clearInterval(pollId)
    for (const ev of TIMER_EVENTS) window.removeEventListener(ev, refresh)
  })
}

export function useBreakReminders() {
  const { settings } = useSettings()
  const { playBreakReminder } = useFeedbackSounds()

  const activeEntry = ref<TimelineEntryDto | null>(null)
  const stats = ref<DailyBreakStats>({
    totalWorkedSecondsToday: 0,
    totalBreakSecondsToday: 0,
    continuousWorkSeconds: 0,
  })
  const snoozedUntil = ref<Record<BreakReminderKind, number>>({ continuous: 0, low_ratio: 0 })
  const dismissedDate = ref<Record<BreakReminderKind, string | null>>({
    continuous: readDismissedDate('continuous'),
    low_ratio: readDismissedDate('low_ratio'),
  })
  const previousKinds = ref<Set<BreakReminderKind>>(new Set())

  const isPaused = computed(() => activeEntry.value?.pauses.some((p) => p.end_time === null) ?? false)

  const activeReminders = computed<ActiveBreakReminder[]>(() => {
    if (!activeEntry.value || isPaused.value) return []
    return evaluateBreakReminders(
      stats.value,
      settings.value,
      snoozedUntil.value,
      dismissedDate.value
    )
  })
  const currentReminder = computed<ActiveBreakReminder | null>(() => activeReminders.value[0] ?? null)

  const refresh = async () => {
    const [todayRes, activeRes] = await Promise.all([
      getTodayTimeEntries()(),
      getActiveTimelineEntry()(),
    ])
    activeEntry.value = E.isRight(activeRes) ? activeRes.right : null
    if (E.isRight(todayRes)) stats.value = computeDailyBreakStats(todayRes.right, Date.now())
  }

  watch(activeReminders, (nextList) => {
    const nextSet = new Set(nextList.map((r) => r.kind))
    const hasNew = nextList.some((r) => !previousKinds.value.has(r.kind))
    previousKinds.value = nextSet
    if (hasNew) playBreakReminder()
  })

  watch(
    () => [
      settings.value.break_reminders_enabled,
      settings.value.break_max_continuous_minutes,
      settings.value.break_low_ratio_warnings_enabled,
    ],
    () => { void refresh() }
  )

  const snoozeReminder = (kind: BreakReminderKind) => {
    snoozedUntil.value = { ...snoozedUntil.value, [kind]: Date.now() + SNOOZE_DURATION_MS }
  }

  const dismissForToday = (kind: BreakReminderKind) => {
    const todayKey = getLocalDateKey()
    writeDismissedDate(kind, todayKey)
    dismissedDate.value = { ...dismissedDate.value, [kind]: todayKey }
  }

  const startBreak = async () => {
    if (!activeEntry.value || isPaused.value) return
    const countsAsWork =
      settings.value.pomodoro_enabled === 'true' && settings.value.pomodoro_paid_breaks !== 'false'
    if (E.isRight(await startPause(activeEntry.value.id, countsAsWork)())) {
      await refresh()
      window.dispatchEvent(new Event(TIMER_UPDATED))
    }
  }

  bindTimerPolling(refresh)

  return { currentReminder, activeReminders, snoozeReminder, dismissForToday, startBreak }
}
