import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import * as E from 'fp-ts/Either'
import { getActiveTimelineEntry, startPause, stopPause, updatePause, type TimelineEntryDto } from '../../api'
import { useSettings } from '../../../setting/composables/useSettings'
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds'

type PomodoroPhase = 'focus' | 'short_break' | 'long_break'
type PomodoroPromptState = 'none' | 'focus_done' | 'break_done'

const TIMER_UPDATED = 'timer-updated'
const TIMER_EVENTS = ['timer-started', TIMER_UPDATED, 'timer-stopped'] as const

const parsePositiveInt = (raw: string | undefined, fallback: number): number => {
  const n = Number.parseInt(raw ?? '', 10)
  return Number.isFinite(n) && n >= 1 ? n : fallback
}

const activeEntry = ref<TimelineEntryDto | null>(null)
const trackedEntryId = ref<string | null>(null)
const isSessionActive = ref(false)
const phase = ref<PomodoroPhase>('focus')
const cycleCount = ref(1)
const remainingSeconds = ref(0)
const promptState = ref<PomodoroPromptState>('none')

const getConfig = (s: Record<string, string>) => ({
  enabled: s.pomodoro_enabled === 'true',
  paidBreaks: s.pomodoro_paid_breaks !== 'false',
  focusMinutes: parsePositiveInt(s.pomodoro_focus_minutes, 25),
  shortBreakMinutes: parsePositiveInt(s.pomodoro_short_break_minutes, 5),
  longBreakMinutes: parsePositiveInt(s.pomodoro_long_break_minutes, 15),
  cyclesBeforeLongBreak: parsePositiveInt(s.pomodoro_cycles_before_long_break, 4),
})

type PomodoroConfig = ReturnType<typeof getConfig>
const nextCycleFor = (max: number) => (cycleCount.value >= max ? 1 : cycleCount.value + 1)
const hasOpenPause = (entry: TimelineEntryDto) => entry.pauses.some((p) => p.end_time === null)

const resetToFocus = (nextCycle: number, focusMinutes: number) => {
  cycleCount.value = nextCycle
  phase.value = 'focus'
  remainingSeconds.value = focusMinutes * 60
  promptState.value = 'none'
}

const beginBreakState = (cfg: PomodoroConfig) => {
  const isLong = cycleCount.value % cfg.cyclesBeforeLongBreak === 0
  phase.value = isLong ? 'long_break' : 'short_break'
  remainingSeconds.value = (isLong ? cfg.longBreakMinutes : cfg.shortBreakMinutes) * 60
  promptState.value = 'none'
}

const stopPomodoroSession = () => {
  isSessionActive.value = false
  promptState.value = 'none'
}

const startSessionForEntry = (entry: TimelineEntryDto, cfg: PomodoroConfig) => {
  isSessionActive.value = true
  trackedEntryId.value = entry.id
  if (hasOpenPause(entry)) beginBreakState(cfg)
  else resetToFocus(1, cfg.focusMinutes)
}

const syncEntryState = (entry: TimelineEntryDto | null, cfg: PomodoroConfig) => {
  activeEntry.value = entry
  if (!entry || !cfg.enabled) {
    trackedEntryId.value = null
    stopPomodoroSession()
    if (!entry) resetToFocus(1, 0)
    return
  }
  if (!isSessionActive.value) return
  if (trackedEntryId.value !== entry.id) return startSessionForEntry(entry, cfg)
  const paused = hasOpenPause(entry)
  if (phase.value !== 'focus' && !paused) resetToFocus(nextCycleFor(cfg.cyclesBeforeLongBreak), cfg.focusMinutes)
  else if (phase.value === 'focus' && paused && promptState.value === 'focus_done') beginBreakState(cfg)
}

export function usePomodoroVisibility() {
  const { settings } = useSettings()
  const isPomodoroVisible = computed(
    () => settings.value.pomodoro_enabled === 'true' && isSessionActive.value && activeEntry.value !== null
  )
  return { isPomodoroVisible, pomodoroPromptState: promptState }
}

export function usePomodoroControls() {
  const { settings } = useSettings()
  const cfg = computed(() => getConfig(settings.value))
  const isPomodoroEnabled = computed(() => cfg.value.enabled)
  const startPomodoroSession = () => {
    if (activeEntry.value && cfg.value.enabled) startSessionForEntry(activeEntry.value, cfg.value)
  }
  return { isPomodoroEnabled, isSessionActive, startPomodoroSession, stopPomodoroSession }
}

export function usePomodoroTimer() {
  const { settings } = useSettings()
  const { playPomodoroChime } = useFeedbackSounds()

  const cfg = computed(() => getConfig(settings.value))
  const openPause = computed(() => activeEntry.value?.pauses.find((p) => p.end_time === null) ?? null)
  const isPaused = computed(() => openPause.value !== null)
  const isVisible = computed(() => cfg.value.enabled && isSessionActive.value && activeEntry.value !== null)
  const paidBreaks = computed(() => (openPause.value ? openPause.value.counts_as_work : cfg.value.paidBreaks))
  const cyclesBeforeLongBreak = computed(() => cfg.value.cyclesBeforeLongBreak)

  const refreshActiveEntry = async () => {
    const res = await getActiveTimelineEntry()()
    syncEntryState(E.isRight(res) ? res.right : null, cfg.value)
  }

  const runAndRefresh = async (action: () => Promise<E.Either<unknown, unknown>>) => {
    if (!E.isRight(await action())) return
    await refreshActiveEntry()
    window.dispatchEvent(new Event(TIMER_UPDATED))
  }

  const tick = () => {
    if (!isVisible.value || promptState.value !== 'none' || (phase.value === 'focus') === isPaused.value) return
    if (remainingSeconds.value > 1) { remainingSeconds.value -= 1; return }
    remainingSeconds.value = 0
    playPomodoroChime()
    promptState.value = phase.value === 'focus' ? 'focus_done' : 'break_done'
  }

  const resumeIfPaused = async () => {
    if (openPause.value) await runAndRefresh(() => stopPause(openPause.value!.id)())
  }

  const setPausePaid = async (paid: boolean) => {
    const p = openPause.value
    if (p) await runAndRefresh(() => updatePause(p.id, p.start_time, null, paid)())
  }
  const startBreak = async () => {
    if (!activeEntry.value) return
    beginBreakState(cfg.value)
    if (!openPause.value) await runAndRefresh(() => startPause(activeEntry.value!.id, cfg.value.paidBreaks)())
    else if (openPause.value.counts_as_work !== cfg.value.paidBreaks) await setPausePaid(cfg.value.paidBreaks)
  }
  const toggleBreakPaid = () => setPausePaid(!openPause.value?.counts_as_work)

  const skipBreak = () => resetToFocus(nextCycleFor(cfg.value.cyclesBeforeLongBreak), cfg.value.focusMinutes)
  const continueWork = async () => {
    if (!activeEntry.value) return
    skipBreak()
    await resumeIfPaused()
  }
  const extendBreak = (minutes = 5) => { remainingSeconds.value += minutes * 60; promptState.value = 'none' }
  const resetCycle = async () => {
    const wasBreak = phase.value !== 'focus'
    resetToFocus(1, cfg.value.focusMinutes)
    if (wasBreak) await resumeIfPaused()
  }

  let intervalId: number | undefined
  watch(() => cfg.value.enabled, () => { void refreshActiveEntry() })
  onMounted(() => {
    void refreshActiveEntry()
    intervalId = window.setInterval(tick, 1000)
    for (const ev of TIMER_EVENTS) window.addEventListener(ev, refreshActiveEntry)
  })
  onUnmounted(() => {
    if (intervalId) window.clearInterval(intervalId)
    for (const ev of TIMER_EVENTS) window.removeEventListener(ev, refreshActiveEntry)
  })

  return {
    isVisible, phase, cycleCount, cyclesBeforeLongBreak, remainingSeconds, promptState,
    paidBreaks, isPaused, startBreak, toggleBreakPaid, skipBreak, continueWork, extendBreak, resetCycle, stopPomodoroSession,
  }
}
