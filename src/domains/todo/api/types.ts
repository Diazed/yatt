import type { Tag } from '../../tag/api'

type TodoSystemRole = 'todo' | 'in_progress' | 'done' | null
export type TodoPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface StatusMappingRule {
  value: string
  auto_apply: boolean
}

export interface TodoAttachmentDto {
  id: string
  todo_id: string
  file_name: string
  mime_type: string
  size_bytes: number
  created_at: string
}

export interface TodoStatus {
  id: string
  name: string
  color: string | null
  sort_order: number
  system_role: TodoSystemRole
  gitlab_labels: string[]
  gitlab_label_rules: StatusMappingRule[]
  jira_statuses: string[]
  jira_status_rules: StatusMappingRule[]
}

export interface TodoChecklistItem {
  id: string
  todo_id: string
  title: string
  is_checked: boolean
  sort_order: number
}

export interface TodoDto {
  id: string
  project_id: string | null
  project_name: string | null
  activity_id: string | null
  activity_name: string | null
  activity_color: string | null
  status_id: string
  status_name: string
  status_color: string | null
  status_system_role: TodoSystemRole
  title: string
  description: string | null
  priority: TodoPriority | null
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
  gitlab_confidential?: boolean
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
  checklist_items: TodoChecklistItem[]
  tags: Tag[]
  tracked_seconds: number
  estimated_seconds: number | null
  external_logged_seconds: number
  is_timer_running: boolean
  created_at: string
  updated_at: string
}

export interface CreateTodoPayload {
  title: string
  description?: string | null
  projectId?: string | null
  activityId?: string | null
  statusId?: string | null
  priority?: TodoPriority | null
  dueDate?: string | null
  estimatedSeconds?: number | null
  tagIds?: string[]
  checklistTitles?: string[]
}

export interface UpdateTodoPayload {
  id: string
  title: string
  description: string | null
  projectId: string | null
  activityId: string | null
  statusId: string
  priority: TodoPriority | null
  dueDate: string | null
  estimatedSeconds: number | null
  tagIds: string[]
}

export interface ExternalCommentDto {
  id: string
  author_name: string
  body: string
  created_at: string
  updated_at: string | null
  internal: boolean
}

export interface ExternalCommitDto {
  id: string
  short_id: string
  title: string
  author_name: string
  committed_date: string
  web_url: string | null
  mr_iid: number | null
}

export interface ExternalMappingOptionsDto {
  gitlab_labels: string[]
  jira_statuses: string[]
}

export interface UpdateTodoStatusPayload {
  id: string
  name: string
  color: string | null
  gitlabLabels?: string[] | null
  gitlabLabelRules?: StatusMappingRule[] | null
  jiraStatuses?: string[] | null
  jiraStatusRules?: StatusMappingRule[] | null
}

export interface JiraTransitionOptionDto {
  id: string
  name: string
  target_status_name: string
  target_status_category: string | null
}
