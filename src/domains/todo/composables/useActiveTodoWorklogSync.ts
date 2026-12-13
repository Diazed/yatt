import { onMounted, onUnmounted, ref, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import { getActiveTimelineEntry } from '../../time_tracking/api'
import { loadBidirectionalSyncSnapshot } from '../../setting/composables/useBidirectionalSyncSettings'
import { getTodo, logExternalWorklog, type TodoDto } from '../api'
import { isExternalTodo, isJiraTodo } from '../board/composables/externalTodoHelpers'
import { EVENT_TODOS_UPDATED, dispatchAppEvents } from '../board/composables/todoHelpers'

interface WorklogPromptState {
  open: Ref<boolean>
  todo: Ref<TodoDto | null>
  seconds: Ref<number>
  error: Ref<string>
}

async function processPreviousTodoWorklog(
  todoId: string,
  inFlight: Set<string>,
  prompt: WorklogPromptState
) {
  if (inFlight.has(todoId)) return
  inFlight.add(todoId)
  try {
    const todoRes = await getTodo(todoId)()
    if (E.isLeft(todoRes) || !isExternalTodo(todoRes.right)) return
    const todo = todoRes.right

    const bidi = await loadBidirectionalSyncSnapshot(isJiraTodo(todo) ? 'jira' : 'gitlab')
    if (!bidi.syncWorklog) return

    const delta = Math.max(0, todo.tracked_seconds - todo.external_logged_seconds)
    if (delta < 60) return

    if (bidi.worklogMode === 'auto') {
      const res = await logExternalWorklog(todo.id, delta)()
      if (E.isRight(res)) dispatchAppEvents([EVENT_TODOS_UPDATED])
      return
    }

    if (bidi.worklogMode === 'on_switch') {
      prompt.todo.value = todo
      prompt.seconds.value = delta
      prompt.error.value = ''
      prompt.open.value = true
    }
  } finally {
    inFlight.delete(todoId)
  }
}

export function useActiveTodoWorklogSync() {
  const worklogPromptOpen = ref(false)
  const worklogTodo = ref<TodoDto | null>(null)
  const worklogSeconds = ref(0)
  const worklogError = ref('')
  const booking = ref(false)

  let lastActiveTodoId: string | null = null
  let syncRunning = false
  let syncQueued = false
  const inFlightWorklogIds = new Set<string>()
  const promptState: WorklogPromptState = {
    open: worklogPromptOpen,
    todo: worklogTodo,
    seconds: worklogSeconds,
    error: worklogError,
  }

  const syncActiveTodoTracker = async () => {
    if (syncRunning) {
      syncQueued = true
      return
    }
    syncRunning = true
    try {
      const activeRes = await getActiveTimelineEntry()()
      const nextTodoId = E.isRight(activeRes) ? (activeRes.right?.todo_id ?? null) : null
      const prevTodoId = lastActiveTodoId
      lastActiveTodoId = nextTodoId

      if (prevTodoId && prevTodoId !== nextTodoId) {
        await processPreviousTodoWorklog(prevTodoId, inFlightWorklogIds, promptState)
      }
    } finally {
      syncRunning = false
      if (syncQueued) {
        syncQueued = false
        void syncActiveTodoTracker()
      }
    }
  }

  const confirmBookWorklog = async () => {
    if (!worklogTodo.value || worklogSeconds.value < 60 || booking.value) return
    booking.value = true
    worklogError.value = ''
    const res = await logExternalWorklog(worklogTodo.value.id, worklogSeconds.value)()
    booking.value = false
    if (E.isLeft(res)) {
      worklogError.value = res.left.code
      return
    }
    worklogPromptOpen.value = false
    dispatchAppEvents([EVENT_TODOS_UPDATED])
  }

  onMounted(() => {
    void syncActiveTodoTracker()
    window.addEventListener('timer-started', syncActiveTodoTracker)
    window.addEventListener('timer-stopped', syncActiveTodoTracker)
  })

  onUnmounted(() => {
    window.removeEventListener('timer-started', syncActiveTodoTracker)
    window.removeEventListener('timer-stopped', syncActiveTodoTracker)
  })

  return { worklogPromptOpen, worklogTodo, worklogSeconds, worklogError, booking, confirmBookWorklog }
}
