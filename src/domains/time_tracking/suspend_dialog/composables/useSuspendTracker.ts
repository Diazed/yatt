import { onMounted, onUnmounted } from 'vue'
import { getSettings } from '../../../setting/api'
import { getActiveTimelineEntry } from '../../api'
import * as E from 'fp-ts/Either'

const HEARTBEAT_KEY = 'yatt_last_heartbeat'

export function useSuspendTracker(onSuspendDetected: (suspendStart: Date, suspendEnd: Date) => void) {
  let intervalId: number
  let suspendThresholdSeconds = 5 * 60 // 5 minutes default

  const checkGap = async (currentDate: Date) => {
    const lastHeartbeatStr = localStorage.getItem(HEARTBEAT_KEY)
    if (!lastHeartbeatStr) {
      localStorage.setItem(HEARTBEAT_KEY, currentDate.getTime().toString())
      return
    }

    const lastHeartbeat = parseInt(lastHeartbeatStr, 10)
    const gapSeconds = (currentDate.getTime() - lastHeartbeat) / 1000

    if (gapSeconds > suspendThresholdSeconds) {
      // Gap detected, load settings to check if enabled
      const settingsRes = await getSettings()()
      if (E.isRight(settingsRes)) {
        const triggerSetting = settingsRes.right.find(s => s.key === 'trigger_suspend_dialog')
        if (triggerSetting && triggerSetting.value === 'false') {
          // feature disabled
          localStorage.setItem(HEARTBEAT_KEY, currentDate.getTime().toString())
          return
        }
      }

      // Check if there is an active timer
      const activeRes = await getActiveTimelineEntry()()
      if (E.isRight(activeRes) && activeRes.right) {
        // We have an active timer and a large gap!
        onSuspendDetected(new Date(lastHeartbeat), currentDate)
      }
    }

    localStorage.setItem(HEARTBEAT_KEY, currentDate.getTime().toString())
  }

  const heartbeat = () => {
    const now = new Date()
    checkGap(now)
  }

  const loadSettings = async () => {
    const res = await getSettings()()
    if (E.isRight(res)) {
      let val = 5
      let unit = 'minutes'

      const valSetting = res.right.find(s => s.key === 'suspend_timeout_value')
      if (valSetting) {
        val = parseInt(valSetting.value, 10) || val
      }
      
      const unitSetting = res.right.find(s => s.key === 'suspend_timeout_unit')
      if (unitSetting) {
        unit = unitSetting.value
      }
      
      if (unit === 'seconds') {
        suspendThresholdSeconds = val
      } else if (unit === 'hours') {
        suspendThresholdSeconds = val * 3600
      } else {
        suspendThresholdSeconds = val * 60
      }
    }
  }

  onMounted(async () => {
    await loadSettings()
    // Perform initial check on mount (in case app was closed and restarted)
    await checkGap(new Date())
    
    intervalId = window.setInterval(heartbeat, 15000) // 15s heartbeat
  })

  onUnmounted(() => {
    if (intervalId) clearInterval(intervalId)
  })
}
