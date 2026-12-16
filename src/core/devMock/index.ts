import { createInitialMockState } from './seed'
import { createCoreHandlers } from './handlersCore'
import { createTimeHandlers } from './handlersTime'
import { createTodoHandlers } from './handlersTodos'
import { createTodoStatusHandlers } from './handlersTodoStatuses'
import { createTodoAttachmentHandlers } from './handlersTodoAttachments'
import { createGitLabHandlers } from './handlersGitLab'
import { createJiraHandlers } from './handlersJira'
import type { MockHandler, MockState } from './types'

interface MockCallRecord {
  cmd: string
  args: Record<string, unknown>
}

interface DevMockBridge {
  setIdleSeconds: (seconds: number) => void
  setSetting: (key: string, value: string) => void
  getCalls: (cmd?: string) => MockCallRecord[]
  clearCalls: () => void
  getState: () => MockState
  stopActiveTimer: () => void
  reset: () => void
}

declare global {
  interface Window {
    __YATT_DEV_MOCK__?: DevMockBridge
  }
}

let state: MockState | null = null
let handlers: Record<string, MockHandler> | null = null
const calls: MockCallRecord[] = []

const initMock = (): { state: MockState; handlers: Record<string, MockHandler> } => {
  const nextState = createInitialMockState()
  const nextHandlers: Record<string, MockHandler> = {
    ...createCoreHandlers(nextState),
    ...createTimeHandlers(nextState),
    ...createTodoHandlers(nextState),
    ...createTodoStatusHandlers(nextState),
    ...createTodoAttachmentHandlers(nextState),
    ...createGitLabHandlers(nextState),
    ...createJiraHandlers(nextState),
  }
  state = nextState
  handlers = nextHandlers
  return { state: nextState, handlers: nextHandlers }
}

const attachBridge = () => {
  if (typeof window === 'undefined' || window.__YATT_DEV_MOCK__) return
  window.__YATT_DEV_MOCK__ = {
    setIdleSeconds: (seconds: number) => {
      if (state) state.idleSeconds = seconds
    },
    setSetting: (key: string, value: string) => {
      if (!state) return
      const existing = state.settings.find((s) => s.key === key)
      if (existing) existing.value = value
      else state.settings.push({ key, value })
    },
    getCalls: (cmd?: string) => (cmd ? calls.filter((c) => c.cmd === cmd) : [...calls]),
    clearCalls: () => {
      calls.length = 0
    },
    getState: () => state ?? initMock().state,
    stopActiveTimer: () => {
      const active = state?.entries.find((e) => e.end_time === null)
      if (active) active.end_time = new Date().toISOString().slice(0, 19)
      for (const t of state?.todos ?? []) t.is_timer_running = false
    },
    reset: () => {
      calls.length = 0
      initMock()
    },
  }
}

const getHandlers = (): Record<string, MockHandler> => {
  if (!handlers || !state) initMock()
  attachBridge()
  return handlers!
}

export const invokeDevMock = async <T>(
  cmd: string,
  args: Record<string, unknown> = {}
): Promise<T> => {
  const activeHandlers = getHandlers()
  calls.push({ cmd, args })
  const handler = activeHandlers[cmd]
  if (!handler) {
    console.warn(`[devMock] Unhandled Tauri command: ${cmd}`, args)
    return undefined as T
  }
  const result = handler(args)
  return (result === undefined ? undefined : JSON.parse(JSON.stringify(result))) as T
}
