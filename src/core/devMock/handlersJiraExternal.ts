import type { MockState, MockTodo } from './types'
import { asStrArr } from './helpers'

const DEFAULT_EXTERNAL_LABELS = ['backend', 'frontend', 'bug', 'performance', 'review']

const MOCK_JIRA_TRANSITIONS = [
  { id: '11', name: 'To Do', target_status_name: 'To Do', target_status_category: 'new' },
  { id: '21', name: 'In Progress', target_status_name: 'In Progress', target_status_category: 'indeterminate' },
  { id: '22', name: 'In Review', target_status_name: 'In Review', target_status_category: 'indeterminate' },
  { id: '31', name: 'Done', target_status_name: 'Done', target_status_category: 'done' },
]

export const getExternalLabelOptions = (state: MockState, todoId: unknown): string[] => {
  const todo = state.todos.find((t) => t.id === todoId)
  const existing = [...(todo?.gitlab_labels ?? []), ...(todo?.jira_labels ?? [])]
  return Array.from(new Set([...existing, ...DEFAULT_EXTERNAL_LABELS]))
}

export const applyExternalLabels = (state: MockState, args: Record<string, unknown>): MockTodo => {
  const todo = state.todos.find((t) => t.id === args.todoId)
  if (!todo) return state.todos[0]
  const labels = asStrArr(args.labels)
  if (todo.gitlab_issue_id != null || todo.gitlab_repo_id != null) todo.gitlab_labels = labels
  if (todo.jira_issue_id != null || todo.jira_project_id != null) todo.jira_labels = labels
  todo.updated_at = new Date().toISOString()
  return todo
}

export const getJiraTransitions = (state: MockState, todoId: unknown) => {
  const todo = state.todos.find((t) => t.id === todoId)
  if (!todo) return []
  return MOCK_JIRA_TRANSITIONS.map((item) => ({ ...item }))
}

export const applyJiraTransition = (state: MockState, args: Record<string, unknown>): MockTodo => {
  const todo = state.todos.find((t) => t.id === args.todoId)
  if (!todo) return state.todos[0]
  const transition = MOCK_JIRA_TRANSITIONS.find((item) => item.id === args.transitionId)
  if (!transition) return todo
  todo.jira_state = transition.target_status_name
  todo.jira_status_category = transition.target_status_category
  todo.updated_at = new Date().toISOString()
  const matchedStatus = state.todoStatuses.find(
    (s) =>
      s.jira_statuses.includes(transition.target_status_name) ||
      (transition.target_status_category === 'done' && s.system_role === 'done') ||
      (transition.target_status_category === 'new' && s.system_role === 'todo')
  )
  if (matchedStatus) {
    Object.assign(todo, {
      status_id: matchedStatus.id,
      status_name: matchedStatus.name,
      status_color: matchedStatus.color,
      status_system_role: matchedStatus.system_role,
    })
  }
  return todo
}
