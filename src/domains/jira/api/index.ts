import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { SyncResultDto } from '../../gitlab/api'

export type JiraAuthType = 'cloud' | 'server_pat'

export interface JiraConnectionDto {
  id: string
  name: string
  base_url: string
  auth_type: JiraAuthType
  email: string | null
  account_id: string | null
  display_name: string | null
  has_token: boolean
  allow_insecure: boolean
  created_at: string
}

export interface JiraUserTestDto {
  account_id: string
  display_name: string | null
  email: string | null
}

export interface JiraRemoteProjectDto {
  id: string
  key: string
  name: string
}

export interface JiraProjectDto {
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

export const getJiraConnections = (): TE.TaskEither<
  AppError,
  JiraConnectionDto[]
> => invokeTask<JiraConnectionDto[]>('get_jira_connections')

export const testJiraConnection = (payload: {
  baseUrl: string
  authType: JiraAuthType
  email: string | null
  token: string
  allowInsecure?: boolean
}): TE.TaskEither<AppError, JiraUserTestDto> =>
  invokeTask<JiraUserTestDto>('test_jira_connection', payload)

export const createJiraConnection = (payload: {
  name: string
  baseUrl: string
  authType: JiraAuthType
  email: string | null
  token: string
  allowInsecure?: boolean
}): TE.TaskEither<AppError, JiraConnectionDto> =>
  invokeTask<JiraConnectionDto>('create_jira_connection', payload)

export const updateJiraConnection = (payload: {
  id: string
  name: string
  baseUrl: string
  authType: JiraAuthType
  email: string | null
  token: string | null
  allowInsecure?: boolean
}): TE.TaskEither<AppError, JiraConnectionDto> =>
  invokeTask<JiraConnectionDto>('update_jira_connection', payload)

export const deleteJiraConnection = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_jira_connection', { id })

export const searchJiraRemoteProjects = (
  connectionId: string,
  search: string | null = null
): TE.TaskEither<AppError, JiraRemoteProjectDto[]> =>
  invokeTask<JiraRemoteProjectDto[]>('search_jira_remote_projects', {
    connectionId,
    search,
  })

export const getJiraProjects = (
  projectId: string | null = null
): TE.TaskEither<AppError, JiraProjectDto[]> =>
  invokeTask<JiraProjectDto[]>('get_jira_projects', { projectId })

export const linkJiraProject = (payload: {
  connectionId: string
  projectId: string
  defaultActivityId: string | null
  jiraProjectKey: string
  name: string
  syncScope: string
  jqlFilter: string | null
}): TE.TaskEither<AppError, JiraProjectDto> =>
  invokeTask<JiraProjectDto>('link_jira_project', payload)

export const updateJiraProject = (payload: {
  id: string
  defaultActivityId: string | null
  syncScope: string
  jqlFilter: string | null
}): TE.TaskEither<AppError, JiraProjectDto> =>
  invokeTask<JiraProjectDto>('update_jira_project', payload)

export const unlinkJiraProject = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('unlink_jira_project', { id })

export const syncJiraProject = (
  jiraProjectId: string
): TE.TaskEither<AppError, SyncResultDto> =>
  invokeTask<SyncResultDto>('sync_jira_project', { jiraProjectId })
