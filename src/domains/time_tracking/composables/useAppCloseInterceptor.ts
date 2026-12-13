import { onMounted, onUnmounted } from 'vue'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { getActiveTimelineEntry } from '../api'
import { getSettings } from '../../setting/api'
import { forceExit, hideToTray, isTauriRuntime, showFromTray } from '../../../core/api'
import * as E from 'fp-ts/Either'

const getActiveActivityLabel = async (): Promise<string | null> => {
  const activeRes = await getActiveTimelineEntry()()
  if (E.isRight(activeRes) && activeRes.right) {
    const entry = activeRes.right
    return entry.project_name
      ? `${entry.project_name} > ${entry.activity_name}`
      : entry.activity_name
  }
  return null
}

const isCloseToTrayEnabled = async (): Promise<boolean> => {
  const settingsRes = await getSettings()()
  return (
    E.isRight(settingsRes) &&
    settingsRes.right.some((s) => s.key === 'close_to_tray' && s.value === 'true')
  )
}

export function useAppCloseInterceptor(
  onCloseRequestedWithTimer: (activityName: string) => void
) {
  let unlistenClose: (() => void) | null = null
  let unlistenTrayQuit: (() => void) | null = null
  let disposed = false

  const handleCloseAction = async () => {
    if (await isCloseToTrayEnabled()) {
      await hideToTray()()
      return
    }
    const label = await getActiveActivityLabel()
    if (label) {
      onCloseRequestedWithTimer(label)
    } else {
      await forceExit()()
    }
  }

  const handleTrayQuitAction = async () => {
    const label = await getActiveActivityLabel()
    if (label) {
      await showFromTray()()
      onCloseRequestedWithTimer(label)
    } else {
      await forceExit()()
    }
  }

  const setupInterceptor = async () => {
    if (!isTauriRuntime()) {
      if (import.meta.env.DEV) {
        const onDevClose = () => { void handleCloseAction() }
        const onDevTrayQuit = () => { void handleTrayQuitAction() }
        window.addEventListener('yatt-dev-close-requested', onDevClose)
        window.addEventListener('yatt-dev-tray-quit-requested', onDevTrayQuit)
        unlistenClose = () => window.removeEventListener('yatt-dev-close-requested', onDevClose)
        unlistenTrayQuit = () => window.removeEventListener('yatt-dev-tray-quit-requested', onDevTrayQuit)
      }
      return
    }
    const appWindow = getCurrentWindow()
    const closeUnlisten = await appWindow.onCloseRequested(async (event) => {
      event.preventDefault()
      await handleCloseAction()
    })

    const trayQuitUnlisten = await listen('tray-quit-requested', handleTrayQuitAction)

    if (disposed) {
      closeUnlisten()
      trayQuitUnlisten()
      return
    }
    unlistenClose = closeUnlisten
    unlistenTrayQuit = trayQuitUnlisten
  }

  onMounted(() => {
    setupInterceptor()
  })

  onUnmounted(() => {
    disposed = true
    unlistenClose?.()
    unlistenTrayQuit?.()
  })
}
