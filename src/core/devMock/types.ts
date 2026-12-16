import type {
  MockExternalComment,
  MockGitLabConnection,
  MockGitLabRepo,
  MockJiraConnection,
  MockJiraProject,
  MockTodo,
  MockTodoAttachment,
  MockTodoStatus,
} from './typesIntegrations'

export type { MockTodo }

export interface MockTag { id: string; name: string; color: string | null }
interface MockProject { id: string; name: string; icon: string | null }
interface MockCustomField { id: string; activity_id: string; field_name: string; field_value: string }
interface MockSetting { key: string; value: string }

interface MockActivity {
  id: string
  project_id: string
  name: string
  color: string | null
  icon: string | null
  custom_fields: MockCustomField[]
  default_tags: MockTag[]
}

interface MockPause {
  id: string
  time_entry_id: string
  start_time: string
  end_time: string | null
  counts_as_work: boolean
}

export interface MockTimeEntry {
  id: string
  activity_id: string
  start_time: string
  end_time: string | null
  note: string | null
  todo_id: string | null
  meeting_id?: string | null
  tag_ids: string[]
  pauses: MockPause[]
}

export interface MockTimelineEntry {
  id: string
  activity_id: string
  activity_name: string
  project_name: string | null
  project_icon: string | null
  activity_color: string | null
  activity_icon: string | null
  todo_id: string | null
  todo_title: string | null
  todo_gitlab_iid: number | null
  meeting_id?: string | null
  meeting_name?: string | null
  start_time: string
  end_time: string | null
  note: string | null
  activity_custom_fields: MockCustomField[]
  tags: MockTag[]
  pauses: MockPause[]
}

interface MockMeeting {
  id: string
  name: string
  days_of_week: string
  start_time: string
  estimated_duration: number | null
  auto_stop: boolean
  activity_id: string | null
  default_tags: MockTag[]
}

interface MockDayAdjustment {
  id: string
  date: string
  target_minutes: number
  note: string | null
}

export interface MockState {
  projects: MockProject[]
  tags: MockTag[]
  activities: MockActivity[]
  entries: MockTimeEntry[]
  dayAdjustments: MockDayAdjustment[]
  meetings: MockMeeting[]
  todoStatuses: MockTodoStatus[]
  todos: MockTodo[]
  externalComments: Record<string, MockExternalComment[]>
  todoAttachments: MockTodoAttachment[]
  todoAttachmentData: Record<string, string>
  gitlabConnections: MockGitLabConnection[]
  gitlabRepos: MockGitLabRepo[]
  jiraConnections: MockJiraConnection[]
  jiraProjects: MockJiraProject[]
  settings: MockSetting[]
  idleSeconds: number
}

export type MockHandler = (args: Record<string, unknown>) => unknown
