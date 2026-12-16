import type { MockState, MockTag, MockTodo } from './types'

const makeDateStr = (daysOffset: number): string => {
  const date = new Date()
  date.setDate(date.getDate() + daysOffset)
  return date.toISOString().slice(0, 10)
}

const buildTodo = (
  nowIso: string,
  overrides: Partial<MockTodo> & Pick<MockTodo, 'id' | 'title' | 'status_id' | 'status_name'>
): MockTodo => ({
  project_id: null, project_name: null, activity_id: null, activity_name: null, activity_color: null,
  status_color: '#64748b', status_system_role: null, description: null, priority: 'medium', due_date: null,
  sort_order: 0, gitlab_repo_id: null, gitlab_repo_path: null, gitlab_issue_id: null, gitlab_iid: null,
  gitlab_url: null, gitlab_state: null, gitlab_labels: [], gitlab_item_type: null, gitlab_confidential: false,
  jira_project_id: null,
  jira_project_key: null, jira_issue_id: null, jira_issue_key: null, jira_url: null, jira_state: null,
  jira_status_category: null, jira_labels: [], external_assigned_to_me: true, external_assignee_name: null,
  local_completed_while_gitlab_open: false, checklist_items: [], tags: [], tracked_seconds: 0,
  estimated_seconds: null, external_logged_seconds: 0,
  external_updated_at: null, external_comment_count: 0, has_unread_updates: false, unread_reason: null,
  is_timer_running: false, created_at: nowIso, updated_at: nowIso,
  ...overrides,
})

const createActiveTodos = (tags: MockTag[], nowIso: string): MockTodo[] => [
  buildTodo(nowIso, {
    id: 'todo-1', project_id: 'proj-yatt', project_name: 'YATT Desktop',
    activity_id: 'act-ui', activity_name: 'UI & Frontend', activity_color: '#3b82f6',
    status_id: 'st-prog', status_name: 'In Arbeit', status_color: '#3b82f6', status_system_role: 'in_progress',
    title: 'Dashboard-Karten und Typografie überarbeiten',
    description: 'Kontraste, Abstände und visuelle Hierarchie auf allen Views vereinheitlichen.',
    priority: 'high', due_date: makeDateStr(2),
    checklist_items: [
      { id: 'chk-1', todo_id: 'todo-1', title: 'Header & Navigation prüfen', is_checked: true, sort_order: 0 },
      { id: 'chk-2', todo_id: 'todo-1', title: 'Tabellen- und Karten-Padding harmonisieren', is_checked: false, sort_order: 1 },
    ],
    tags: [tags[0]], tracked_seconds: 18300,
  }),
  buildTodo(nowIso, {
    id: 'todo-2', project_id: 'proj-yatt', project_name: 'YATT Desktop',
    activity_id: 'act-rust', activity_name: 'Rust Backend', activity_color: '#10b981',
    status_id: 'st-prog', status_name: 'In Arbeit', status_color: '#3b82f6', status_system_role: 'in_progress',
    title: 'Reporting-Export als CSV beschleunigen',
    description: 'Batch-Abfrage für Zeitbuchungen mit Tags und Custom Fields.',
    due_date: makeDateStr(4), sort_order: 1,
    gitlab_repo_id: 'repo-1', gitlab_repo_path: 'yatt/desktop-app',
    gitlab_issue_id: 402, gitlab_iid: 42, gitlab_url: 'https://gitlab.example.com/yatt/desktop-app/-/issues/42',
    gitlab_state: 'opened', gitlab_labels: ['backend', 'performance'],
    tags: [tags[1]], tracked_seconds: 4200, is_timer_running: true,
  }),
]

export const createSeedTodos = (tags: MockTag[], nowIso: string): MockTodo[] => [
  ...createActiveTodos(tags, nowIso),
  buildTodo(nowIso, {
    id: 'todo-3', project_id: 'proj-portal', project_name: 'Kundenportal',
    activity_id: 'act-api', activity_name: 'API Integration', activity_color: '#8b5cf6',
    status_id: 'st-todo', status_name: 'Offen', status_system_role: 'todo',
    title: 'OAuth Token-Refresh Edge-Case beheben',
    description: 'Bei abgelaufener Session sauber neu anmelden statt 401-Schleife.',
    priority: 'urgent', due_date: makeDateStr(0), tags: [tags[1], tags[2]], tracked_seconds: 11700,
  }),
  buildTodo(nowIso, {
    id: 'todo-4', project_id: 'proj-portal', project_name: 'Kundenportal',
    activity_id: 'act-review', activity_name: 'Code Review', activity_color: '#ec4899',
    status_id: 'st-done', status_name: 'Erledigt', status_color: '#10b981', status_system_role: 'done',
    title: 'Release Notes v0.2 finalisieren', priority: 'low', due_date: makeDateStr(-1),
    tags: [tags[3]], tracked_seconds: 3600,
  }),
]

export const createSeedGitLab = (
  nowIso: string
): Pick<MockState, 'gitlabConnections' | 'gitlabRepos' | 'jiraConnections' | 'jiraProjects'> => ({
  gitlabConnections: [
    { id: 'conn-1', name: 'Company GitLab', base_url: 'https://gitlab.example.com', username: 'maik', gitlab_user_id: 101, has_token: true, allow_insecure: false, created_at: nowIso },
  ],
  gitlabRepos: [{
    id: 'repo-1', connection_id: 'conn-1', connection_name: 'Company GitLab', project_id: 'proj-yatt',
    project_name: 'YATT Desktop', default_activity_id: 'act-rust', default_activity_name: 'Rust Backend',
    gitlab_project_id: 9001, path_with_namespace: 'yatt/desktop-app', name: 'desktop-app',
    sync_scope: 'assigned_to_me', label_filter: null, exclude_label_filter: null,
    sync_merge_requests: false, mr_sync_scope: 'assigned_to_me,reviewer', last_synced_at: nowIso,
  }],
  jiraConnections: [],
  jiraProjects: [],
})
