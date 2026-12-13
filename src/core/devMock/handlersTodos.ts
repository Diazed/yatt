import type { MockHandler, MockState, MockTodo } from './types'
import { asOptStr, asStr, asStrArr, genId, toUtcNoZ } from './helpers'
import { toTimelineDto } from './handlersTime'

const createStatusHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_todo_statuses: () => [...state.todoStatuses].sort((a, b) => a.sort_order - b.sort_order),
  create_todo_status: (args) => {
    const status = {
      id: genId('st'),
      name: asStr(args.name),
      color: asOptStr(args.color),
      sort_order: state.todoStatuses.length,
      system_role: null,
      gitlab_labels: asStrArr(args.gitlabLabels),
      jira_statuses: asStrArr(args.jiraStatuses),
    }
    state.todoStatuses.push(status)
    return status
  },
  update_todo_status: (args) => {
    const st = state.todoStatuses.find((s) => s.id === args.id)
    if (st) {
      Object.assign(st, {
        name: asStr(args.name),
        color: asOptStr(args.color),
        ...(Array.isArray(args.gitlabLabels) ? { gitlab_labels: asStrArr(args.gitlabLabels) } : {}),
        ...(Array.isArray(args.jiraStatuses) ? { jira_statuses: asStrArr(args.jiraStatuses) } : {}),
      })
    }
    return st
  },
  reorder_todo_statuses: (args) => {
    asStrArr(args.statusIds).forEach((id, idx) => {
      const st = state.todoStatuses.find((s) => s.id === id)
      if (st) st.sort_order = idx
    })
    return [...state.todoStatuses].sort((a, b) => a.sort_order - b.sort_order)
  },
  delete_todo_status: (args) => { state.todoStatuses = state.todoStatuses.filter((s) => s.id !== args.id) },
  get_external_mapping_options: () => ({
    gitlab_labels: ['backend', 'frontend', 'In Review', 'performance', 'bug'],
    jira_statuses: ['To Do', 'In Progress', 'In Review', 'Done'],
  }),
})

const shiftTodosForMove = (todos: MockTodo[], moved: MockTodo, targetStatusId: string, newOrder: number) => {
  const sameStatus = moved.status_id === targetStatusId
  const oldOrder = moved.sort_order
  for (const other of todos) {
    if (other.id === moved.id || other.status_id !== targetStatusId) continue
    if (!sameStatus && other.sort_order >= newOrder) other.sort_order += 1
    else if (sameStatus && newOrder < oldOrder && other.sort_order >= newOrder && other.sort_order < oldOrder) other.sort_order += 1
    else if (sameStatus && newOrder > oldOrder && other.sort_order > oldOrder && other.sort_order <= newOrder) other.sort_order -= 1
  }
}

const createTodoCrudHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_todos: (args) => {
    const projectId = asOptStr(args.projectId)
    const includeDone = args.includeDone !== false
    return state.todos.filter((t) => (!projectId || t.project_id === projectId) && (includeDone || t.status_system_role !== 'done'))
  },
  get_todo: (args) => state.todos.find((t) => t.id === args.id) ?? null,
  create_todo: (args) => {
    const st = state.todoStatuses.find((s) => s.id === args.statusId) ?? state.todoStatuses[0]
    const now = new Date().toISOString()
    const id = genId('todo')
    const act = state.activities.find((a) => a.id === args.activityId)
    const todo: MockTodo = {
      id, project_id: asOptStr(args.projectId), project_name: state.projects.find((p) => p.id === args.projectId)?.name ?? null,
      activity_id: asOptStr(args.activityId), activity_name: act?.name ?? null, activity_color: act?.color ?? null,
      status_id: st.id, status_name: st.name, status_color: st.color, status_system_role: st.system_role,
      title: asStr(args.title), description: asOptStr(args.description), priority: asOptStr(args.priority) as MockTodo['priority'],
      due_date: asOptStr(args.dueDate), sort_order: state.todos.length, gitlab_repo_id: null, gitlab_repo_path: null,
      gitlab_issue_id: null, gitlab_iid: null, gitlab_url: null, gitlab_state: null, gitlab_labels: [],
      gitlab_item_type: null, jira_project_id: null, jira_project_key: null, jira_issue_id: null,
      jira_issue_key: null, jira_url: null, jira_state: null, jira_status_category: null,
      jira_labels: [], external_assigned_to_me: true, external_assignee_name: null,
      local_completed_while_gitlab_open: false,
      checklist_items: asStrArr(args.checklistTitles).map((title, idx) => ({ id: genId('chk'), todo_id: id, title, is_checked: false, sort_order: idx })),
      tags: state.tags.filter((t) => asStrArr(args.tagIds).includes(t.id)),
      tracked_seconds: 0,
      estimated_seconds: typeof args.estimatedSeconds === 'number' ? args.estimatedSeconds : null,
      external_logged_seconds: 0,
      is_timer_running: false, created_at: now, updated_at: now,
    }
    state.todos.push(todo)
    return todo
  },
  update_todo: (args) => {
    const todo = state.todos.find((t) => t.id === args.id)
    if (!todo) return state.todos[0]
    const st = state.todoStatuses.find((s) => s.id === args.statusId)
    const proj = state.projects.find((p) => p.id === args.projectId)
    const act = state.activities.find((a) => a.id === args.activityId)
    Object.assign(todo, {
      title: asStr(args.title, todo.title), description: asOptStr(args.description),
      project_id: asOptStr(args.projectId), project_name: proj?.name ?? null,
      activity_id: asOptStr(args.activityId), activity_name: act?.name ?? null, activity_color: act?.color ?? null,
      priority: asOptStr(args.priority) as MockTodo['priority'], due_date: asOptStr(args.dueDate),
      estimated_seconds: typeof args.estimatedSeconds === 'number' ? args.estimatedSeconds : null,
      tags: Array.isArray(args.tagIds) ? state.tags.filter((t) => asStrArr(args.tagIds).includes(t.id)) : todo.tags,
      updated_at: new Date().toISOString(),
    })
    if (st) Object.assign(todo, { status_id: st.id, status_name: st.name, status_color: st.color, status_system_role: st.system_role })
    return todo
  },
  move_todo: (args) => {
    const todo = state.todos.find((t) => t.id === args.id)
    const st = state.todoStatuses.find((s) => s.id === args.targetStatusId)
    if (!todo || !st) return todo
    const newOrder = typeof args.newSortOrder === 'number' ? args.newSortOrder : todo.sort_order
    shiftTodosForMove(state.todos, todo, st.id, newOrder)
    Object.assign(todo, { status_id: st.id, status_name: st.name, status_color: st.color, status_system_role: st.system_role, sort_order: newOrder })
    return todo
  },
  start_todo_timer: (args) => {
    const todo = state.todos.find((t) => t.id === args.todoId)
    const actId = asOptStr(args.activityId) ?? todo?.activity_id ?? state.activities[0].id
    const act = state.activities.find((a) => a.id === actId)
    const projId = asOptStr(args.projectId) ?? act?.project_id ?? todo?.project_id ?? null
    const proj = state.projects.find((p) => p.id === projId)
    if (todo && act) Object.assign(todo, { project_id: projId, project_name: proj?.name ?? null, activity_id: act.id, activity_name: act.name, activity_color: act.color })
    for (const e of state.entries) if (e.end_time === null) e.end_time = toUtcNoZ(new Date())
    for (const t of state.todos) t.is_timer_running = t.id === args.todoId
    const entry = { id: genId('entry'), activity_id: actId, start_time: toUtcNoZ(new Date()), end_time: null, note: null, todo_id: asOptStr(args.todoId), tag_ids: [], pauses: [] }
    state.entries.unshift(entry)
    return toTimelineDto(state, entry)
  },
  delete_todo: (args) => { state.todos = state.todos.filter((t) => t.id !== args.id) },
})

const createChecklistHandlers = (state: MockState): Record<string, MockHandler> => ({
  add_todo_checklist_item: (args) => {
    const todo = state.todos.find((t) => t.id === args.todoId)
    const item = { id: genId('chk'), todo_id: asStr(args.todoId), title: asStr(args.title), is_checked: false, sort_order: todo?.checklist_items.length ?? 0 }
    todo?.checklist_items.push(item)
    return item
  },
  update_todo_checklist_item: (args) => {
    const item = state.todos.flatMap((t) => t.checklist_items).find((c) => c.id === args.id)
    if (item && typeof args.title === 'string') item.title = args.title
    if (item && typeof args.isChecked === 'boolean') item.is_checked = args.isChecked
    return item
  },
  delete_todo_checklist_item: (args) => {
    for (const todo of state.todos) todo.checklist_items = todo.checklist_items.filter((c) => c.id !== args.id)
  },
})

export const createTodoHandlers = (state: MockState): Record<string, MockHandler> => ({
  ...createStatusHandlers(state),
  ...createTodoCrudHandlers(state),
  ...createChecklistHandlers(state),
})
