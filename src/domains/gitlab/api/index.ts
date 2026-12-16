import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'

export interface GitLabConnectionDto {
  id: string
  name: string
  base_url: string
  username: string | null
  gitlab_user_id: number | null
  has_token: boolean
  allow_insecure: boolean
  created_at: string
}

export interface GitLabUserTestDto {
  gitlab_user_id: number
  username: string
  name: string | null
}

export interface GitLabRemoteProjectDto {
  id: number
  name: string
  path_with_namespace: string
  web_url: string
}

export interface GitLabRepoDto {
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

export interface SyncResultDto {
  synced_repos: number
  created_todos: number
  updated_todos: number
  closed_todos: number
  reopened_todos: number
  errors: string[]
}

export const getGitLabConnections = (): TE.TaskEither<
  AppError,
  GitLabConnectionDto[]
> => invokeTask<GitLabConnectionDto[]>('get_gitlab_connections')

export const testGitLabConnection = (
  baseUrl: string,
  token: string,
  allowInsecure = false
): TE.TaskEither<AppError, GitLabUserTestDto> =>
  invokeTask<GitLabUserTestDto>('test_gitlab_connection', { baseUrl, token, allowInsecure })

export const createGitLabConnection = (
  name: string,
  baseUrl: string,
  token: string,
  allowInsecure = false
): TE.TaskEither<AppError, GitLabConnectionDto> =>
  invokeTask<GitLabConnectionDto>('create_gitlab_connection', {
    name,
    baseUrl,
    token,
    allowInsecure,
  })

/* eslint-disable max-params */
export const updateGitLabConnection = (
  id: string,
  name: string,
  baseUrl: string,
  token: string | null = null,
  allowInsecure = false
): TE.TaskEither<AppError, GitLabConnectionDto> =>
  invokeTask<GitLabConnectionDto>('update_gitlab_connection', {
    id,
    name,
    baseUrl,
    token,
    allowInsecure,
  })
/* eslint-enable max-params */

export const deleteGitLabConnection = (
  id: string
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_gitlab_connection', { id })

export const searchGitLabRemoteProjects = (
  connectionId: string,
  search: string | null = null
): TE.TaskEither<AppError, GitLabRemoteProjectDto[]> =>
  invokeTask<GitLabRemoteProjectDto[]>('search_gitlab_remote_projects', {
    connectionId,
    search,
  })

export const getGitLabRepos = (
  projectId: string | null = null
): TE.TaskEither<AppError, GitLabRepoDto[]> =>
  invokeTask<GitLabRepoDto[]>('get_gitlab_repos', { projectId })

export const linkGitLabRepo = (payload: {
  connectionId: string
  projectId: string
  defaultActivityId: string | null
  gitlabProjectId: number
  pathWithNamespace: string
  name: string
  syncScope: string
  labelFilter: string | null
  excludeLabelFilter: string | null
  syncMergeRequests: boolean
  mrSyncScope: string
}): TE.TaskEither<AppError, GitLabRepoDto> =>
  invokeTask<GitLabRepoDto>('link_gitlab_repo', payload)

export const updateGitLabRepo = (payload: {
  id: string
  defaultActivityId: string | null
  syncScope: string
  labelFilter: string | null
  excludeLabelFilter: string | null
  syncMergeRequests: boolean
  mrSyncScope: string
}): TE.TaskEither<AppError, GitLabRepoDto> =>
  invokeTask<GitLabRepoDto>('update_gitlab_repo', payload)

export const unlinkGitLabRepo = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('unlink_gitlab_repo', { id })

export const syncGitLabRepo = (
  repoId: string
): TE.TaskEither<AppError, SyncResultDto> =>
  invokeTask<SyncResultDto>('sync_gitlab_repo', { repoId })

export const syncAllGitLabRepos = (): TE.TaskEither<AppError, SyncResultDto> =>
  invokeTask<SyncResultDto>('sync_all_gitlab_repos')
