import type { MockState, MockTag } from './types'
import { createSeedGitLab, createSeedTodos } from './seedTodos'
import { toUtcNoZ } from './helpers'

const IN_PROGRESS = 'In Progress'

const makeIso = (daysAgo: number, hour: number, minute: number): string => {
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  date.setHours(hour, minute, 0, 0)
  return toUtcNoZ(date)
}

const createSeedTags = (): MockTag[] => [
  { id: 'tag-fe', name: 'Frontend', color: '#3b82f6' },
  { id: 'tag-be', name: 'Backend', color: '#10b981' },
  { id: 'tag-bug', name: 'Bugfix', color: '#ef4444' },
  { id: 'tag-rev', name: 'Review', color: '#a855f7' },
  { id: 'tag-meet', name: 'Meeting', color: '#f59e0b' },
]

const createSeedEntries = () => [
  { id: 'entry-1', activity_id: 'act-ui', start_time: makeIso(0, 8, 30), end_time: makeIso(0, 10, 15), note: 'Design-System und Karten-Abstände im Dashboard verfeinert', todo_id: 'todo-1', tag_ids: ['tag-fe'], pauses: [{ id: 'pause-1', time_entry_id: 'entry-1', start_time: makeIso(0, 9, 30), end_time: makeIso(0, 9, 40), counts_as_work: false }] },
  { id: 'entry-2', activity_id: 'act-standup', start_time: makeIso(0, 10, 15), end_time: makeIso(0, 10, 45), note: 'Abstimmung Sprint-Ziele & offene PRs', todo_id: null, tag_ids: ['tag-meet'], pauses: [] },
  { id: 'entry-3', activity_id: 'act-rust', start_time: makeIso(0, 10, 50), end_time: null, note: 'SQLite-Abfragen für Reporting optimieren', todo_id: 'todo-2', tag_ids: ['tag-be'], pauses: [] },
  { id: 'entry-4', activity_id: 'act-ui', start_time: makeIso(1, 9, 0), end_time: makeIso(1, 12, 30), note: 'Kanban-Board Drag & Drop verbessert', todo_id: 'todo-1', tag_ids: ['tag-fe'], pauses: [] },
  { id: 'entry-5', activity_id: 'act-api', start_time: makeIso(1, 13, 30), end_time: makeIso(1, 16, 45), note: 'GitLab Issue-Sync Pagination', todo_id: 'todo-3', tag_ids: ['tag-be', 'tag-bug'], pauses: [] },
  { id: 'entry-6', activity_id: 'act-review', start_time: makeIso(2, 10, 0), end_time: makeIso(2, 12, 0), note: 'Code-Review für Release 0.2', todo_id: null, tag_ids: ['tag-rev'], pauses: [] },
  { id: 'entry-7', activity_id: 'act-rust', start_time: makeIso(3, 9, 15), end_time: makeIso(3, 14, 0), note: 'Diesel Migrationen und Queries überarbeitet', todo_id: 'todo-2', tag_ids: ['tag-be'], pauses: [] },
  { id: 'entry-8', activity_id: 'act-ui', start_time: makeIso(4, 10, 0), end_time: makeIso(4, 15, 30), note: 'Reka-UI Dialoge & Dark-Mode Kontraste', todo_id: 'todo-1', tag_ids: ['tag-fe'], pauses: [] },
]

const createSeedActivities = (tags: MockTag[]) => [
  { id: 'act-ui', project_id: 'proj-yatt', name: 'UI & Frontend', color: '#3b82f6', icon: 'lucide:palette', custom_fields: [{ id: 'cf-1', activity_id: 'act-ui', field_name: 'Kostenstelle', field_value: 'DEV-100' }], default_tags: [tags[0]] },
  { id: 'act-rust', project_id: 'proj-yatt', name: 'Rust Backend', color: '#10b981', icon: 'lucide:cpu', custom_fields: [{ id: 'cf-2', activity_id: 'act-rust', field_name: 'Kostenstelle', field_value: 'DEV-100' }], default_tags: [tags[1]] },
  { id: 'act-api', project_id: 'proj-portal', name: 'API Integration', color: '#8b5cf6', icon: 'lucide:git-branch', custom_fields: [], default_tags: [tags[1]] },
  { id: 'act-review', project_id: 'proj-portal', name: 'Code Review', color: '#ec4899', icon: 'lucide:search-check', custom_fields: [], default_tags: [tags[3]] },
  { id: 'act-standup', project_id: 'proj-infra', name: 'Team-Abstimmung', color: '#f59e0b', icon: 'lucide:users', custom_fields: [], default_tags: [tags[4]] },
]

export const createInitialMockState = (): MockState => {
  const tags = createSeedTags()
  const nowIso = new Date().toISOString()

  return {
    tags,
    projects: [
      { id: 'proj-yatt', name: 'YATT Desktop', icon: 'lucide:timer' },
      { id: 'proj-portal', name: 'Kundenportal', icon: 'lucide:globe' },
      { id: 'proj-infra', name: 'Intern & Ops', icon: 'lucide:server' },
    ],
    activities: createSeedActivities(tags),
    entries: createSeedEntries(),
    dayAdjustments: [],
    meetings: [
      { id: 'meet-1', name: 'Daily Standup', days_of_week: '0,1,2,3,4', start_time: '09:30', estimated_duration: 15, auto_stop: true, activity_id: 'act-standup', default_tags: [tags[4]] },
      { id: 'meet-2', name: 'Design & UX Sync', days_of_week: '1,3', start_time: '14:00', estimated_duration: 45, auto_stop: false, activity_id: 'act-ui', default_tags: [tags[0], tags[4]] },
    ],
    todoAttachments: [],
    todoAttachmentData: {},
    todoStatuses: [
      { id: 'st-todo', name: 'Offen', color: '#64748b', sort_order: 0, system_role: 'todo', gitlab_labels: [], gitlab_label_rules: [], jira_statuses: [], jira_status_rules: [] },
      { id: 'st-prog', name: 'In Arbeit', color: '#3b82f6', sort_order: 1, system_role: 'in_progress', gitlab_labels: [IN_PROGRESS], gitlab_label_rules: [{ value: IN_PROGRESS, auto_apply: true }], jira_statuses: [IN_PROGRESS], jira_status_rules: [{ value: IN_PROGRESS, auto_apply: true }] },
      { id: 'st-rev', name: 'Review', color: '#a855f7', sort_order: 2, system_role: null, gitlab_labels: ['Review'], gitlab_label_rules: [{ value: 'Review', auto_apply: true }], jira_statuses: ['In Review'], jira_status_rules: [{ value: 'In Review', auto_apply: true }] },
      { id: 'st-done', name: 'Erledigt', color: '#10b981', sort_order: 3, system_role: 'done', gitlab_labels: [], gitlab_label_rules: [], jira_statuses: ['Done'], jira_status_rules: [{ value: 'Done', auto_apply: true }] },
    ],
    todos: createSeedTodos(tags, nowIso),
    externalComments: {},
    ...createSeedGitLab(nowIso),
    settings: [
      { key: 'theme_mode', value: 'dark' },
      { key: 'daily_target_hours', value: '8' },
      { key: 'idle_threshold_minutes', value: '10' },
      { key: 'gitlab_sync_interval_minutes', value: '15' },
      { key: 'gitlab_sync_on_startup', value: 'true' },
    ],
    idleSeconds: 0,
  }
}
