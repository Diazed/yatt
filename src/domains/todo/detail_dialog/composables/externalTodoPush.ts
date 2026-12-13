import * as E from 'fp-ts/Either'
import {
  syncTodoDescriptionToExternal,
  syncTodoDueDateToExternal,
  syncTodoEstimateToExternal,
  syncTodoPriorityToExternal,
  syncTodoStatusToExternal,
  type TodoDto,
  type TodoPriority,
} from '../../api'
import { loadBidirectionalSyncSnapshot } from '../../../setting/composables/useBidirectionalSyncSettings'
import { isExternalTodo, isJiraTodo } from '../../board/composables/externalTodoHelpers'
import { formatAppError } from '../../board/composables/todoHelpers'

export interface ExternalTodoDiff {
  nextStatusId: string
  nextDueDate: string | null
  nextPriority: TodoPriority | null
  nextDescription: string | null
  nextEstimate: number | null
}

export async function pushExternalUpdatesIfEnabled(
  todo: TodoDto,
  diff: ExternalTodoDiff
): Promise<string | null> {
  if (!isExternalTodo(todo)) return null
  const bidi = await loadBidirectionalSyncSnapshot(isJiraTodo(todo) ? 'jira' : 'gitlab')
  const prevDue = todo.due_date ? todo.due_date.slice(0, 10) : null

  const tasks = [
    {
      active: bidi.syncDueDate && prevDue !== diff.nextDueDate,
      run: () => syncTodoDueDateToExternal(todo.id, diff.nextDueDate)(),
      label: 'Externer Due-Date-Sync fehlgeschlagen',
    },
    {
      active: bidi.syncPriority && (todo.priority ?? null) !== diff.nextPriority,
      run: () => syncTodoPriorityToExternal(todo.id, diff.nextPriority)(),
      label: 'Externer Prioritäts-Sync fehlgeschlagen',
    },
    {
      active: bidi.syncEstimate && (todo.estimated_seconds ?? null) !== diff.nextEstimate,
      run: () => syncTodoEstimateToExternal(todo.id, diff.nextEstimate)(),
      label: 'Externer Schätzungs-Sync fehlgeschlagen',
    },
    {
      active: bidi.syncDescription && (todo.description ?? null) !== diff.nextDescription,
      run: () => syncTodoDescriptionToExternal(todo.id, diff.nextDescription)(),
      label: 'Externer Beschreibungs-Sync fehlgeschlagen',
    },
    {
      active: bidi.syncStatus && todo.status_id !== diff.nextStatusId,
      run: () => syncTodoStatusToExternal(todo.id, todo.status_id, diff.nextStatusId)(),
      label: 'Externer Status-Sync fehlgeschlagen',
    },
  ]

  for (const task of tasks) {
    if (!task.active) continue
    const res = await task.run()
    if (E.isLeft(res)) return formatAppError(res.left, task.label)
  }
  return null
}
