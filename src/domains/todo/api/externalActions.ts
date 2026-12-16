import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { ExternalCommitDto, JiraTransitionOptionDto, TodoDto } from './types'

export const markTodoRead = (id: string): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('mark_todo_read', { id })

export const updateTodoTags = (
  id: string,
  tagIds: string[]
): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('update_todo_tags', { id, tagIds })

export const getTodoExternalLabelOptions = (
  todoId: string
): TE.TaskEither<AppError, string[]> =>
  invokeTask<string[]>('get_todo_external_label_options', { todoId })

export const updateTodoExternalLabels = (
  todoId: string,
  labels: string[]
): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('update_todo_external_labels', { todoId, labels })

export const getJiraTodoTransitions = (
  todoId: string
): TE.TaskEither<AppError, JiraTransitionOptionDto[]> =>
  invokeTask<JiraTransitionOptionDto[]>('get_jira_todo_transitions', { todoId })

export const transitionJiraTodo = (
  todoId: string,
  transitionId: string
): TE.TaskEither<AppError, TodoDto> =>
  invokeTask<TodoDto>('transition_jira_todo', { todoId, transitionId })

export const fetchGitLabImage = (
  todoId: string,
  imageUrl: string
): TE.TaskEither<AppError, string> =>
  invokeTask<string>('fetch_gitlab_image', { todoId, imageUrl })

export const getExternalCommits = (
  todoId: string
): TE.TaskEither<AppError, ExternalCommitDto[]> =>
  invokeTask<ExternalCommitDto[]>('get_external_commits', { todoId })
