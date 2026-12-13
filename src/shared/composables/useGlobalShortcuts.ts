import { onMounted, onUnmounted } from 'vue'

export interface GlobalShortcutHandlers {
  onTogglePause: () => void
  onStopTimer: () => void
  onOpenSearch: () => void
  onOpenQuickCreate: () => void
  isSearchOpen: () => boolean
  isQuickCreateOpen: () => boolean
}

const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return true
  }
  return (
    target.isContentEditable ||
    target.closest('[contenteditable="true"]') !== null
  )
}

const hasOpenModal = (): boolean =>
  document.querySelector('[role="dialog"]') !== null

const dispatchShortcut = (
  event: KeyboardEvent,
  handlers: GlobalShortcutHandlers
): void => {
  const key = event.key.toLowerCase()
  const editable = isEditableTarget(event.target)
  const modalOpen = hasOpenModal()

  if (key === 'p' && !editable && !modalOpen) {
    event.preventDefault()
    handlers.onTogglePause()
    return
  }
  if (key === 'e' && !editable && !modalOpen) {
    event.preventDefault()
    handlers.onStopTimer()
    return
  }
  if (key === 'k' && (handlers.isSearchOpen() || !modalOpen)) {
    event.preventDefault()
    handlers.onOpenSearch()
    return
  }
  if (key === 'a' && (handlers.isQuickCreateOpen() || (!editable && !modalOpen))) {
    event.preventDefault()
    handlers.onOpenQuickCreate()
  }
}

/**
 * Registers global Ctrl/Cmd keyboard shortcuts for timer control, quick search, and quick create.
 */
export function useGlobalShortcuts(handlers: GlobalShortcutHandlers): void {
  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || event.altKey || event.shiftKey) return
    if (!event.ctrlKey && !event.metaKey) return
    dispatchShortcut(event, handlers)
  }

  onMounted(() => {
    window.addEventListener('keydown', handleKeyDown)
  })

  onUnmounted(() => {
    window.removeEventListener('keydown', handleKeyDown)
  })
}
