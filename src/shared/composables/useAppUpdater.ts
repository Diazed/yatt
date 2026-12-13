import { ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  checkForUpdate,
  installUpdate,
  isTauriRuntime,
  type UpdateInfo,
} from '../../core/api'

const availableUpdate = ref<UpdateInfo | null>(null)
const checking = ref(false)
const installing = ref(false)
const upToDate = ref(false)
const updateError = ref<string | null>(null)
const dismissed = ref(false)

const checkUpdates = async (silent = false): Promise<void> => {
  if (checking.value || installing.value) return
  if (silent && !isTauriRuntime()) return

  checking.value = true
  upToDate.value = false
  updateError.value = null

  const result = await checkForUpdate()()
  checking.value = false

  if (E.isLeft(result)) {
    if (!silent) {
      updateError.value = 'Update-Prüfung fehlgeschlagen.'
    }
    return
  }

  if (result.right) {
    availableUpdate.value = result.right
    dismissed.value = false
  } else if (!silent) {
    upToDate.value = true
  }
}

const downloadAndInstall = async (): Promise<void> => {
  if (installing.value || !availableUpdate.value) return
  installing.value = true
  updateError.value = null

  const result = await installUpdate()()
  if (E.isLeft(result)) {
    installing.value = false
    updateError.value = 'Update konnte nicht installiert werden.'
  }
}

const dismissUpdate = (): void => {
  dismissed.value = true
}

export function useAppUpdater() {
  return {
    availableUpdate,
    checking,
    installing,
    upToDate,
    updateError,
    dismissed,
    checkUpdates,
    downloadAndInstall,
    dismissUpdate,
  }
}
