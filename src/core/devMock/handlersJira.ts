import type { MockHandler, MockState } from './types'
import { asOptStr, asStr, genId, validateInsecureUrl } from './helpers'
import {
  applyExternalLabels,
  applyJiraTransition,
  getExternalLabelOptions,
  getJiraTransitions,
} from './handlersJiraExternal'

const createJiraConnectionHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_jira_connections: () => [...state.jiraConnections],
  test_jira_connection: (args) => {
    validateInsecureUrl(args.baseUrl, args.allowInsecure)
    return {
      account_id: 'acc-mock-1',
      display_name: 'Maik (Dev Mock)',
      email: asOptStr(args.email),
    }
  },
  create_jira_connection: (args) => {
    validateInsecureUrl(args.baseUrl, args.allowInsecure)
    const conn = {
      id: genId('jconn'),
      name: asStr(args.name),
      base_url: asStr(args.baseUrl),
      auth_type: (args.authType === 'server_pat' ? 'server_pat' : 'cloud') as 'cloud' | 'server_pat',
      email: asOptStr(args.email),
      account_id: 'acc-mock-1',
      display_name: 'Maik (Dev Mock)',
      has_token: true,
      allow_insecure: args.allowInsecure === true,
      created_at: new Date().toISOString(),
    }
    state.jiraConnections.push(conn)
    return conn
  },
  update_jira_connection: (args) => {
    validateInsecureUrl(args.baseUrl, args.allowInsecure)
    const conn = state.jiraConnections.find((c) => c.id === args.id) ?? state.jiraConnections[0]
    if (conn) {
      conn.name = asStr(args.name, conn.name)
      conn.base_url = asStr(args.baseUrl, conn.base_url)
      conn.auth_type = (args.authType === 'server_pat' ? 'server_pat' : 'cloud') as 'cloud' | 'server_pat'
      conn.email = asOptStr(args.email)
      conn.allow_insecure = args.allowInsecure === true
    }
    return conn
  },
  delete_jira_connection: (args) => {
    state.jiraConnections = state.jiraConnections.filter((c) => c.id !== args.id)
  },
})

const createJiraProjectAndSyncHandlers = (state: MockState): Record<string, MockHandler> => ({
  search_jira_remote_projects: () => [{ id: '10001', key: 'YATT', name: 'YATT Desktop Board' }],
  get_jira_projects: (args) =>
    args.projectId
      ? state.jiraProjects.filter((p) => p.project_id === args.projectId)
      : [...state.jiraProjects],
  link_jira_project: (args) => {
    const jp = {
      id: genId('jp'),
      connection_id: asStr(args.connectionId),
      connection_name: state.jiraConnections.find((c) => c.id === args.connectionId)?.name ?? 'Jira',
      project_id: asStr(args.projectId),
      project_name: state.projects.find((p) => p.id === args.projectId)?.name ?? null,
      default_activity_id: asOptStr(args.defaultActivityId),
      default_activity_name: null,
      jira_project_key: asStr(args.jiraProjectKey),
      name: asStr(args.name),
      sync_scope: asStr(args.syncScope, 'assigned_to_me'),
      jql_filter: asOptStr(args.jqlFilter),
      last_synced_at: null,
    }
    state.jiraProjects.push(jp)
    return jp
  },
  update_jira_project: (args) =>
    state.jiraProjects.find((p) => p.id === args.id) ?? state.jiraProjects[0],
  unlink_jira_project: (args) => {
    state.jiraProjects = state.jiraProjects.filter((p) => p.id !== args.id)
  },
  sync_jira_project: () => ({
    synced_repos: 1, created_todos: 0, updated_todos: 0, closed_todos: 0, reopened_todos: 0, errors: [],
  }),
  sync_all_jira_projects: () => ({
    synced_repos: state.jiraProjects.length, created_todos: 0, updated_todos: 0, closed_todos: 0, reopened_todos: 0, errors: [],
  }),
  sync_all_integrations: () => ({
    synced_repos: state.gitlabRepos.length + state.jiraProjects.length,
    created_todos: 0, updated_todos: 1, closed_todos: 0, reopened_todos: 0, errors: [],
  }),
})

const createExternalTodoHandlers = (state: MockState): Record<string, MockHandler> => ({
  sync_todo_status_to_external: (args) =>
    state.todos.find((t) => t.id === args.todoId) ?? state.todos[0],
  sync_todo_due_date_to_external: (args) =>
    state.todos.find((t) => t.id === args.todoId) ?? state.todos[0],
  sync_todo_priority_to_external: (args) =>
    state.todos.find((t) => t.id === args.todoId) ?? state.todos[0],
  sync_todo_estimate_to_external: (args) =>
    state.todos.find((t) => t.id === args.todoId) ?? state.todos[0],
  sync_todo_description_to_external: (args) =>
    state.todos.find((t) => t.id === args.todoId) ?? state.todos[0],
  assign_external_todo_to_me: (args) => {
    const todo = state.todos.find((t) => t.id === args.todoId)
    if (todo) todo.external_assigned_to_me = true
    return todo ?? state.todos[0]
  },
  log_external_worklog: (args) => {
    const todo = state.todos.find((t) => t.id === args.todoId)
    const secs = typeof args.seconds === 'number' ? args.seconds : 0
    if (todo) todo.external_logged_seconds += secs
    return todo ?? state.todos[0]
  },
  complete_external_todo: (args) => {
    const todo = state.todos.find((t) => t.id === args.todoId)
    const done = state.todoStatuses.find((s) => s.system_role === 'done')
    const closeExt = Boolean(args.closeExternally)
    if (todo && done) {
      Object.assign(todo, {
        status_id: done.id,
        status_name: done.name,
        status_color: done.color,
        status_system_role: 'done',
        ...(closeExt && todo.gitlab_issue_id ? { gitlab_state: 'closed', local_completed_while_gitlab_open: false } : {}),
        ...(!closeExt && todo.gitlab_issue_id ? { local_completed_while_gitlab_open: true } : {}),
        ...(closeExt && todo.jira_issue_id ? { jira_state: 'Done', jira_status_category: 'done' } : {}),
      })
    }
    return todo
  },
  get_external_comments: (args) => {
    const todo = state.todos.find((t) => t.id === args.todoId)
    if (todo?.has_unread_updates || todo?.unread_reason) {
      todo.has_unread_updates = false
      todo.unread_reason = null
    }
    return [...(state.externalComments[String(args.todoId)] ?? [])]
  },
  add_external_comment: () => undefined,
  get_todo_external_label_options: (args) => getExternalLabelOptions(state, args.todoId),
  update_todo_external_labels: (args) => applyExternalLabels(state, args),
  get_jira_todo_transitions: (args) => getJiraTransitions(state, args.todoId),
  transition_jira_todo: (args) => applyJiraTransition(state, args),
})

export const createJiraHandlers = (state: MockState): Record<string, MockHandler> => ({
  ...createJiraConnectionHandlers(state),
  ...createJiraProjectAndSyncHandlers(state),
  ...createExternalTodoHandlers(state),
})
