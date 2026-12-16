import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { TimelineEntryDto } from '../../time_tracking/api'
import type { SyncResultDto } from '../../gitlab/api'
import type {
  CreateTodoPayload,
  ExternalCommentDto,
  ExternalMappingOptionsDto,
  StatusMappingRule,
  TodoAttachmentDto,
  TodoChecklistItem,
  TodoDto,
  TodoPriority,
  TodoStatus,
  UpdateTodoPayload,
  UpdateTodoStatusPayload,
} from './types'

export type {
  TodoPriority, TodoStatus, TodoChecklistItem, TodoDto, ExternalCommentDto,
  CreateTodoPayload, UpdateTodoPayload, StatusMappingRule, TodoAttachmentDto,
  UpdateTodoStatusPayload,
}
export type { JiraTransitionOptionDto, ExternalCommitDto } from './types'

export {
  saveTodoAttachment,
  getTodoAttachments,
  getTodoAttachmentData,
  deleteTodoAttachment,
} from './attachments'

export {
  markTodoRead, updateTodoTags, getTodoExternalLabelOptions,
  updateTodoExternalLabels, getJiraTodoTransitions, transitionJiraTodo,
  fetchGitLabImage, getExternalCommits,
} from './externalActions'

export const getTodoStatuses = (): TE.TaskEither<AppError, TodoStatus[]> =>
  invokeTask<TodoStatus[]>('get_todo_statuses')

export const createTodoStatus = (
  name: string,
  color: string | null,
  options: {
    gitlabLabels?: string[]
    jiraStatuses?: string[]
    gitlabLabelRules?: StatusMappingRule[] | null
    jiraStatusRules?: StatusMappingRule[] | null
  } = {}
): TE.TaskEither<AppError, TodoStatus> =>
  invokeTask<TodoStatus>('create_todo_status', {
    name,
    color,
    gitlabLabels: options.gitlabLabels ?? [],
    gitlabLabelRules: options.gitlabLabelRules ?? null,
    jiraStatuses: options.jiraStatuses ?? [],
    jiraStatusRules: options.jiraStatusRules ?? null,
  })

export const updateTodoStatus = (
  payload: UpdateTodoStatusPayload
): TE.TaskEither<AppError, TodoStatus> =>
  invokeTask<TodoStatus>('update_todo_status', {
    id: payload.id,
    name: payload.name,
    color: payload.color,
    gitlabLabels: payload.gitlabLabels ?? null,
    gitlabLabelRules: payload.gitlabLabelRules ?? null,
    jiraStatuses: payload.jiraStatuses ?? null,
    jiraStatusRules: payload.jiraStatusRules ?? null,
  })

export const reorderTodoStatuses = (statusIds: string[]): TE.TaskEither<AppError, TodoStatus[]> =>
  invokeTask<TodoStatus[]>('reorder_todo_statuses', { statusIds })

export const deleteTodoStatus = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_todo_status', { id })

export const getTodos = (
  projectId: string | null = null,
  includeDone: boolean = true
): TE.TaskEither<AppError, TodoDto[]> =>
  invokeTask<TodoDto[]>('get_todos', { projectId, includeDone })

export const getTodo = (id: string): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('get_todo', { id })

export const createTodo = (payload: CreateTodoPayload): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('create_todo', {
    title: payload.title, description: payload.description ?? null,
    projectId: payload.projectId ?? null, activityId: payload.activityId ?? null,
    statusId: payload.statusId ?? null, priority: payload.priority ?? null,
    dueDate: payload.dueDate ?? null, estimatedSeconds: payload.estimatedSeconds ?? null,
    tagIds: payload.tagIds ?? [], checklistTitles: payload.checklistTitles ?? [],
  })

export const updateTodo = (payload: UpdateTodoPayload): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('update_todo', {
    id: payload.id, title: payload.title, description: payload.description,
    projectId: payload.projectId, activityId: payload.activityId,
    statusId: payload.statusId, priority: payload.priority,
    dueDate: payload.dueDate, estimatedSeconds: payload.estimatedSeconds,
    tagIds: payload.tagIds,
  })

export const moveTodo = (
  id: string,
  targetStatusId: string,
  newSortOrder: number
): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('move_todo', { id, targetStatusId, newSortOrder })

export const startTodoTimer = (
  todoId: string,
  projectId: string | null = null,
  activityId: string | null = null
): TE.TaskEither<AppError, TimelineEntryDto> =>
  invokeTask<TimelineEntryDto>('start_todo_timer', { todoId, projectId, activityId })

export const deleteTodo = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_todo', { id })

export const addTodoChecklistItem = (
  todoId: string,
  title: string
): TE.TaskEither<AppError, TodoChecklistItem> =>
  invokeTask<TodoChecklistItem>('add_todo_checklist_item', { todoId, title })

export const updateTodoChecklistItem = (
  id: string,
  options: { title?: string | null; isChecked?: boolean | null; sortOrder?: number | null }
): TE.TaskEither<AppError, TodoChecklistItem> =>
  invokeTask<TodoChecklistItem>('update_todo_checklist_item', {
    id, title: options.title ?? null, isChecked: options.isChecked ?? null,
    sortOrder: options.sortOrder ?? null,
  })

export const deleteTodoChecklistItem = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_todo_checklist_item', { id })

export const syncAllIntegrations = (): TE.TaskEither<AppError, SyncResultDto> =>
  invokeTask<SyncResultDto>('sync_all_integrations')

export const syncTodoStatusToExternal = (todoId: string, previousStatusId: string, targetStatusId: string): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('sync_todo_status_to_external', { todoId, previousStatusId, targetStatusId })

export const syncTodoDueDateToExternal = (todoId: string, dueDate: string | null): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('sync_todo_due_date_to_external', { todoId, dueDate })

export const syncTodoPriorityToExternal = (todoId: string, priority: TodoPriority | null): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('sync_todo_priority_to_external', { todoId, priority })

export const syncTodoEstimateToExternal = (todoId: string, estimatedSeconds: number | null): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('sync_todo_estimate_to_external', { todoId, estimatedSeconds })

export const syncTodoDescriptionToExternal = (todoId: string, description: string | null): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('sync_todo_description_to_external', { todoId, description })

export const assignExternalTodoToMe = (todoId: string): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('assign_external_todo_to_me', { todoId })

export const logExternalWorklog = (todoId: string, seconds: number, comment: string | null = null): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('log_external_worklog', { todoId, seconds, comment })

export const completeExternalTodo = (todoId: string, closeExternally: boolean, comment: string | null = null): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('complete_external_todo', { todoId, closeExternally, comment })

export const getExternalComments = (todoId: string): TE.TaskEither<AppError, ExternalCommentDto[]> =>
  invokeTask<ExternalCommentDto[]>('get_external_comments', { todoId })

export const addExternalComment = (todoId: string, comment: string, internal = false): TE.TaskEither<AppError, void> =>
  invokeTask<void>('add_external_comment', { todoId, comment, internal })

export const getExternalMappingOptions = (): TE.TaskEither<AppError, ExternalMappingOptionsDto> =>
  invokeTask<ExternalMappingOptionsDto>('get_external_mapping_options')
