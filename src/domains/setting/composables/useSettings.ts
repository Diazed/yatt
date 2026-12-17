import { ref, watch } from 'vue'
import * as E from 'fp-ts/Either'
import { getSettings, setSetting, type Setting } from '../api'
import { resolveThemeMode } from './useAppTheme'
import { DEFAULT_SETTINGS } from './defaultSettings'
import { isAutostartEnabled, setAutostartEnabled, type AppError } from '../../../core/api'

type SettingsSaveState = 'idle' | 'saving' | 'saved' | 'error'

// Global state for settings so all tabs share the same instance
const settings = ref<Record<string, string>>({ ...DEFAULT_SETTINGS })
const persistedSnapshot: Record<string, string> = { ...DEFAULT_SETTINGS }

const loading = ref(false)
const saveState = ref<SettingsSaveState>('idle')
const lastSaveError = ref<string | null>(null)

let isFlushing = false
let needsAnotherPass = false
let savedResetTimer: ReturnType<typeof setTimeout> | null = null

const setHydratedValue = (key: string, value: string) => {
  settings.value[key] = value
  persistedSnapshot[key] = value
}

const collectDirtyEntries = (): Array<[string, string]> =>
  Object.entries(settings.value)
    .map(([key, value]): [string, string] => [key, value ?? ''])
    .filter(([key, value]) => persistedSnapshot[key] !== value)

const persistSingleSetting = async (key: string, value: string): Promise<boolean> => {
  persistedSnapshot[key] = value
  const result = await setSetting(key, value)()
  if (E.isLeft(result)) {
    lastSaveError.value = 'Fehler beim Speichern'
    console.error(`Failed to save ${key}:`, result.left)
    return false
  }

  if (key !== 'autostart_enabled') return true

  const autostartRes = await setAutostartEnabled(value === 'true')()
  if (E.isLeft(autostartRes)) {
    lastSaveError.value = 'Fehler beim Aktualisieren des Autostarts'
    console.error('Failed to update autostart:', autostartRes.left)
    return false
  }
  return true
}

const persistBatch = async (
  dirty: Array<[string, string]>
): Promise<{ ok: boolean; savedAny: boolean }> => {
  let ok = true
  let savedAny = false
  let gitlabChanged = false

  for (const [key, value] of dirty) {
    const entryOk = await persistSingleSetting(key, value)
    if (!entryOk) {
      ok = false
      continue
    }
    savedAny = true
    if (key.startsWith('gitlab_')) {
      gitlabChanged = true
    }
  }

  if (gitlabChanged) {
    window.dispatchEvent(new Event('gitlab-settings-updated'))
  }
  return { ok, savedAny }
}

const scheduleSavedReset = () => {
  savedResetTimer = setTimeout(() => {
    if (saveState.value === 'saved') {
      saveState.value = 'idle'
    }
  }, 2500)
}

const flushDirtySettings = async (): Promise<boolean> => {
  if (isFlushing) {
    needsAnotherPass = true
    return true
  }

  isFlushing = true
  loading.value = true
  if (savedResetTimer !== null) {
    clearTimeout(savedResetTimer)
    savedResetTimer = null
  }

  let allSucceeded = true
  let savedAny = false

  try {
    do {
      needsAnotherPass = false
      const dirty = collectDirtyEntries()
      if (dirty.length === 0) break

      saveState.value = 'saving'
      lastSaveError.value = null
      const batch = await persistBatch(dirty)
      allSucceeded = allSucceeded && batch.ok
      savedAny = savedAny || batch.savedAny
    } while (needsAnotherPass || collectDirtyEntries().length > 0)
  } finally {
    isFlushing = false
    loading.value = false
  }

  if (!allSucceeded) {
    saveState.value = 'error'
  } else if (savedAny) {
    saveState.value = 'saved'
    scheduleSavedReset()
  }
  return allSucceeded
}

watch(
  settings,
  () => {
    if (collectDirtyEntries().length > 0) {
      void flushDirtySettings()
    }
  },
  { deep: true }
)

const hydrateLoadedSettings = (
  loaded: Setting[],
  autostartRes: E.Either<AppError, boolean>
) => {
  const hasAccentSetting = loaded.some((s) => s.key === 'use_windows_accent')
  for (const setting of loaded) {
    setHydratedValue(setting.key, setting.value)
  }
  if (settings.value.theme_mode === 'windows') {
    if (!hasAccentSetting) setHydratedValue('use_windows_accent', 'true')
    setHydratedValue('theme_mode', resolveThemeMode('windows'))
  }
  if (E.isRight(autostartRes)) {
    setHydratedValue('autostart_enabled', autostartRes.right ? 'true' : 'false')
  }
  for (const [key, value] of Object.entries(settings.value)) {
    if (!(key in persistedSnapshot)) persistedSnapshot[key] = value ?? ''
  }
}

const loadSettings = async (): Promise<boolean> => {
  const [result, autostartRes] = await Promise.all([
    getSettings()(),
    isAutostartEnabled()(),
  ])
  if (E.isLeft(result)) return false

  hydrateLoadedSettings(result.right, autostartRes)
  return true
}

export function useSettings() {
  return { settings, loading, saveState, lastSaveError, loadSettings }
}
