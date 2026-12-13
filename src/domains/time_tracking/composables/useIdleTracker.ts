import { ref, onMounted, onUnmounted } from 'vue'
import { getIdleTime } from '../../../core/api'
import { getSettings, type Setting } from '../../setting/api'
import { getActiveTimeEntry } from '../api'
import * as E from 'fp-ts/Either'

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

export function useIdleTracker(
  onAwayReturn: (awayMinutes: number, idleStart: Date) => void
) {
  let intervalId: number | undefined
  const isAway = ref(false)
  let idleThresholdSeconds = DEFAULT_IDLE_SECONDS
  let idleStartDate: Date | null = null

  const currentIdleSeconds = ref(0)
  const currentIdleThreshold = ref(idleThresholdSeconds)

  const resetAwayState = () => {
    isAway.value = false
    idleStartDate = null
    currentIdleSeconds.value = 0
  }

  const loadSettings = async (): Promise<boolean> => {
    const res = await getSettings()()
    if (E.isLeft(res)) return true
    idleThresholdSeconds = resolveIdleThresholdSeconds(res.right)
    currentIdleThreshold.value = idleThresholdSeconds
    return isAwayDialogEnabled(res.right)
  }

  const checkIdle = async () => {
    const awayEnabled = await loadSettings()
    if (!awayEnabled) {
      resetAwayState()
      return
    }

    const activeRes = await getActiveTimeEntry()()
    if (E.isLeft(activeRes) || !activeRes.right) {
      resetAwayState()
      return
    }

    const idleRes = await getIdleTime()()
    if (E.isLeft(idleRes)) return

    const idleSeconds = idleRes.right
    currentIdleSeconds.value = idleSeconds

    if (idleSeconds >= idleThresholdSeconds && !isAway.value) {
      isAway.value = true
      idleStartDate = new Date(Date.now() - idleSeconds * 1000)
    } else if (idleSeconds < 5 && isAway.value) {
      isAway.value = false
      if (idleStartDate) {
        const awayMinutes = Math.floor(
          (Date.now() - idleStartDate.getTime()) / 60000
        )
        onAwayReturn(awayMinutes, idleStartDate)
        idleStartDate = null
      }
    }
  }

  onMounted(async () => {
    await loadSettings()
    intervalId = window.setInterval(checkIdle, 10000)
  })

  onUnmounted(() => {
    if (intervalId) clearInterval(intervalId)
  })

  return {
    isAway,
    currentIdleSeconds,
    currentIdleThreshold,
  }
}
