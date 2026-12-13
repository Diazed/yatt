import { ref } from 'vue'
import { getSettings, setSetting } from '../api'
import { resolveThemeMode } from './useAppTheme'
import { isAutostartEnabled, setAutostartEnabled } from '../../../core/api'
import * as E from 'fp-ts/Either'

// Global state for settings so all tabs share the same instance
const settings = ref<Record<string, string>>({
  weekly_target_hours: '40',
  target_hours_1: '8',
  target_hours_2: '8',
  target_hours_3: '8',
  target_hours_4: '8',
  target_hours_5: '8',
  target_hours_6: '0',
  target_hours_7: '0',
  theme_mode: 'dark',
  use_windows_accent: 'false',
  idle_timeout_value: '5',
  idle_timeout_unit: 'minutes',
  trigger_away_dialog: 'true',
  dashboard_activity_click_behavior: 'pause',
  timeline_sort_order: 'desc',
  reporting_time_format: 'hhmm',
  reporting_number_format: 'eu',
  reporting_visible_custom_fields: '[]',
  reporting_hidden_columns: '[]',
  reporting_column_order: '[]',
  reporting_default_date_range: 'this_week',
  show_active_note_widget: 'true',
  hide_active_note_on_pause: 'false',
  trigger_suspend_dialog: 'true',
  suspend_timeout_value: '5',
  suspend_timeout_unit: 'minutes',
  sound_feedback_enabled: 'true',
  autostart_enabled: 'false',
  start_minimized_to_tray: 'false',
  minimize_to_tray: 'false',
  close_to_tray: 'false',
  show_seconds: 'false',
  pomodoro_enabled: 'false',
  pomodoro_paid_breaks: 'true',
  pomodoro_focus_minutes: '25',
  pomodoro_short_break_minutes: '5',
  pomodoro_long_break_minutes: '15',
  pomodoro_cycles_before_long_break: '4',
  break_reminders_enabled: 'true',
  break_max_continuous_minutes: '90',
  break_low_ratio_warnings_enabled: 'true',
})

const loading = ref(false)

const loadSettings = async (): Promise<boolean> => {
  const result = await getSettings()()
  if (E.isRight(result)) {
    const hasAccentSetting = result.right.some((s) => s.key === 'use_windows_accent')
    for (const setting of result.right) {
      settings.value[setting.key] = setting.value
    }
    if (settings.value.theme_mode === 'windows') {
      if (!hasAccentSetting) {
        settings.value.use_windows_accent = 'true'
      }
      settings.value.theme_mode = resolveThemeMode('windows')
    }
    const autostartRes = await isAutostartEnabled()()
    if (E.isRight(autostartRes)) {
      settings.value.autostart_enabled = autostartRes.right ? 'true' : 'false'
    }
    return true
  }
  return false
}

const saveSettings = async (): Promise<boolean> => {
  loading.value = true
  let success = true
  
  for (const [key, value] of Object.entries(settings.value)) {
    const result = await setSetting(key, value)()
    if (E.isLeft(result)) {
      success = false
      console.error(`Failed to save ${key}:`, result.left)
    }
  }

  const autostartRes = await setAutostartEnabled(
    settings.value.autostart_enabled === 'true'
  )()
  if (E.isLeft(autostartRes)) {
    success = false
    console.error('Failed to update autostart:', autostartRes.left)
  }
  
  loading.value = false
  return success
}

export function useSettings() {
  return {
    settings,
    loading,
    loadSettings,
    saveSettings
  }
}
