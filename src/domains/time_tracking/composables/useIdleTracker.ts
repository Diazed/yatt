import { ref, onMounted, onUnmounted } from 'vue'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { getIdleTime, isTauriRuntime } from '../../../core/api'
import { getSettings, type Setting } from '../../setting/api'
import { getActiveTimeEntry } from '../api'
import * as E from 'fp-ts/Either'

interface IdleReturnPayload {
  idle_start_ms: number
  idle_end_ms: number
  away_seconds: number
}

const DEFAULT_IDLE_SECONDS = 5 * 60

const resolveIdleThresholdSeconds = (settingsList: Setting[]): number => {
  const valSetting = settingsList.find((s) => s.key === 'idle_timeout_value')
  const unitSetting = settingsList.find((s) => s.key === 'idle_timeout_unit')

  const val = valSetting ? parseInt(valSetting.value, 10) || 5 : 5
  const unit = unitSetting ? unitSetting.value : 'minutes'

  if (unit === 'seconds') return val
  if (unit === 'hours') return val * 3600
  return val * 60
}

const isAwayDialogEnabled = (settingsList: Setting[]): boolean => {
  const triggerSetting = settingsList.find((s) => s.key === 'trigger_away_dialog')
  return !(triggerSetting && triggerSetting.value === 'false')
}

const setupTauriIdleListener = async (
  onEvent: (payload: IdleReturnPayload) => Promise<void>
): Promise<UnlistenFn | null> => {
  if (!isTauriRuntime()) return null
  return listen<IdleReturnPayload>('system-idle-return', ({ payload }) =>
    onEvent(payload)
  )
}

const hasActiveTimer = async (): Promise<boolean> => {
  const res = await getActiveTimeEntry()()
  return E.isRight(res) && Boolean(res.right)
}

const fetchIdleSettings = async (fallbackThreshold: number) => {
  const res = await getSettings()()
  if (E.isLeft(res)) return { enabled: true, threshold: fallbackThreshold }
  return {
    enabled: isAwayDialogEnabled(res.right),
    threshold: resolveIdleThresholdSeconds(res.right),
  }
}

const computeReturnWindow = (idleStart: Date, idleSeconds: number) => {
  const idleEnd = new Date(Math.max(idleStart.getTime(), Date.now() - idleSeconds * 1000))
  const awayMinutes = Math.floor((idleEnd.getTime() - idleStart.getTime()) / 60000)
  return { idleEnd, awayMinutes }
}

export function useIdleTracker(
  onAwayReturn: (awayMinutes: number, idleStart: Date, idleEnd: Date) => void
) {
  let intervalId: number | undefined
  let unlistenIdleReturn: UnlistenFn | null = null
  const isAway = ref(false)
  let idleThresholdSeconds = DEFAULT_IDLE_SECONDS
  let idleStartDate: Date | null = null
  let lastIdleSeconds = 0
  let inFlight = false
  let lastHandledIdleStartMs = 0

  const currentIdleSeconds = ref(0)
  const currentIdleThreshold = ref(idleThresholdSeconds)

  const resetAwayState = () => {
    isAway.value = false
    idleStartDate = null
    currentIdleSeconds.value = 0
    lastIdleSeconds = 0
  }

  const loadSettings = async (): Promise<boolean> => {
    const { enabled, threshold } = await fetchIdleSettings(idleThresholdSeconds)
    idleThresholdSeconds = threshold
    currentIdleThreshold.value = threshold
    return enabled
  }

  const emitReturn = (idleStart: Date, idleEnd: Date) => {
    if (Math.abs(idleStart.getTime() - lastHandledIdleStartMs) < 5000) return
    lastHandledIdleStartMs = idleStart.getTime()
    onAwayReturn(Math.floor((idleEnd.getTime() - idleStart.getTime()) / 60000), idleStart, idleEnd)
  }
  const processIdleSample = (idleSeconds: number) => {
    currentIdleSeconds.value = idleSeconds
    if (idleSeconds >= idleThresholdSeconds && !isAway.value) {
      isAway.value = true
      idleStartDate = new Date(Date.now() - idleSeconds * 1000)
    } else if (isAway.value && (idleSeconds < lastIdleSeconds || idleSeconds < idleThresholdSeconds)) {
      isAway.value = false
      const idleStart = idleStartDate
      idleStartDate = null
      if (idleStart) emitReturn(idleStart, computeReturnWindow(idleStart, idleSeconds).idleEnd)
    }
    lastIdleSeconds = idleSeconds
  }
  const checkIdle = async () => {
    if (inFlight) return
    inFlight = true
    try {
      if (!(await loadSettings()) || !(await hasActiveTimer())) return resetAwayState()
      const idleRes = await getIdleTime()()
      if (E.isRight(idleRes)) processIdleSample(idleRes.right)
    } finally {
      inFlight = false
    }
  }
  const onVisible = () => { if (document.visibilityState === 'visible') void checkIdle() }

  onMounted(async () => {
    await loadSettings()
    intervalId = window.setInterval(checkIdle, 2000)
    window.addEventListener('focus', checkIdle)
    document.addEventListener('visibilitychange', onVisible)
    unlistenIdleReturn = await setupTauriIdleListener(async (p) => {
      if (!(await loadSettings()) || p.away_seconds < idleThresholdSeconds || !(await hasActiveTimer())) return
      resetAwayState()
      emitReturn(new Date(p.idle_start_ms), new Date(p.idle_end_ms))
    })
  })

  onUnmounted(() => {
    if (intervalId) clearInterval(intervalId)
    window.removeEventListener('focus', checkIdle)
    document.removeEventListener('visibilitychange', onVisible)
    unlistenIdleReturn?.()
    unlistenIdleReturn = null
  })

  return { isAway, currentIdleSeconds, currentIdleThreshold }
}
