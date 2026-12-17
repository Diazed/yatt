import { invoke } from '@tauri-apps/api/core'
import * as TE from 'fp-ts/TaskEither'

export interface AppError {
  code: string
}

export const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

const executeInvoke = async <T>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<T> => {
  if (import.meta.env.DEV && !isTauriRuntime()) {
    const { invokeDevMock } = await import('./devMock')
    return invokeDevMock<T>(cmd, args)
  }
  return invoke<T>(cmd, args)
}

/**
 * Wraps Tauri invoke in a fp-ts TaskEither.
 * It catches any promise rejection (which Tauri uses for Errors)
 * and maps it to an AppError.
 */
export const invokeTask = <T>(
  cmd: string,
  args?: Record<string, unknown>
): TE.TaskEither<AppError, T> => {
  return TE.tryCatch(
    () => executeInvoke<T>(cmd, args),
    (reason: unknown) => {
      // Assuming the backend returns the AppError struct directly as the rejection reason
      if (typeof reason === 'object' && reason !== null && 'code' in reason) {
        return reason as AppError
      }
      return { code: 'ERR_UNKNOWN' }
    }
  )
}

export const getWindowsAccentColor = (): TE.TaskEither<AppError, string> => {
  return invokeTask<string>('get_windows_accent_color')
}

export const getIdleTime = (): TE.TaskEither<AppError, number> => {
  return invokeTask<number>('get_idle_time')
}

export const forceExit = (): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('force_exit')
}

export const hideToTray = (): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('hide_to_tray')
}

export const showFromTray = (urgent = false): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('show_from_tray', { urgent })
}

export const isAutostartEnabled = (): TE.TaskEither<AppError, boolean> => {
  return invokeTask<boolean>('is_autostart_enabled')
}

export const setAutostartEnabled = (
  enabled: boolean
): TE.TaskEither<AppError, boolean> => {
  return invokeTask<boolean>('set_autostart_enabled', { enabled })
}

export interface UpdateInfo {
  version: string
  body: string | null
  date: string | null
}

export const checkForUpdate = (): TE.TaskEither<AppError, UpdateInfo | null> => {
  return invokeTask<UpdateInfo | null>('check_for_update')
}

export const installUpdate = (): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('install_update')
}

export interface TrayRecentActivity {
  id: string
  label: string
}

export interface TrayUpcomingMeeting {
  id: string
  name: string
  remaining_text: string
}

export interface TrayMenuState {
  active_label: string | null
  elapsed_text: string | null
  is_paused: boolean
  recent_activities: TrayRecentActivity[]
  upcoming_meeting: TrayUpcomingMeeting | null
}

export const updateTrayMenu = (
  state: TrayMenuState
): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('update_tray_menu', { state })
}
