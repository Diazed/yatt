import type { MockTag } from './types'

export interface MockStatusMappingRule {
  value: string
  auto_apply: boolean
}

export interface MockTodoAttachment {
  id: string
  todo_id: string
  file_name: string
  mime_type: string
  size_bytes: number
  created_at: string
}

export interface MockTodoStatus {
  id: string
  name: string
  color: string | null
  sort_order: number
  system_role: 'todo' | 'in_progress' | 'done' | null
  gitlab_labels: string[]
  gitlab_label_rules: MockStatusMappingRule[]
  jira_statuses: string[]
  jira_status_rules: MockStatusMappingRule[]
}

interface MockChecklistItem {
  id: string
  todo_id: string
  title: string
  is_checked: boolean
  sort_order: number
}

export interface MockTodo {
  id: string
  project_id: string | null
  project_name: string | null
  activity_id: string | null
  activity_name: string | null
  activity_color: string | null
  status_id: string
  status_name: string
  status_color: string | null
  status_system_role: 'todo' | 'in_progress' | 'done' | null
  title: string
  description: string | null
  priority: 'low' | 'medium' | 'high' | 'urgent' | null
  due_date: string | null
  sort_order: number
  gitlab_repo_id: string | null
  gitlab_repo_path: string | null
  gitlab_issue_id: number | null
  gitlab_iid: number | null
  gitlab_url: string | null
  gitlab_state: string | null
  gitlab_labels: string[]
  gitlab_item_type: 'issue' | 'merge_request' | null
  gitlab_confidential: boolean
  jira_project_id: string | null
  jira_project_key: string | null
  jira_issue_id: string | null
  jira_issue_key: string | null
  jira_url: string | null
  jira_state: string | null
  jira_status_category: string | null
  jira_labels: string[]
  external_assigned_to_me: boolean
  external_assignee_name: string | null
  local_completed_while_gitlab_open: boolean
  external_updated_at?: string | null
  external_comment_count?: number
  has_unread_updates?: boolean
  unread_reason?: string | null
  checklist_items: MockChecklistItem[]
  tags: MockTag[]
  tracked_seconds: number
  estimated_seconds: number | null
  external_logged_seconds: number
  is_timer_running: boolean
  created_at: string
  updated_at: string
}

export interface MockGitLabConnection {
  id: string
  name: string
  base_url: string
  username: string | null
  gitlab_user_id: number | null
  has_token: boolean
  allow_insecure: boolean
  created_at: string
}

export interface MockGitLabRepo {
  id: string
  connection_id: string
  connection_name: string
  project_id: string
  project_name: string | null
  default_activity_id: string | null
  default_activity_name: string | null
  gitlab_project_id: number
  path_with_namespace: string
  name: string
  sync_scope: string
  label_filter: string | null
  exclude_label_filter: string | null
  sync_merge_requests: boolean
  mr_sync_scope: string
  last_synced_at: string | null
}

export interface MockJiraConnection {
  id: string
  name: string
  base_url: string
  auth_type: 'cloud' | 'server_pat'
  email: string | null
  account_id: string | null
  display_name: string | null
  has_token: boolean
  allow_insecure: boolean
  created_at: string
}

export interface MockJiraProject {
  id: string
  connection_id: string
  connection_name: string
  project_id: string
  project_name: string | null
  default_activity_id: string | null
  default_activity_name: string | null
  jira_project_key: string
  name: string
  sync_scope: string
  jql_filter: string | null
  last_synced_at: string | null
}

export interface MockExternalComment {
  id: string
  author_name: string
  body: string
  created_at: string
  updated_at: string | null
  internal: boolean
}
